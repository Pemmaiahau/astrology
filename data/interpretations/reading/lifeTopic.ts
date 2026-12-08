import { aspectedSigns, naturalBenefics } from "@/utils/astrology/aspects";
import { SIGN_LORDS } from "@/utils/astrology/constants";
import type { CharaKarakaId } from "@/utils/astrology/jaimini";
import type { PlanetId } from "@/utils/astrology/types";
import { VARGA_NAMES, type VargaId } from "@/utils/astrology/varga";
import { CHARA_KARAKA_NAMES } from "@/utils/astrology/jaimini";
import { DIGNITY_WORD, joinAnd, name, names, ord, planet, SIGNS, type ReadingContext, type ReadingSubsection } from "./context";
import { DUSTHANA, houseState, planetState, whoEnd, type Factor } from "./judge";
import type { TopicTiming } from "./timeline";

/**
 * Shared evidence builders for the life topics added in 2026-12 — children,
 * education, siblings, parents and spirituality. Each topic is read the way
 * the original five are (BPHS Bhava adhyayas): the house from the Lagna, the
 * same house from the Moon and from the karaka (Bhavat Bhavam / Sudarshana
 * view), the karaka's condition, the Jaimini chara karaka where one exists,
 * and the topic's divisional chart. The weights reuse the judge layer's scale
 * so a verdict word means the same thing in every part.
 */

export const MALEFIC: PlanetId[] = ["Su", "Ma", "Sa", "Ra", "Ke"];

/**
 * The house's own judgement, scaled. `drop` removes factor kinds the topic
 * re-reads in its own way (siblings re-read occupants, for instance, because a
 * malefic in the 3rd helps courage but not the siblings).
 */
export function houseFactors(rc: ReadingContext, house: number, scale = 1, drop: (f: Factor) => boolean = () => false): Factor[] {
  return houseState(rc, house).factors
    .filter((f) => !drop(f))
    // "Its lord Sun, the 5th lord, …" is clear inside one house's list but not
    // in a topic that reads several houses; the clause after the name already
    // says which house, so the opener is dropped.
    .map((f) => ({ ...f, text: f.text.replace(/^Its lord /, "") }))
    .map((f) => (scale === 1 ? f : { ...f, w: Math.round(f.w * scale * 10) / 10 }));
}

/** A karaka's condition as one factor (strong or weak only; moderate says nothing). */
export function karakaFactor(rc: ReadingContext, id: PlanetId, role: string, weight = 0.9): Factor | null {
  const st = planetState(rc, id);
  if (st.grade === "strong") return { text: `${id === "Su" || id === "Mo" ? "The " : ""}${name(id)}, ${role}, is strong: ${st.plus.slice(0, 3).join(", ")}.`, w: weight, short: `${name(id)} strong` };
  if (st.grade === "weak") return { text: `${id === "Su" || id === "Mo" ? "The " : ""}${name(id)}, ${role}, is weak: ${st.minus.slice(0, 3).join(", ")}.`, w: -weight, short: `${name(id)} weak` };
  return null;
}

/** A Jaimini chara karaka's condition. */
export function charaKarakaFactor(rc: ReadingContext, ck: CharaKarakaId, weight = 0.6): Factor | null {
  if (!rc.jaimini) return null;
  const id = rc.jaimini.karakas[ck];
  const label = CHARA_KARAKA_NAMES[ck].split(" (")[0];
  const st = planetState(rc, id);
  if (st.grade === "strong") return { text: `The ${label} ${name(id)} is strong (${st.plus.slice(0, 2).join(", ")}).`, w: weight, short: `${ck} strong` };
  if (st.grade === "weak") return { text: `The ${label} ${name(id)} is weak (${st.minus.slice(0, 2).join(", ")}).`, w: -weight, short: `${ck} weak` };
  return null;
}

/**
 * The topic house counted from another reference point — the Moon, or the
 * karaka itself (BPHS: judge a bhava from the Lagna, the Moon and the karaka).
 * Occupants only, at reduced weight: benefics help, malefics hurt, except
 * that malefics in the growth houses (3, 6, 11) help.
 */
export function fromPointFactors(rc: ReadingContext, refSign: number, house: number, refLabel: string, weight = 0.5): Factor[] {
  const sign = (refSign + house - 1) % 12;
  const ben = naturalBenefics(rc.chart);
  const occ = rc.chart.planets.filter((p) => p.sign === sign && p.sign !== refSign).map((p) => p.id);
  const f: Factor[] = [];
  const good = occ.filter((id) => ben.includes(id));
  const bad = occ.filter((id) => !ben.includes(id));
  const growth = [3, 6, 11].includes(house);
  if (good.length) f.push({ text: `Counted from ${refLabel}, the ${ord(house)} (${SIGNS[sign]}) holds ${names(good)}.`, w: weight, short: `benefic ${ord(house)} from ${refLabel}` });
  if (bad.length) f.push({ text: `Counted from ${refLabel}, the ${ord(house)} (${SIGNS[sign]}) holds ${names(bad)}${growth ? ", which a growth house turns to advantage" : ""}.`, w: growth ? weight * 0.6 : -weight, short: `malefic ${ord(house)} from ${refLabel}` });
  return f;
}

/**
 * The topic's divisional chart: the varga Lagna lord, the lords of the topic
 * houses within the varga, and the occupants of those houses. This is the
 * classical test of whether the D1 promise holds (BPHS Ch. 6–7).
 */
export function vargaFactors(rc: ReadingContext, v: VargaId, houses: number[], label: string, karaka?: PlanetId): Factor[] {
  if (!rc.vargas) return [];
  const vc = rc.vargas.charts[v];
  const ben = naturalBenefics(rc.chart);
  const posOf = (id: PlanetId) => vc.positions.find((p) => p.id === id);
  const houseOf = (sign: number) => ((sign - vc.ascendant + 12) % 12) + 1;
  const f: Factor[] = [];
  const lordsRead = new Set<PlanetId>();
  for (const h of houses) {
    const sign = (vc.ascendant + h - 1) % 12;
    const lord = SIGN_LORDS[sign];
    const first = !lordsRead.has(lord);
    lordsRead.add(lord);
    const lp = posOf(lord);
    const where = h === 1 ? `the ${v} Lagna (${SIGNS[sign]})` : `the ${v} ${ord(h)} (${SIGNS[sign]})`;
    if (lp && first) {
      const lh = houseOf(lp.sign);
      if (["exalted", "moolatrikona", "own"].includes(lp.dignity)) f.push({ text: `In ${VARGA_NAMES[v]} (${v}, ${label}), the lord of ${where}, ${name(lord)}, is ${DIGNITY_WORD[lp.dignity]}.`, w: 0.6, short: `${v} ${ord(h)} lord dignified` });
      else if (lp.dignity === "debilitated") f.push({ text: `In ${v}, the lord of ${where}, ${name(lord)}, is debilitated.`, w: -0.6, short: `${v} ${ord(h)} lord debilitated` });
      if (DUSTHANA.includes(lh) && h !== lh && !DUSTHANA.includes(h)) f.push({ text: `In ${v}, the lord of ${where} falls in the ${ord(lh)}, a dusthana.`, w: -0.4, short: `${v} ${ord(h)} lord in dusthana` });
    }
    const occ = vc.positions.filter((p) => p.sign === sign).map((p) => p.id);
    const good = occ.filter((id) => ben.includes(id));
    const bad = occ.filter((id) => !ben.includes(id) && (id === "Sa" || id === "Ra" || id === "Ke" || id === "Ma"));
    if (good.length) f.push({ text: `${names(good)} ${good.length > 1 ? "occupy" : "occupies"} ${where}.`, w: Math.min(0.8, 0.4 * good.length), short: `benefic in ${v} ${ord(h)}` });
    if (bad.length && ![3, 6, 11].includes(h)) f.push({ text: `${names(bad)} ${bad.length > 1 ? "occupy" : "occupies"} ${where}.`, w: -Math.min(0.8, 0.4 * bad.length), short: `malefic in ${v} ${ord(h)}` });
  }
  // A karaka that is also one of the lords above has already been weighed.
  if (karaka && !lordsRead.has(karaka)) {
    const kp = posOf(karaka);
    if (kp && ["exalted", "moolatrikona", "own"].includes(kp.dignity)) f.push({ text: `${name(karaka)}, the karaka, is ${DIGNITY_WORD[kp.dignity]} in ${v}.`, w: 0.5, short: `karaka dignified in ${v}` });
    else if (kp?.dignity === "debilitated") f.push({ text: `${name(karaka)}, the karaka, is debilitated in ${v}.`, w: -0.5, short: `karaka debilitated in ${v}` });
  }
  return f;
}

/** "Jupiter aspects the 5th" when a planet casts drishti on the topic house. */
export function aspectsHouse(rc: ReadingContext, id: PlanetId, house: number): boolean {
  const p = planet(rc, id);
  const sign = (rc.chart.ascendant.sign + house - 1) % 12;
  return Boolean(p && p.sign !== sign && aspectedSigns(id, p.sign).includes(sign));
}

/** A planet-condition subsection for the Full reasoning block. */
export function conditionSubsection(rc: ReadingContext, id: PlanetId, suffix = ""): ReadingSubsection {
  const st = planetState(rc, id);
  return {
    heading: `${whoEnd(rc, id)}${suffix}: condition ${st.grade}`,
    lead: [],
    bullets: [...(st.plus.length ? [`In its favour: ${st.plus.join(", ")}.`] : []), ...(st.minus.length ? [`Against it: ${st.minus.join(", ")}.`] : [])],
  };
}

/** The varga's placements, for the Full reasoning block. */
export function vargaSubsection(rc: ReadingContext, v: VargaId, focus: number[]): ReadingSubsection | null {
  if (!rc.vargas) return null;
  const vc = rc.vargas.charts[v];
  const houseOf = (sign: number) => ((sign - vc.ascendant + 12) % 12) + 1;
  return {
    heading: `${VARGA_NAMES[v]} (${v}): ${SIGNS[vc.ascendant]} rising`,
    lead: [`Houses read for this topic: ${joinAnd(focus.map((h) => (h === 1 ? "the Lagna" : `the ${ord(h)}`)))}.`],
    bullets: vc.positions.map((p) => `${name(p.id)}: ${SIGNS[p.sign]}, ${v} ${ord(houseOf(p.sign))}, ${DIGNITY_WORD[p.dignity]}.`),
  };
}

/** Merge two topic timings (mother and father) with a label on every line. */
export function mergeTimings(parts: { label: string; t: TopicTiming | null }[]): TopicTiming | null {
  const live = parts.filter((p) => p.t);
  if (!live.length) return null;
  const tag = (label: string, xs: string[], n: number) => xs.slice(0, n).map((x) => `${label}: ${x}`);
  return {
    past: live.flatMap((p) => tag(p.label, p.t!.past, 3)),
    now: live.flatMap((p) => tag(p.label, p.t!.now, 1)),
    ahead: live.flatMap((p) => tag(p.label, p.t!.ahead, 3)),
    transits: live.flatMap((p) => tag(p.label, p.t!.transits, 2)),
  };
}
