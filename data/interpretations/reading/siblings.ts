import { naturalBenefics } from "@/utils/astrology/aspects";
import type { PlanetId } from "@/utils/astrology/types";
import { houseSubsection } from "./common";
import { lordOf, name, names, ord, planet, SIGNS, type ReadingContext, type ReadingPart, type ReadingSubsection } from "./context";
import { houseState, inSign, judge, VERDICT_WORD, type Factor } from "./judge";
import { aspectsHouse, charaKarakaFactor, conditionSubsection, fromPointFactors, houseFactors, karakaFactor, vargaFactors, vargaSubsection } from "./lifeTopic";
import { topicTiming } from "./timeline";
import { judgeGated, yogaFactor, type TopicGateSpec } from "./gates";
import { confidenceLine, topicSections } from "./topic";

/**
 * Part 9 — siblings (Bhratri bhava, BPHS Ch. 15). The 3rd is younger
 * siblings, the 11th elder ones; Mars is the karaka, the Bhratrikaraka the
 * Jaimini one, and the Drekkana (D3) the divisional chart.
 *
 * One deliberate departure from the house judgement: a malefic in the 3rd is
 * good for courage (the judge counts it as a plus in a growth house) but the
 * texts read it as hard on the younger siblings themselves. This part
 * therefore re-reads the occupants of the 3rd and 11th for the siblings, and
 * reports the courage reading separately.
 */

/** Cut-offs from a 400-chart random sample (≈15% strong, 35% good, 35% mixed, 15% weak); see SOURCES.md. */
export const SIBLINGS_CUT = { strong: 4.7, good: 1.4, weak: -1.6 };
/** Siblings for the gates: the 3rd, Mars, D3. */
export const SIBLINGS_GATE: TopicGateSpec = { topic: "sibling bond", house: 3, karakas: ["Ma"], varga: "D3" };

const isOccupantOrAspect = (f: Factor) => f.short.endsWith(" in it") || f.short.endsWith("'s aspect") || f.short.endsWith("Dig Bala");

export function siblingsFactors(rc: ReadingContext): Factor[] {
  const ben = naturalBenefics(rc.chart);
  const lagna = rc.chart.ascendant.sign;
  const f: Factor[] = [...houseFactors(rc, 3, 1, isOccupantOrAspect), ...houseFactors(rc, 11, 0.7, isOccupantOrAspect)];
  for (const [h, who, scale] of [[3, "younger", 1], [11, "elder", 0.7]] as [number, string, number][]) {
    const occ = inSign(rc, (lagna + h - 1) % 12);
    const good = occ.filter((id) => ben.includes(id));
    const bad = occ.filter((id) => !ben.includes(id) && id !== "Ma");
    if (good.length) f.push({ text: `${names(good)} in the ${ord(h)} favours ${who} siblings and the bond with them.`, w: 0.7 * scale, short: `benefic in the ${ord(h)}` });
    if (bad.length) f.push({ text: `${names(bad)} in the ${ord(h)} is hard on ${who} siblings (fewer of them, or distance), even as it adds drive.`, w: -0.6 * scale, short: `malefic in the ${ord(h)}` });
    if (occ.includes("Ma")) f.push({ text: `Mars, the karaka of siblings, sits in the ${ord(h)} it signifies (karako bhava nashaya): strong siblings, but rivalry or distance.`, w: -0.3 * scale, short: `Mars in the ${ord(h)}` });
    const asp = rc.chart.planets.filter((p) => !occ.includes(p.id) && aspectsHouse(rc, p.id, h)).map((p) => p.id);
    const aGood = asp.filter((id) => ben.includes(id));
    const aBad = asp.filter((id) => !ben.includes(id));
    if (aGood.length) f.push({ text: `${names(aGood)} ${aGood.length > 1 ? "aspect" : "aspects"} the ${ord(h)}, protecting the bond with ${who} siblings.`, w: 0.4 * scale, short: `benefic aspect on the ${ord(h)}` });
    if (aBad.length) f.push({ text: `${names(aBad)} ${aBad.length > 1 ? "aspect" : "aspects"} the ${ord(h)}, adding friction with ${who} siblings.`, w: -0.3 * scale, short: `malefic aspect on the ${ord(h)}` });
  }
  const k = karakaFactor(rc, "Ma", "the karaka of siblings");
  if (k) f.push(k);
  const bk = charaKarakaFactor(rc, "BK");
  if (bk) f.push(bk);
  const ma = planet(rc, "Ma");
  if (ma) f.push(...fromPointFactors(rc, ma.sign, 3, "Mars", 0.4));
  // 3rd and 11th lords linked: siblings on both sides connected.
  const l3 = planet(rc, lordOf(rc, 3));
  const l11 = planet(rc, lordOf(rc, 11));
  if (l3 && l11 && l3.id !== l11.id && l3.sign === l11.sign) f.push({ text: `The 3rd lord ${name(l3.id)} and the 11th lord ${name(l11.id)} sit together — elder and younger siblings bound up with each other.`, w: 0.4, short: "3rd and 11th lords joined" });
  f.push(...vargaFactors(rc, "D3", [1, 3, 11], "siblings", "Ma"));
  return f;
}

/** Courage and initiative: the 3rd read for the native, where malefics help. */
function courageBlock(rc: ReadingContext): ReadingSubsection {
  const lagna = rc.chart.ascendant.sign;
  const occ = inSign(rc, (lagna + 2) % 12);
  const mal = occ.filter((id) => ["Su", "Ma", "Sa", "Ra", "Ke"].includes(id));
  const hs = houseState(rc, 3);
  const lines: string[] = [];
  if (mal.length) lines.push(`${names(mal)} in the 3rd gives grit: you take initiative and do not back down easily.`);
  else if (occ.length) lines.push(`${names(occ)} in the 3rd makes your courage more diplomatic than combative.`);
  lines.push(`The 3rd house as a whole is ${hs.grade}${hs.grade === "strong" ? " — effort pays off, and you write, speak or travel short distances to good effect" : hs.grade === "weak" ? " — initiative needs encouragement; plan rather than leap" : ""}.`);
  return { heading: "Courage and initiative", lead: [], bullets: lines };
}

export function siblingsPart(rc: ReadingContext, withTiming: boolean): ReadingPart {
  const lagna = rc.chart.ascendant.sign;
  const j = judgeGated(rc, siblingsFactors(rc), SIBLINGS_GATE);
  const verdictText = {
    strong: "Siblings are a real support: close, helpful and doing well in their own lives.",
    good: "Sibling bonds are good on the whole and helpful when it matters.",
    mixed: "Sibling ties are mixed: affection alongside phases of distance or rivalry. Fewer siblings, or one close bond among several, also fits.",
    weak: "Sibling relationships take effort: distance, rivalry or responsibility for a sibling are indicated. Friends often fill that role instead.",
  }[j.level];
  const bk = rc.jaimini?.karakas.BK;
  const timing = withTiming
    ? topicTiming(rc, {
        anchor: 3,
        houses: [11],
        karakas: [{ id: "Ma", label: "the karaka of siblings" }, ...(bk ? [{ id: bk as PlanetId, label: "the Bhratrikaraka" }] : [])],
        varga: { id: "D3", houses: [1, 3, 11] },
        active: "sibling matters: closeness, a joint venture or a sibling's milestone",
        pressure: "sibling strain: distance, a disagreement or a sibling needing support",
        transitSigns: [{ sign: (lagna + 2) % 12, label: "the 3rd" }],
        fromAge: 10,
      })
    : null;
  const subsections = topicSections({
    j,
    blocks: [courageBlock(rc)],
    verdict: verdictText,
    confidence: confidenceLine(j.confidence, "the sibling bond", { level: "Low", about: "the number of siblings" }),
    timing,
  });
  const detail: ReadingSubsection[] = [
    houseSubsection(rc, 3, `The 3rd house (younger siblings, courage): ${SIGNS[(lagna + 2) % 12]}`),
    houseSubsection(rc, 11, `The 11th house (elder siblings, gains): ${SIGNS[(lagna + 10) % 12]}`),
    conditionSubsection(rc, "Ma", " — karaka of siblings"),
  ];
  if (bk && bk !== "Ma") detail.push(conditionSubsection(rc, bk, " — Bhratrikaraka"));
  const vs = vargaSubsection(rc, "D3", [1, 3, 11]);
  if (vs) detail.push(vs);
  return {
    key: "siblings",
    number: 9,
    title: "Siblings, courage and initiative",
    subsections,
    detail,
    verdict: { word: j.label!, confidence: j.confidence, reason: j.gate?.confidenceReason },
    summary: [verdictText],
  };
}
