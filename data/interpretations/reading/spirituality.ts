import { vargaSign } from "@/utils/astrology/varga";
import { ishtaDevata, type IshtaDevata } from "@/utils/astrology/jaimini";
import type { PlanetId } from "@/utils/astrology/types";
import { houseSubsection } from "./common";
import { joinAnd, name, names, ord, planet, SIGNS, vargaPos, type ReadingContext, type ReadingPart, type ReadingSubsection } from "./context";
import { aspectingSign, judge, VERDICT_WORD, type Factor } from "./judge";
import { conditionSubsection, houseFactors, karakaFactor, vargaFactors, vargaSubsection } from "./lifeTopic";
import { topicTiming } from "./timeline";
import { judgeGated, yogaFactor, type TopicGateSpec } from "./gates";
import { confidenceLine, topicSections } from "./topic";

/**
 * Part 11 — spirituality, dharma and the inner life. The 9th (dharma,
 * teachers), 12th (moksha, retreat) and 5th (mantra, purva punya); Jupiter as
 * the karaka of dharma and Ketu as the karaka of moksha; the Karakamsa and the
 * 12th from it (Jaimini Upadesa Sutras 1.2, BPHS Karakamsa adhyaya); the
 * Pravrajya yoga; and the Vimsamsa (D20), the varga of worship.
 */

/** Cut-offs from a 400-chart random sample (≈15% strong, 35% good, 35% mixed, 15% weak); see SOURCES.md. */
export const SPIRIT_CUT = { strong: 4.6, good: 0.6, weak: -3.1 };
/** Spirituality for the gates: the 9th, Jupiter and Ketu, D20. */
export const SPIRIT_GATE: TopicGateSpec = { topic: "spiritual life", house: 9, alt: [12], karakas: ["Ju", "Ke"], varga: "D20" };

export function ishtaOf(rc: ReadingContext): IshtaDevata | null {
  if (!rc.jaimini) return null;
  return ishtaDevata(rc.chart, rc.jaimini.karakamsa, (id: PlanetId) => vargaPos(rc, id, "D9")?.dignity);
}

export function spiritualityFactors(rc: ReadingContext): Factor[] {
  const f: Factor[] = [...houseFactors(rc, 9), ...houseFactors(rc, 12, 0.7), ...houseFactors(rc, 5, 0.4)];
  const k = karakaFactor(rc, "Ju", "the karaka of dharma and the guru");
  if (k) f.push(k);

  // Ketu, the moksha karaka: the 12th is its classical seat.
  const ke = planet(rc, "Ke");
  if (ke) {
    if (ke.house === 12) f.push({ text: "Ketu in the 12th — the classical placement for liberation (moksha) and a quiet, inward life.", w: 1.2, short: "Ketu in the 12th" });
    else if ([9, 5, 4, 8].includes(ke.house)) f.push({ text: `Ketu in the ${ord(ke.house)} turns the mind toward the subtle and the hidden.`, w: 0.5, short: `Ketu in the ${ord(ke.house)}` });
  }
  // The Moon with or aspected by Saturn: detachment (vairagya).
  const mo = planet(rc, "Mo");
  const sa = planet(rc, "Sa");
  if (mo && sa && (mo.sign === sa.sign || aspectingSign(rc, mo.sign).includes("Sa"))) f.push({ text: `Saturn ${mo.sign === sa.sign ? "joins" : "aspects"} the Moon — a sober, detached mind that turns inward under pressure.`, w: 0.5, short: "Saturn on the Moon" });

  // Jaimini: Karakamsa and the 12th from it.
  if (rc.jaimini) {
    const kk = rc.jaimini.karakamsa;
    const inD9 = (sign: number) => rc.chart.planets.filter((p) => vargaSign("D9", p.longitude) === sign).map((p) => p.id);
    const atK = inD9(kk);
    const at12 = inD9((kk + 11) % 12);
    if (atK.includes("Ke")) f.push({ text: `Ketu sits in the Karakamsa (${SIGNS[kk]}) — Jaimini's mark of a soul drawn to liberation.`, w: 1, short: "Ketu in Karakamsa" });
    if (atK.includes("Ju")) f.push({ text: `Jupiter sits in the Karakamsa (${SIGNS[kk]}) — learning, teaching and faith are part of the soul's purpose.`, w: 0.7, short: "Jupiter in Karakamsa" });
    const ben12 = at12.filter((id) => ["Ju", "Ve", "Me", "Mo"].includes(id));
    if (at12.includes("Ke") || ben12.length) f.push({ text: `${names(at12.includes("Ke") ? ["Ke", ...ben12] : ben12)} in the 12th from the Karakamsa (${SIGNS[(kk + 11) % 12]}) — Jaimini's house of emancipation is well occupied.`, w: 0.6, short: "12th from Karakamsa" });
    else if (at12.some((id) => ["Sa", "Ma", "Ra", "Su"].includes(id))) f.push({ text: `${names(at12)} in the 12th from the Karakamsa makes the spiritual path one of effort and discipline.`, w: -0.2, short: "12th from Karakamsa" });
  }

  // Four planets in a sign forms on ~8% of charts (Mercury and Venus travel
  // with the Sun), so the yoga supports the verdict without deciding it.
  const pr = rc.extended.find((x) => x.key === "pravrajya");
  if (pr) f.push({ text: `${pr.name} forms — ${pr.planets.length} planets gather in one sign, the classical renunciation pattern.`, w: pr.name.includes("obstructed") ? 0.3 : 0.8, short: "Pravrajya" });

  f.push(...vargaFactors(rc, "D20", [1, 5, 9], "worship", "Ju"));
  return f;
}

function ishtaBlock(rc: ReadingContext): ReadingSubsection | null {
  const ish = ishtaOf(rc);
  if (!ish || !rc.jaimini) return null;
  const how =
    ish.by === "lord"
      ? `No planet occupies it in the Navamsa, so its lord ${name(ish.planet)} decides${ish.coLord ? ` (Jaimini also gives ${name(ish.coLord)} as co-lord of ${SIGNS[ish.sign]}; if that one is stronger, ${ish.coLord === "Ke" ? "Ganesha" : "Durga"} applies)` : ""}`
      : ish.by === "occupant"
        ? `${name(ish.planet)} occupies it in the Navamsa`
        : `${joinAnd(ish.occupants.map(name))} occupy it; ${name(ish.planet)} is the strongest of them in the Navamsa`;
  return {
    heading: `Ishta Devata: ${ish.deity}`,
    lead: [`Your Karakamsa (the Atmakaraka ${name(rc.jaimini.karakas.AK)} in the Navamsa) is ${SIGNS[rc.jaimini.karakamsa]}; the 12th from it, ${SIGNS[ish.sign]}, shows the deity of liberation. ${how}.`],
    bullets: [
      `${name(ish.planet)} points to ${ish.deity} (Jaimini Upadesa Sutras 1.2); its avatara of Vishnu is ${ish.avatara} (BPHS Ch. 2), a form many families worship through.`,
      "This is the deity the tradition recommends for one's own inner practice — not a family or temple deity, which the chart does not override.",
    ],
  };
}

export function spiritualityPart(rc: ReadingContext, withTiming: boolean): ReadingPart {
  const lagna = rc.chart.ascendant.sign;
  const j = judgeGated(rc, spiritualityFactors(rc), SPIRIT_GATE);
  const verdictText = {
    strong: "A strong spiritual signature: practice, a teacher and the inner life are central for you, and they deepen with age.",
    good: "Faith and practice come naturally; a teacher or a tradition plays a real part in your life, especially in its second half.",
    mixed: "Spirituality comes in phases — intense in some periods, set aside in others. A practice you return to matters more than a dramatic turn.",
    weak: "Worldly duties take the foreground for most of life; the inner life opens in specific periods rather than as a constant theme.",
  }[j.level];
  const timing = withTiming
    ? topicTiming(rc, {
        events: [{ key: "spiritualTurn", label: "a spiritual turn" }],
        anchor: 9,
        houses: [12, 5],
        karakas: [{ id: "Ju", label: "the karaka of dharma" }, { id: "Ke", label: "the karaka of moksha" }],
        varga: { id: "D20", houses: [1, 5, 9] },
        active: "a spiritual pull: pilgrimage, scripture, a teacher or a practice",
        pressure: "inner unrest: questioning old beliefs, a crisis of meaning that leads somewhere new",
        transitSigns: [{ sign: (lagna + 8) % 12, label: "the 9th" }, { sign: (lagna + 11) % 12, label: "the 12th" }],
        fromAge: 16,
      })
    : null;
  const ib = ishtaBlock(rc);
  const subsections = topicSections({
    j,
    blocks: ib ? [ib] : [],
    verdict: verdictText,
    confidence: confidenceLine(j.confidence, "the strength of the spiritual signature"),
    timing,
  });
  const detail: ReadingSubsection[] = [
    houseSubsection(rc, 9, `The 9th house (dharma and teachers): ${SIGNS[(lagna + 8) % 12]}`),
    houseSubsection(rc, 12, `The 12th house (moksha and retreat): ${SIGNS[(lagna + 11) % 12]}`),
    conditionSubsection(rc, "Ju", " — karaka of dharma"),
    conditionSubsection(rc, "Ke", " — karaka of moksha"),
  ];
  const vs = vargaSubsection(rc, "D20", [1, 5, 9]);
  if (vs) detail.push(vs);
  return {
    key: "spirituality",
    number: 11,
    title: "Spirituality, dharma and the inner life",
    subsections,
    detail,
    verdict: { word: j.label!, confidence: j.confidence, reason: j.gate?.confidenceReason },
    summary: [verdictText],
  };
}
