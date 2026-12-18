import { houseSubsection } from "./common";
import { name, planet, SIGNS, type ReadingContext, type ReadingPart, type ReadingSubsection } from "./context";
import { judge, VERDICT_WORD, type Factor } from "./judge";
import { charaKarakaFactor, conditionSubsection, fromPointFactors, houseFactors, karakaFactor, mergeTimings, vargaFactors, vargaSubsection } from "./lifeTopic";
import { topicTiming } from "./timeline";
import { GATE_LABELS, judgeGated, type TopicGateSpec } from "./gates";
import { confidenceLine, topicSections } from "./topic";

/**
 * Part 10 — parents. BPHS Ch. 14 (4th house: mother) and Ch. 20 (9th house:
 * father, the Parashari convention; some South Indian schools read the father
 * from the 10th). Karakas: the Moon for the mother and the Sun for the father,
 * with the Jaimini Matrikaraka and Pitrikaraka; each parent's house is also
 * read from its karaka (the 4th from the Moon, the 9th from the Sun), and the
 * Dwadasamsa (D12) carries both.
 *
 * The reading covers the bond with each parent, their support and their
 * fortunes. It never forecasts a parent's death: that rule set stays in the
 * rectifier, where it scores dates the native has already lived through (see
 * SOURCES.md, "Forecasting a parent's death").
 */

/** Cut-offs from a 400-chart random sample (≈15% strong, 35% good, 35% mixed, 15% weak); see SOURCES.md. */
export const MOTHER_CUT = { strong: 3.8, good: 0.8, weak: -2.2 };
export const FATHER_CUT = { strong: 2.4, good: -0.6, weak: -3.6 };
export const PARENTS_CUT = { strong: 4.8, good: 0.6, weak: -4.0 };
/** Mother: the 4th and the Moon; father: the 9th and the Sun (D12 for both). */
export const MOTHER_GATE: TopicGateSpec = { topic: "mother", house: 4, karakas: ["Mo"], varga: "D12" };
export const FATHER_GATE: TopicGateSpec = { topic: "father", house: 9, karakas: ["Su"], varga: "D12" };

export function motherFactors(rc: ReadingContext): Factor[] {
  const f: Factor[] = [...houseFactors(rc, 4)];
  const k = karakaFactor(rc, "Mo", "the karaka of the mother");
  if (k) f.push(k);
  const mk = charaKarakaFactor(rc, "MK");
  if (mk) f.push(mk);
  const mo = planet(rc, "Mo");
  if (mo) f.push(...fromPointFactors(rc, mo.sign, 4, "the Moon"));
  f.push(...vargaFactors(rc, "D12", [4], "parents", "Mo"));
  return f.map((x) => ({ ...x, short: `mother: ${x.short}` }));
}

export function fatherFactors(rc: ReadingContext): Factor[] {
  const f: Factor[] = [...houseFactors(rc, 9)];
  const k = karakaFactor(rc, "Su", "the karaka of the father");
  if (k) f.push(k);
  const pk = charaKarakaFactor(rc, "PiK");
  if (pk) f.push(pk);
  const su = planet(rc, "Su");
  if (su) f.push(...fromPointFactors(rc, su.sign, 9, "the Sun"));
  const pitru = rc.extended.find((x) => x.key === "pitru");
  if (pitru && !pitru.cancelled) f.push({ text: `Pitru Dosha is present (${pitru.description.split(" — ")[0]}).`, w: -0.8, short: "Pitru Dosha" });
  else if (pitru?.cancelled) f.push({ text: `Pitru Dosha forms but is cancelled (${pitru.description.split("Cancelled: ")[1]?.replace(/\.$/, "") ?? "a classical exception"}).`, w: -0.1, short: "Pitru Dosha (cancelled)" });
  f.push(...vargaFactors(rc, "D12", [9], "parents", "Su"));
  return f.map((x) => ({ ...x, short: `father: ${x.short}` }));
}

const MOTHER_TEXT = {
  strong: "With your mother: a close, supportive bond; she is well placed and a steady influence.",
  good: "With your mother: a warm bond, and her support when it counts.",
  mixed: "With your mother: real affection with an uneven rhythm — closeness alongside phases of worry, distance or her needing care.",
  weak: "With your mother: a bond that asks for patience; distance, her health or responsibilities weigh on it.",
};
const FATHER_TEXT = {
  strong: "With your father: a supportive, respected and fortunate father, and a strong inheritance of values.",
  good: "With your father: a good relationship, and his guidance when it matters.",
  mixed: "With your father: respect alongside friction or distance, and his own struggles shaping the bond.",
  weak: "With your father: a relationship that needs effort; distance, disagreement or his difficulties shape it.",
};

export function parentsPart(rc: ReadingContext, withTiming: boolean): ReadingPart {
  const lagna = rc.chart.ascendant.sign;
  const mf = motherFactors(rc);
  const ff = fatherFactors(rc);
  const jm = judgeGated(rc, mf, MOTHER_GATE);
  const jf = judgeGated(rc, ff, FATHER_GATE);
  // The two parents are never averaged: when both point the same way the
  // overall word is the more guarded of the two; when they differ it is
  // "Partially promised", and the text names each parent's own verdict.
  const POS = ["Strongly promised", "Promised", "Promised with delay"];
  const lowerOf = GATE_LABELS.indexOf(jm.label!) >= GATE_LABELS.indexOf(jf.label!) ? jm : jf;
  const sameSide = POS.includes(jm.label!) === POS.includes(jf.label!) && (jm.label === "Partially promised") === (jf.label === "Partially promised");
  const overall = sameSide ? lowerOf : { ...lowerOf, label: "Partially promised" as const, level: "mixed" as const, confidence: "Medium" as const };
  const j = { ...overall, support: [...jm.support, ...jf.support], oppose: [...jm.oppose, ...jf.oppose], gate: lowerOf.gate && { ...lowerOf.gate, lines: [...(jm.gate?.lines ?? []).map((l) => `Mother — ${l}`), ...(jf.gate?.lines ?? []).map((l) => `Father — ${l}`)], confidenceReason: `mother: ${jm.gate?.confidenceReason}; father: ${jf.gate?.confidenceReason}` } };
  const verdictText = `Mother: ${jm.label}. ${MOTHER_TEXT[jm.level]} Father: ${jf.label}. ${FATHER_TEXT[jf.level]}`;

  const timing = withTiming
    ? mergeTimings([
        {
          label: "Mother",
          t: topicTiming(rc, {
            anchor: 4, houses: [], fromAge: 12,
            karakas: [{ id: "Mo", label: "the karaka of the mother" }, ...(rc.jaimini ? [{ id: rc.jaimini.karakas.MK, label: "the Matrikaraka" }] : [])],
            varga: { id: "D12", houses: [4] },
            active: "time with your mother: closeness, her support, or a shared home",
            pressure: "your mother needs more of your time and care",
            transitSigns: [{ sign: (lagna + 3) % 12, label: "the 4th" }],
          }),
        },
        {
          label: "Father",
          t: topicTiming(rc, {
            anchor: 9, houses: [], fromAge: 12,
            karakas: [{ id: "Su", label: "the karaka of the father" }, ...(rc.jaimini ? [{ id: rc.jaimini.karakas.PiK, label: "the Pitrikaraka" }] : [])],
            varga: { id: "D12", houses: [9] },
            active: "time with your father: his guidance, support or a shared undertaking",
            pressure: "your father needs more of your time and care, or the relationship is tested",
            transitSigns: [{ sign: (lagna + 8) % 12, label: "the 9th" }],
          }),
        },
      ])
    : null;

  const blocks: ReadingSubsection[] = [
    { heading: `Mother: ${jm.label}`, lead: [`Read from the 4th (${SIGNS[(lagna + 3) % 12]}), the Moon${rc.jaimini ? (rc.jaimini.karakas.MK === "Mo" ? " (also the Matrikaraka)" : ` and the Matrikaraka ${name(rc.jaimini.karakas.MK)}`) : ""}.`], bullets: [...jm.support.slice(0, 2), ...jm.oppose.slice(0, 2)].map((x) => x.text) },
    { heading: `Father: ${jf.label}`, lead: [`Read from the 9th (${SIGNS[(lagna + 8) % 12]}), the Sun${rc.jaimini ? (rc.jaimini.karakas.PiK === "Su" ? " (also the Pitrikaraka)" : ` and the Pitrikaraka ${name(rc.jaimini.karakas.PiK)}`) : ""}.`], bullets: [...jf.support.slice(0, 2), ...jf.oppose.slice(0, 2)].map((x) => x.text) },
  ];

  const subsections = topicSections({
    j,
    blocks,
    verdict: verdictText,
    confidence: confidenceLine(j.confidence, "the overall picture", { level: jm.confidence === jf.confidence ? jm.confidence : "Medium", about: "each parent taken separately" }),
    timing,
    max: 8,
  });

  const detail: ReadingSubsection[] = [
    houseSubsection(rc, 4, `The 4th house (mother, home): ${SIGNS[(lagna + 3) % 12]}`),
    houseSubsection(rc, 9, `The 9th house (father, fortune): ${SIGNS[(lagna + 8) % 12]}`),
    conditionSubsection(rc, "Mo", " — karaka of the mother"),
    conditionSubsection(rc, "Su", " — karaka of the father"),
  ];
  const vs = vargaSubsection(rc, "D12", [4, 9]);
  if (vs) detail.push(vs);
  const pitru = rc.extended.find((x) => x.key === "pitru");
  detail.push({ heading: `Pitru Dosha: ${pitru ? (pitru.cancelled ? "present but cancelled" : "present") : "absent"}`, lead: [], bullets: [pitru ? pitru.description : "None of its conditions (Rahu or Ketu in the 9th, the 9th lord with a node, the Sun with Saturn) forms."] });

  return {
    key: "parents",
    number: 10,
    title: "Parents — mother and father",
    subsections,
    detail,
    verdict: { word: j.label!, confidence: j.confidence, reason: j.gate?.confidenceReason },
    summary: [verdictText],
  };
}
