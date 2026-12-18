import type { PlanetId } from "@/utils/astrology/types";
import { houseSubsection } from "./common";
import { joinAnd, lordOf, name, planet, SIGNS, type ReadingContext, type ReadingPart, type ReadingSubsection } from "./context";
import { inSign, judge, VERDICT_WORD, type Factor } from "./judge";
import { conditionSubsection, fromPointFactors, houseFactors, karakaFactor, vargaFactors, vargaSubsection } from "./lifeTopic";
import { relevance, topicTiming, type TimingSpec } from "./timeline";
import { judgeGated, yogaFactor, type TopicGateSpec } from "./gates";
import { confidenceLine, topicSections } from "./topic";

/**
 * Part 8 — education (Vidya). The 4th is formal schooling and the
 * qualifications it gives, the 5th is intelligence and retentive memory, the
 * 9th is higher learning and the 2nd early schooling and speech (Phaladeepika
 * Ch. 8–9, Uttara Kalamrita 4). Mercury (intellect) and Jupiter (knowledge)
 * are the karakas; the Siddhamsa (D24) shows how far learning goes.
 */

/** Cut-offs from a 400-chart random sample (≈15% strong, 35% good, 35% mixed, 15% weak); see SOURCES.md. */
export const EDUCATION_CUT = { strong: 4.9, good: 0.6, weak: -3.2 };
/** Education for the gates: the 4th (schooling), Mercury and Jupiter, D24. */
export const EDUCATION_GATE: TopicGateSpec = { topic: "education", house: 4, karakas: ["Me", "Ju"], varga: "D24" };

/** Fields each planet inclines study toward (Phaladeepika, Uttara Kalamrita; modern names). */
const FIELD: Record<PlanetId, string> = {
  Su: "administration, political science, government service or medicine",
  Mo: "nursing, psychology, hospitality or the life sciences",
  Ma: "engineering, surgery, defence, sport or the hard sciences",
  Me: "commerce, mathematics, accounting, languages or computing",
  Ju: "law, teaching, finance, philosophy or scripture",
  Ve: "the arts, design, music, media or fashion",
  Sa: "technical and applied trades, history, geology or mining",
  Ra: "technology, foreign languages, research or unconventional subjects",
  Ke: "research, mathematics, coding, the occult or spiritual study",
};

function spec(rc: ReadingContext): TimingSpec {
  const lagna = rc.chart.ascendant.sign;
  return {
    events: [
      { key: "graduation", label: "graduation" },
      { key: "higherStudies", label: "higher studies" },
    ],
    anchor: 4,
    houses: [5, 9, 2],
    karakas: [{ id: "Me", label: "the karaka of intellect" }, { id: "Ju", label: "the karaka of knowledge" }],
    varga: { id: "D24", houses: [1, 4, 5, 9] },
    active: "learning: study, a course, a degree, an exam or a qualification",
    pressure: "study under strain: interruptions, a change of course or exams that need extra effort",
    transitSigns: [{ sign: (lagna + 3) % 12, label: "the 4th" }, { sign: (lagna + 8) % 12, label: "the 9th" }],
    fromAge: 5,
  };
}

export function educationFactors(rc: ReadingContext): Factor[] {
  const f: Factor[] = [...houseFactors(rc, 4), ...houseFactors(rc, 5, 0.6), ...houseFactors(rc, 9, 0.5)];
  for (const [id, role] of [["Me", "the karaka of intellect"], ["Ju", "the karaka of knowledge"]] as [PlanetId, string][]) {
    const k = karakaFactor(rc, id, role);
    if (k) f.push(k);
  }
  const mo = planet(rc, "Mo");
  if (mo) f.push(...fromPointFactors(rc, mo.sign, 4, "the Moon", 0.4));
  // Learning yogas (BPHS 36, Phaladeepika 6).
  const LEARNING: Record<string, number> = { saraswati: 1.2, kalanidhi: 0.8, budhaditya: 0.6 };
  for (const y of [...rc.yogas, ...rc.extended]) {
    const w = LEARNING[y.key];
    if (w) f.push({ text: `${y.name} forms — a classical yoga of learning.`, w, short: y.name });
  }
  // The 4th and 5th lords linked: schooling and intellect work together.
  const l4 = planet(rc, lordOf(rc, 4));
  const l5 = planet(rc, lordOf(rc, 5));
  if (l4 && l5 && l4.id !== l5.id && l4.sign === l5.sign) f.push({ text: `The 4th lord ${name(l4.id)} and the 5th lord ${name(l5.id)} are together — schooling and intellect reinforce each other.`, w: 0.6, short: "4th and 5th lords joined" });
  f.push(...vargaFactors(rc, "D24", [1, 4, 5, 9], "learning", "Me"));
  return f;
}

/** The fields the chart leans toward: planets tied to the 4th, 5th, 9th and D24, ranked. */
function fieldsBlock(rc: ReadingContext): ReadingSubsection {
  const sp = spec(rc);
  const ranked = (["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"] as PlanetId[])
    .map((id) => ({ id, r: relevance(rc, sp, id) }))
    .filter((x) => x.r.score >= 2)
    .sort((a, b) => b.r.score - a.r.score)
    .slice(0, 3);
  const lagna = rc.chart.ascendant.sign;
  const in5 = inSign(rc, (lagna + 4) % 12);
  return {
    heading: "Fields of study",
    lead: ranked.length
      ? [`The planets tied most closely to learning in your chart are ${joinAnd(ranked.map((x) => `${name(x.id)} (${x.r.tags.slice(0, 2).join(", ")})`))}.`]
      : ["No single planet dominates the houses of learning, so the field follows interest more than a fixed pull."],
    bullets: [
      ...ranked.map((x) => `${name(x.id)} points to ${FIELD[x.id]}.`),
      ...(in5.length ? [`The 5th holds ${joinAnd(in5.map(name))}, which shapes how you think and learn.`] : []),
    ],
  };
}

export function educationPart(rc: ReadingContext, withTiming: boolean): ReadingPart {
  const lagna = rc.chart.ascendant.sign;
  const j = judgeGated(rc, educationFactors(rc), EDUCATION_GATE);
  const verdictText = {
    strong: "Learning comes naturally and goes far: higher education, specialised qualifications and lifelong study are all well supported.",
    good: "A good education is promised; study pays off, and higher qualifications are within reach with steady effort.",
    mixed: "Education is uneven: real ability, but with interruptions, a change of direction or a qualification that takes longer than planned. Practical and self-directed learning often serves you better than the classroom.",
    weak: "Formal education is the harder road for you, with breaks or obstacles. Learning still comes, often through work, mentors and practice rather than through degrees.",
  }[j.level];
  const timing = withTiming ? topicTiming(rc, spec(rc)) : null;
  const subsections = topicSections({
    j,
    blocks: [fieldsBlock(rc)],
    verdict: verdictText,
    confidence: confidenceLine(j.confidence, "the strength of education", { level: "Medium", about: "the exact field" }),
    timing,
  });
  const detail: ReadingSubsection[] = [
    houseSubsection(rc, 4, `The 4th house (schooling and qualifications): ${SIGNS[(lagna + 3) % 12]}`),
    houseSubsection(rc, 5, `The 5th house (intelligence and memory): ${SIGNS[(lagna + 4) % 12]}`),
    houseSubsection(rc, 9, `The 9th house (higher learning): ${SIGNS[(lagna + 8) % 12]}`),
    conditionSubsection(rc, "Me", " — karaka of intellect"),
    conditionSubsection(rc, "Ju", " — karaka of knowledge"),
  ];
  const vs = vargaSubsection(rc, "D24", [1, 4, 5, 9]);
  if (vs) detail.push(vs);
  return {
    key: "education",
    number: 8,
    title: "Education and learning",
    subsections,
    detail,
    verdict: { word: j.label!, confidence: j.confidence, reason: j.gate?.confidenceReason },
    summary: [verdictText],
  };
}
