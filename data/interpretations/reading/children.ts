import { SIGN_LORDS } from "@/utils/astrology/constants";
import type { PlanetId } from "@/utils/astrology/types";
import { houseSubsection } from "./common";
import { lordOf, name, names, ord, planet, SIGNS, type ReadingContext, type ReadingPart, type ReadingSubsection } from "./context";
import { inSign, judge, planetState, VERDICT_WORD, type Factor } from "./judge";
import { aspectsHouse, conditionSubsection, fromPointFactors, houseFactors, karakaFactor, MALEFIC, vargaFactors, vargaSubsection } from "./lifeTopic";
import { topicTiming } from "./timeline";
import { judgeGated, yogaFactor, type TopicGateSpec } from "./gates";
import { confidenceLine, topicSections } from "./topic";

/**
 * Part 7 — children (Santana). BPHS Ch. 19 (Putra bhava) and Phaladeepika
 * Ch. 12: the 5th from the Lagna, from the Moon and from Jupiter (the
 * putrakaraka), the 5th lord, Jupiter's condition, the sign on the 5th and the
 * Saptamsa (D7). The reading speaks of promise and timing only; it never
 * pronounces childlessness, which no single-chart rule can support.
 */

/** Phaladeepika 12: watery signs on the 5th are fruitful; Gemini, Leo and Virgo are "alpa-putra" (few children). */
const FRUITFUL = [3, 7, 11];
const SPARSE = [2, 4, 5];

/** Cut-offs from a 400-chart random sample (≈15% strong, 35% good, 35% mixed, 15% weak); see SOURCES.md. */
export const CHILDREN_CUT = { strong: 2.8, good: -0.2, weak: -3.3 };
/** The children topic for the gates: the 5th, Jupiter, D7. */
export const CHILDREN_GATE: TopicGateSpec = { topic: "children", house: 5, karakas: ["Ju"], varga: "D7" };

export function childrenFactors(rc: ReadingContext): Factor[] {
  const lagna = rc.chart.ascendant.sign;
  const s5 = (lagna + 4) % 12;
  const f: Factor[] = [...houseFactors(rc, 5)];

  if (FRUITFUL.includes(s5)) f.push({ text: `The 5th is ${SIGNS[s5]}, a watery sign the texts call fruitful for children.`, w: 0.6, short: "fruitful 5th sign" });
  else if (SPARSE.includes(s5)) f.push({ text: `The 5th is ${SIGNS[s5]}, one of the signs Phaladeepika counts as sparing in children (fewer, or later).`, w: -0.5, short: "sparing 5th sign" });

  // Jupiter, the putrakaraka.
  const ju = planet(rc, "Ju");
  const kf = karakaFactor(rc, "Ju", "the karaka of children");
  if (kf) f.push(kf);
  if (ju) {
    // Jupiter's aspect on the 5th is already weighed in the house judgement.
    if (ju.house === 5) f.push({ text: "Jupiter, the karaka, sits in the 5th it signifies (karako bhava nashaya): children come, but often later or fewer than hoped.", w: -0.4, short: "karaka in the 5th" });
    f.push(...fromPointFactors(rc, ju.sign, 5, "Jupiter"));
  }
  const mo = planet(rc, "Mo");
  if (mo) f.push(...fromPointFactors(rc, mo.sign, 5, "the Moon"));

  // The 5th lord with the Lagna lord (BPHS 19: their link favours progeny).
  const l5 = planet(rc, lordOf(rc, 5));
  const ll = planet(rc, SIGN_LORDS[lagna]);
  if (l5 && ll && l5.id !== ll.id && (l5.sign === ll.sign || [1, 5, 9].includes(((l5.sign - ll.sign + 12) % 12) + 1))) {
    f.push({ text: `The 5th lord ${name(l5.id)} and the Lagna lord ${name(ll.id)} are ${l5.sign === ll.sign ? "together" : "in trine to each other"} — the self and progeny linked.`, w: 0.6, short: "5th and Lagna lords linked" });
  }

  // Three or more malefics on the 5th (occupying or aspecting) — BPHS 19 delay.
  const s5Mal = [...inSign(rc, s5), ...rc.chart.planets.filter((p) => p.sign !== s5 && aspectsHouse(rc, p.id, 5)).map((p) => p.id)].filter((id) => MALEFIC.includes(id));
  if (new Set(s5Mal).size >= 3) f.push({ text: `${names([...new Set(s5Mal)])} all bear on the 5th — the classical marker of delay in progeny.`, w: -0.6, short: "malefics on the 5th" });

  // BPHS 83: the curses read for progeny. Pitru Dosha is the composite form.
  const pitru = rc.extended.find((x) => x.key === "pitru");
  if (pitru && !pitru.cancelled) f.push({ text: "Pitru Dosha is present, which BPHS reads among the causes of delay in progeny.", w: -0.5, short: "Pitru Dosha" });

  // Saptamsa: its Lagna and 5th, and Jupiter.
  f.push(...vargaFactors(rc, "D7", [1, 5], "children", "Ju"));
  return f;
}

export function childrenPart(rc: ReadingContext, withTiming: boolean): ReadingPart {
  const lagna = rc.chart.ascendant.sign;
  const j = judgeGated(rc, childrenFactors(rc), CHILDREN_GATE);
  const verdictText = {
    strong: "Children are clearly promised, and they are a source of joy, pride and support.",
    good: "Children are promised and come in due course; the bond with them is a source of satisfaction.",
    mixed: "Children are promised, but with delay or effort. Timing matters, and so does health care before and during conception; the periods below are when it opens.",
    weak: "Progeny asks for patience: delay or fewer children is indicated. Medical support and the right periods make the real difference; no chart rules it out on its own.",
  }[j.level];

  const timing = withTiming
    ? topicTiming(rc, {
        events: [{ key: "childbirth", label: "the birth of a child" }],
        anchor: 5,
        houses: [9, 2],
        karakas: [{ id: "Ju", label: "the karaka of children" }],
        varga: { id: "D7", houses: [1, 5] },
        active: "progeny matters: conception, childbirth or a milestone in a child's life",
        pressure: "concern over children: delays in conception, or a child's health or studies needing attention",
        transitSigns: [{ sign: (lagna + 4) % 12, label: "the 5th" }],
        jupiterOver: [{ sign: (lagna + 4) % 12, label: "the 5th" }, { sign: lagna, label: "the Lagna" }],
        fromAge: 21,
      })
    : null;

  // The nature of children: the 5th sign, occupants and lord (Phaladeepika 12).
  const s5 = (lagna + 4) % 12;
  const occ = inSign(rc, s5);
  const NATURE: Record<PlanetId, string> = {
    Su: "principled and self-respecting", Mo: "sensitive and affectionate", Ma: "energetic and competitive",
    Me: "bright and quick-witted", Ju: "wise, well-mannered and learned", Ve: "artistic and charming",
    Sa: "serious, dutiful and late to blossom", Ra: "ambitious and unconventional", Ke: "inward, intuitive and independent",
  };
  const by = [...occ, lordOf(rc, 5)].filter((x, i, a) => a.indexOf(x) === i);
  const nature: ReadingSubsection = {
    heading: "The children",
    lead: [`The 5th (${SIGNS[s5]}) ${occ.length ? `holds ${names(occ)}, and its lord is ${name(lordOf(rc, 5))}` : `is empty; its lord is ${name(lordOf(rc, 5))}`}. These describe the children's temperament:`],
    bullets: [
      ...by.map((id) => `${name(id)}: ${NATURE[id]}.`),
      `Jupiter, the karaka, is ${planetState(rc, "Ju").grade} and sits in your ${ord(planet(rc, "Ju")?.house ?? 1)}; the children's own progress tracks its condition.`,
    ],
  };

  const subsections = topicSections({
    j,
    blocks: [nature],
    verdict: verdictText,
    confidence: confidenceLine(j.confidence, "the promise of children", { level: "Low", about: "the number of children, which a chart shows only loosely" }),
    timing,
  });

  const detail: ReadingSubsection[] = [houseSubsection(rc, 5, `The 5th house (children): ${SIGNS[s5]}`)];
  for (const id of ["Ju", lordOf(rc, 5)] as PlanetId[]) {
    if (!detail.some((d) => d.heading.startsWith(`${name(id)}`))) detail.push(conditionSubsection(rc, id, id === "Ju" ? " — karaka of children" : ""));
  }
  const vs = vargaSubsection(rc, "D7", [1, 5]);
  if (vs) detail.push(vs);

  return {
    key: "children",
    number: 7,
    title: "Children and progeny",
    subsections,
    detail,
    verdict: { word: j.label!, confidence: j.confidence, reason: j.gate?.confidenceReason },
    summary: [verdictText],
  };
}
