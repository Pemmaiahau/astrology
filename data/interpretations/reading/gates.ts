import { aspectedSigns, naturalBenefics } from "@/utils/astrology/aspects";
import { NAKSHATRA_LORDS, PLANET_NAMES, SIGN_LORDS } from "@/utils/astrology/constants";
import { rashiDrishti } from "@/utils/astrology/jaimini";
import { norm360 } from "@/utils/astrology/math";
import type { PlanetId } from "@/utils/astrology/types";
import type { VargaId } from "@/utils/astrology/varga";
import { marakasFor } from "../lordships";
import { joinAnd, ord, owned, planet, vargaPos, type ReadingContext } from "./context";
import { houseState, planetState, roleOf, split, type Factor, type Judgement, type VerdictLevel } from "./judge";
import { kpVerdict } from "./kp";
export { virupas, strengthWord } from "./drishti";

/**
 * The Gate 0–5 pipeline every life-topic verdict passes through.
 *
 *   Gate 0  Foundation — birth-time sensitivity, base strength (Lagna, Lagna
 *           lord, Moon with paksha and Kemadruma), functional roles for this
 *           Lagna (yogakaraka, badhaka, maraka, dusthana lords, kendradhipati
 *           dosha) and the native's age.
 *   Gate 1  Promise — the triad (house, lord, karaka) from the Lagna, the Moon
 *           and the Sun; bhavat bhavam; star lord and final dispositor;
 *           sensitive points; the KP cuspal sub-lord as one more factor.
 *   Gate 2  Strength — carried by `planetState` (judge.ts), plus maturity ages.
 *   Gate 3  Modification — functional-role-weighted aspects (judge.ts), Jaimini
 *           rashi drishti, parivartana by type, the named two-planet
 *           combinations for each topic.
 *   Gate 5  Resolution — D9 decides whether a D1 promise lasts; a dusthana or
 *           badhaka link delays and denies only when house, lord and karaka are
 *           all weak; a Saturn influence on a strong house delays; an
 *           unresolved conflict is stated and lowers confidence.
 *
 * (Gate 4, timing, lives in timeline.ts and the shared engine.)
 *
 * The verdict is not a weighted sum. It comes from the triad count and the
 * number of INDEPENDENT supporting factors — one vote per source, so a planet
 * that is the lord, the karaka and an aspecting planet counts once, at its
 * net direction. "Promised" in any form needs at least three such factors.
 */

export type GateLabel =
  | "Strongly promised"
  | "Promised"
  | "Promised with delay"
  | "Partially promised"
  | "Weak"
  | "Not promised in this form";

export const GATE_LABELS: GateLabel[] = [
  "Strongly promised",
  "Promised",
  "Promised with delay",
  "Partially promised",
  "Weak",
  "Not promised in this form",
];

/** The four prose registers the topic parts already write in. */
export const LABEL_LEVEL: Record<GateLabel, VerdictLevel> = {
  "Strongly promised": "strong",
  Promised: "good",
  "Promised with delay": "good",
  "Partially promised": "mixed",
  Weak: "weak",
  "Not promised in this form": "weak",
};

export type TimeAccuracy = "exact" | "15min" | "approximate";

export interface TopicGateSpec {
  /** Short noun for sentences: "marriage", "career". */
  topic: string;
  house: number;
  /** Karakas of the house. The best-conditioned one stands for the karaka limb. */
  karakas: PlanetId[];
  /** Other houses that carry the same matter (the 11th for wealth); the best triad stands. */
  alt?: number[];
  /** The topic's own divisional chart (D10 for career…), for the fine-varga rule. */
  varga?: VargaId;
  /** Named combinations that modify this topic (Gate 3). */
  combos?: ("punarphoo" | "venusRahu" | "venusMars" | "mercuryRahu" | "moonKetu" | "sunSaturn")[];
}

type Limb = "strong" | "fair" | "weak";

export interface FrameTriad {
  frame: "Lagna" | "Moon" | "Sun";
  house: Limb;
  lord: Limb;
  karaka: Limb;
  lordId: PlanetId;
  count: number;
}

export interface GateResult {
  label: GateLabel;
  level: VerdictLevel;
  confidence: "High" | "Medium" | "Low";
  confidenceReason: string;
  triad: FrameTriad[];
  triadCount: number;
  support: string[];
  oppose: string[];
  sustain: "holds" | "fails" | "neutral" | "unknown";
  conflict: string | null;
  /** One line per gate, for the "Gate check" block. */
  lines: string[];
}

const DUSTHANA = [6, 8, 12];
const KENDRA = [1, 4, 7, 10];
const TRIKONA = [1, 5, 9];
const MALEFIC_NODES: PlanetId[] = ["Ra", "Ke"];

/** Gate 2: the age from which each graha gives its full results. */
export const MATURITY: Record<PlanetId, number> = { Ju: 16, Su: 22, Mo: 24, Ve: 25, Ma: 28, Me: 32, Sa: 36, Ra: 42, Ke: 48 };

const nm = (id: PlanetId) => PLANET_NAMES[id];
const YEAR = 365.25 * 86400000;

// ---------------------------------------------------------------------------
// Gate 0 — foundation
// ---------------------------------------------------------------------------

export function timeAccuracy(rc: ReadingContext): TimeAccuracy {
  return rc.timeAccuracy ?? "exact";
}

/** Birth-time sensitivity of the frame itself: Lagna, D9 and D10 Lagna near a boundary. */
export function boundaryFlags(rc: ReadingContext): { lagna: boolean; d9: boolean; d10: boolean; text: string[] } {
  const asc = rc.chart.ascendant.longitude;
  const inSign = asc % 30;
  const lagna = inSign < 1 || inSign > 29;
  const navamsa = 30 / 9;
  const inNav = asc % navamsa;
  // Half a degree of Lagna is about two minutes of clock time.
  const d9 = inNav < 0.5 || inNav > navamsa - 0.5;
  const inDas = asc % 3;
  const d10 = inDas < 0.5 || inDas > 2.5;
  const text: string[] = [];
  if (lagna) text.push(`the Lagna is ${inSign < 1 ? inSign.toFixed(2) : (30 - inSign).toFixed(2)}° from a sign boundary`);
  if (d9) text.push("the Navamsa Lagna sits near its boundary");
  if (d10) text.push("the Dasamsa Lagna sits near its boundary");
  return { lagna, d9, d10, text };
}

export interface BaseStrength {
  grade: "strong" | "average" | "weak";
  why: string;
}

export function baseStrength(rc: ReadingContext): BaseStrength {
  const parts: string[] = [];
  let score = 0;
  const h1 = houseState(rc, 1).grade;
  score += h1 === "strong" ? 1 : h1 === "weak" ? -1 : 0;
  parts.push(`Lagna ${h1}`);
  const ll = SIGN_LORDS[rc.chart.ascendant.sign];
  const llg = planetState(rc, ll).grade;
  score += llg === "strong" ? 1 : llg === "weak" ? -1 : 0;
  parts.push(`Lagna lord ${nm(ll)} ${llg}`);
  const mo = planet(rc, "Mo");
  const su = planet(rc, "Su");
  if (mo && su) {
    const elong = norm360(mo.longitude - su.longitude);
    const dist = Math.min(elong, 360 - elong);
    const paksha = elong < 180 ? "waxing" : "waning";
    const pb = dist >= 72 ? "strong" : dist <= 36 ? "weak" : "middling";
    const mg = planetState(rc, "Mo").grade;
    let m = (mg === "strong" ? 1 : mg === "weak" ? -1 : 0) + (pb === "strong" ? 0.5 : pb === "weak" ? -0.5 : 0);
    const kema = rc.yogas.find((y) => y.key === "kemadruma");
    let kemaTxt = "";
    if (kema) {
      const cancelled = kema.name.includes("cancelled");
      kemaTxt = cancelled ? ", Kemadruma cancelled" : ", Kemadruma uncancelled";
      if (!cancelled) m -= 0.5;
    }
    score += Math.max(-1, Math.min(1, m));
    parts.push(`Moon ${mg}, ${paksha} with ${pb} paksha bala (${Math.round(dist)}° from the Sun)${kemaTxt}`);
  }
  // Weak only when at least two of the three pillars are weak.
  const grade = score >= 1.5 ? "strong" : score <= -1.5 ? "weak" : "average";
  return { grade, why: parts.join("; ") };
}

/** Badhaka house: 11th for movable, 9th for fixed, 7th for dual Lagnas. */
export function badhaka(rc: ReadingContext): { house: number; lord: PlanetId } {
  const s = rc.chart.ascendant.sign;
  const house = s % 3 === 0 ? 11 : s % 3 === 1 ? 9 : 7;
  return { house, lord: SIGN_LORDS[(s + house - 1) % 12] };
}

/** Kendradhipati dosha: a natural benefic ruling a kendra (other than the 1st) and no trikona. */
export function kendradhipati(rc: ReadingContext, id: PlanetId): boolean {
  if (!["Ju", "Ve", "Me", "Mo"].includes(id)) return false;
  const hs = owned(rc, id);
  return hs.some((h) => KENDRA.includes(h) && h !== 1) && !hs.some((h) => TRIKONA.includes(h));
}

function ageNow(rc: ReadingContext): number | null {
  return rc.chart.birthUtc ? Math.floor((rc.now.getTime() - rc.chart.birthUtc.getTime()) / YEAR) : null;
}

function rolesLine(rc: ReadingContext, spec: TopicGateSpec, lordId: PlanetId): string {
  const bits: string[] = [];
  const role = roleOf(rc, lordId);
  bits.push(`${ord(spec.house)} lord ${nm(lordId)} is ${role === "yogakaraka" ? "the yogakaraka" : `a functional ${role}`}`);
  const b = badhaka(rc);
  bits.push(`badhaka: the ${ord(b.house)}, ruled by ${nm(b.lord)}`);
  const mk = marakasFor(rc.chart.ascendant.sign);
  if (mk.includes(lordId)) bits.push(`${nm(lordId)} is also a maraka (2nd/7th lord)`);
  const dl = owned(rc, lordId).filter((h) => DUSTHANA.includes(h));
  if (dl.length && spec.house !== dl[0]) bits.push(`${nm(lordId)} also rules the ${joinAnd(dl.map(ord))}, a dusthana`);
  if (kendradhipati(rc, lordId)) bits.push(`${nm(lordId)} carries kendradhipati dosha (a natural benefic ruling only kendras)`);
  return bits.join("; ");
}

// ---------------------------------------------------------------------------
// Gate 1 — the triad from three frames
// ---------------------------------------------------------------------------

function lordLimb(rc: ReadingContext, id: PlanetId, refSign: number): Limb {
  const st = planetState(rc, id);
  const p = planet(rc, id);
  if (!p) return "fair";
  const fromRef = ((p.sign - refSign + 12) % 12) + 1;
  const inDusthana = DUSTHANA.includes(fromRef) && !(owned(rc, id).some((h) => DUSTHANA.includes(h)) && DUSTHANA.includes(fromRef));
  if (st.grade === "weak" || (inDusthana && st.score < 0.5)) return "weak";
  if (st.grade === "strong" || (st.score >= 0.5 && !inDusthana)) return "strong";
  return "fair";
}

function karakaLimb(rc: ReadingContext, spec: TopicGateSpec): { limb: Limb; id: PlanetId } {
  const order: Record<Limb, number> = { strong: 0, fair: 1, weak: 2 };
  let best: { limb: Limb; id: PlanetId } | null = null;
  for (const k of spec.karakas) {
    const st = planetState(rc, k);
    const p = planet(rc, k);
    if (!p) continue;
    let limb: Limb = st.grade === "strong" ? "strong" : st.grade === "weak" ? "weak" : st.score >= 0.5 && !p.combust ? "strong" : "fair";
    // Karako bhava nashaya (Saturn in the 8th excepted).
    if (p.house === spec.house && k !== "Sa" && limb === "strong") limb = "fair";
    if (!best || order[limb] < order[best.limb]) best = { limb, id: k };
  }
  return best ?? { limb: "fair", id: spec.karakas[0] };
}

/** A house judged from a reference sign: SAV plus benefic versus malefic influence. */
function frameHouseLimb(rc: ReadingContext, sign: number): Limb {
  const ben = naturalBenefics(rc.chart);
  let good = 0;
  let bad = 0;
  for (const p of rc.chart.planets) {
    const touches = p.sign === sign || aspectedSigns(p.id, p.sign).includes(sign);
    if (!touches) continue;
    const role = roleOf(rc, p.id);
    const w = p.sign === sign ? 1.2 : 1;
    if (ben.includes(p.id) || role === "yogakaraka" || role === "benefic") good += w;
    else bad += w;
  }
  const s = rc.av ? rc.av.sav[sign] : null;
  if ((s !== null && s < 25) || bad >= good + 1.5) return "weak";
  if ((s === null || s >= 28) && good >= bad) return "strong";
  return "fair";
}

function triadFrom(rc: ReadingContext, spec: TopicGateSpec, frame: FrameTriad["frame"]): FrameTriad | null {
  const lagna = rc.chart.ascendant.sign;
  const ref = frame === "Lagna" ? lagna : planet(rc, frame === "Moon" ? "Mo" : "Su")?.sign;
  if (ref === undefined) return null;
  const sign = (ref + spec.house - 1) % 12;
  const lordId = SIGN_LORDS[sign];
  let house: Limb;
  if (frame === "Lagna") {
    const hs = houseState(rc, spec.house);
    house = hs.grade === "weak" ? "weak" : hs.grade === "strong" || hs.net >= 1 ? "strong" : "fair";
  } else house = frameHouseLimb(rc, sign);
  const lord = lordLimb(rc, lordId, ref);
  const karaka = karakaLimb(rc, spec).limb;
  // A strong limb counts 1, a sound-but-unremarkable one half, a weak one 0;
  // halves round up, so three fair limbs read as 2 of 3 (nothing afflicted).
  const count = Math.floor([house, lord, karaka].reduce((t, l) => t + (l === "strong" ? 1 : l === "fair" ? 0.5 : 0), 0) + 0.5);
  return { frame, house, lord, karaka, lordId, count };
}

// ---------------------------------------------------------------------------
// Gate 1 / Gate 3 — extra factors every topic gets
// ---------------------------------------------------------------------------

/** Follow sign lords until a planet in its own sign (or a loop). */
export function finalDispositor(rc: ReadingContext, id: PlanetId): { chain: PlanetId[]; final: PlanetId | null } {
  const chain: PlanetId[] = [id];
  let cur = id;
  for (let i = 0; i < 9; i++) {
    const p = planet(rc, cur);
    if (!p) return { chain, final: null };
    const d = SIGN_LORDS[p.sign];
    if (d === cur) return { chain, final: cur };
    if (chain.includes(d)) return { chain: [...chain, d], final: null };
    chain.push(d);
    cur = d;
  }
  return { chain, final: null };
}

function conj(rc: ReadingContext, a: PlanetId, b: PlanetId): boolean {
  const p = planet(rc, a);
  const q = planet(rc, b);
  return Boolean(p && q && p.sign === q.sign);
}

function mutualAspect(rc: ReadingContext, a: PlanetId, b: PlanetId): boolean {
  const p = planet(rc, a);
  const q = planet(rc, b);
  return Boolean(p && q && p.sign !== q.sign && aspectedSigns(a, p.sign).includes(q.sign) && aspectedSigns(b, q.sign).includes(p.sign));
}

const COMBO_TEXT = {
  punarphoo: { a: "Sa" as PlanetId, b: "Mo" as PlanetId, mutual: true, text: "Saturn and the Moon are linked (Punarphoo): hesitation, delays and second thoughts around commitments", w: -0.5 },
  venusRahu: { a: "Ve" as PlanetId, b: "Ra" as PlanetId, mutual: false, text: "Venus is joined by Rahu: unconventional attractions and intense, sometimes confusing desires in relationships", w: -0.4 },
  venusMars: { a: "Ve" as PlanetId, b: "Ma" as PlanetId, mutual: false, text: "Venus and Mars are joined: strong passion with quick friction in relationships", w: -0.3 },
  mercuryRahu: { a: "Me" as PlanetId, b: "Ra" as PlanetId, mutual: false, text: "Mercury is joined by Rahu: an overactive, anxious mind and nervous strain", w: -0.4 },
  moonKetu: { a: "Mo" as PlanetId, b: "Ke" as PlanetId, mutual: false, text: "The Moon is joined by Ketu: emotional detachment, unexplained moods and sensitivity to stress", w: -0.4 },
  sunSaturn: { a: "Su" as PlanetId, b: "Sa" as PlanetId, mutual: true, text: "The Sun and Saturn are linked: friction with authority figures and recognition that comes late", w: -0.4 },
};

export function gateFactors(rc: ReadingContext, spec: TopicGateSpec): Factor[] {
  const f: Factor[] = [];
  const lagna = rc.chart.ascendant.sign;
  const sign = (lagna + spec.house - 1) % 12;
  const lord = SIGN_LORDS[sign];
  const lp = planet(rc, lord);

  // Star-lord principle: the lord gives the results of its nakshatra lord.
  if (lp) {
    const nl = NAKSHATRA_LORDS[Math.floor(lp.longitude / (360 / 27)) % 27];
    if (nl !== lord) {
      const st = planetState(rc, nl);
      const np = planet(rc, nl);
      const dus = np ? DUSTHANA.includes(np.house) && !owned(rc, nl).some((h) => DUSTHANA.includes(h)) : false;
      const w = (st.grade === "strong" ? 0.5 : st.grade === "weak" ? -0.5 : 0) + (dus ? -0.3 : 0);
      if (w !== 0) f.push({ text: `The ${ord(spec.house)} lord ${nm(lord)} stands in a nakshatra of ${nm(nl)}, which is ${st.grade}${np ? ` in the ${ord(np.house)}` : ""}; ${nm(lord)} delivers through it.`, w, short: `star lord ${nm(nl)}`, src: nm(nl) });
    }
    // Final dispositor.
    const fd = finalDispositor(rc, lord);
    if (fd.final && fd.final !== lord) {
      const g = planetState(rc, fd.final).grade;
      if (g !== "moderate") f.push({ text: `The dispositor chain from ${nm(lord)} ends in ${nm(fd.final)} (${fd.chain.map(nm).join(" → ")}), which is ${g}.`, w: g === "strong" ? 0.3 : -0.3, short: `final dispositor ${nm(fd.final)}`, src: nm(fd.final) });
    }
  }

  // Bhavat bhavam: the house counted from itself.
  const bb = ((2 * spec.house - 2) % 12) + 1;
  if (bb !== spec.house) {
    const g = houseState(rc, bb).grade;
    if (g !== "mixed") f.push({ text: `Bhavat bhavam: the ${ord(spec.house)} from the ${ord(spec.house)} is your ${ord(bb)}, which is ${g}.`, w: g === "strong" ? 0.5 : -0.5, short: `bhavat bhavam ${ord(bb)}`, src: "bhavat bhavam" });
  }

  // Badhaka link.
  const b = badhaka(rc);
  if (b.house !== spec.house) {
    const bp = planet(rc, b.lord);
    // Occupation of the house or conjunction with its lord; a planet that
    // merely rules both houses carries both meanings, not an outside block.
    const link = bp && lord !== b.lord && (bp.sign === sign || (lp && bp.sign === lp.sign));
    if (link) f.push({ text: `The badhaka lord ${nm(b.lord)} (${ord(b.house)} lord for this Lagna) ${bp!.sign === sign ? "occupies this house" : `joins the ${ord(spec.house)} lord`}: obstruction and delay.`, w: -0.5, short: "badhaka link", src: nm(b.lord) });
  }

  // Kendradhipati dosha on the lord.
  if (kendradhipati(rc, lord)) f.push({ text: `${nm(lord)} carries kendradhipati dosha (a natural benefic ruling a kendra and no trikona), so its benefic help to the ${ord(spec.house)} is reduced.`, w: -0.3, short: "kendradhipati dosha", src: nm(lord) });

  // Gulika.
  const gul = rc.special?.points.find((p) => p.key === "gulika");
  if (gul) {
    const gs = Math.floor(norm360(gul.longitude) / 30);
    if (gs === sign || (lp && gs === lp.sign)) f.push({ text: `Gulika falls ${gs === sign ? `in the ${ord(spec.house)}` : `with the ${ord(spec.house)} lord ${nm(lord)}`}: a hidden affliction that slows results.`, w: -0.4, short: "Gulika", src: "Gulika" });
  }

  // Jaimini rashi drishti on the house sign.
  {
    const hits = rc.chart.planets.filter((p) => p.sign !== sign && rashiDrishti(p.sign).includes(sign)).map((p) => p.id);
    const good = hits.filter((id) => id === "Ju" || id === "Ve");
    const bad = hits.filter((id) => id === "Sa" || id === "Ma" || id === "Ra");
    const w = 0.3 * Math.sign(good.length - bad.length);
    if (w !== 0) f.push({ text: `By Jaimini rashi drishti the ${ord(spec.house)} receives ${good.length ? `${joinAnd(good.map(nm))}` : ""}${good.length && bad.length ? " against " : ""}${bad.length ? joinAnd(bad.map(nm)) : ""}.`, w, short: "rashi drishti", src: "rashi drishti" });
  }

  // Parivartana involving the lord, by type.
  const pv = rc.yogas.find((y) => y.key.startsWith("parivartana") && y.planets.includes(lord));
  if (pv) {
    const type = /Maha/.test(pv.name) ? "Maha" : /Dainya/.test(pv.name) ? "Dainya" : /Khala/.test(pv.name) ? "Khala" : "";
    const w = type === "Maha" ? 0.6 : type === "Dainya" ? -0.3 : 0.1;
    f.push({ text: `The ${ord(spec.house)} lord is in a ${type || "sign"} parivartana (${joinAnd(pv.planets.map(nm))}): ${type === "Maha" ? "a strong mutual exchange that lifts both houses" : type === "Dainya" ? "an exchange with a dusthana lord, so gains come through difficulty" : "an exchange through the 3rd, giving fluctuating, effort-driven results"}.`, w, short: `${type} parivartana`, src: nm(lord) });
  }

  // Named combinations for this topic.
  for (const c of spec.combos ?? []) {
    const t = COMBO_TEXT[c];
    if (conj(rc, t.a, t.b) || (t.mutual && mutualAspect(rc, t.a, t.b))) f.push({ text: `${t.text}.`, w: t.w, short: c, src: `combo:${c}` });
  }

  // D60, the final karmic check — only on an exact, boundary-safe birth time.
  if (timeAccuracy(rc) === "exact" && rc.vargas?.charts.D60 && !boundaryFlags(rc).text.length) {
    const d = vargaPos(rc, lord, "D60");
    if (d && ["exalted", "own", "moolatrikona"].includes(d.dignity)) f.push({ text: `In the D60 (final karmic check, low confidence), the ${ord(spec.house)} lord ${nm(lord)} is ${d.dignity === "exalted" ? "exalted" : "in its own sign"}.`, w: 0.3, short: "D60 support", src: "D60" });
    else if (d?.dignity === "debilitated") f.push({ text: `In the D60 (final karmic check, low confidence), the ${ord(spec.house)} lord ${nm(lord)} is debilitated.`, w: -0.3, short: "D60 strain", src: "D60" });
  }

  // KP cuspal sub-lord: one more independent factor, exact birth time only.
  if (timeAccuracy(rc) === "exact") {
    const kp = kpVerdict(rc, spec.house);
    if (kp && kp.yes !== null) f.push({ text: `KP: the ${ord(spec.house)} cuspal sub-lord ${nm(kp.subLord)} signifies houses ${kp.houses.join(", ")}, which ${kp.yes ? "favours" : "does not favour"} the ${spec.topic}.`, w: kp.yes ? 0.5 : -0.5, short: "KP sub-lord", src: "KP" });
  }
  return f;
}

// ---------------------------------------------------------------------------
// Independence
// ---------------------------------------------------------------------------

const PLANET_WORDS = Object.values(PLANET_NAMES);
const VARGA_WORD = /\b(D\d{1,2})\b|Navamsa|Dasamsa|Saptamsa|Dwadasamsa|Vimsamsa|Chaturvimsamsa/;

/** The source a factor rests on: its planet, or the kind of evidence. */
export function sourceOf(f: Factor): string {
  if (f.src) return f.src;
  let best: { i: number; w: string } | null = null;
  for (const w of PLANET_WORDS) {
    const i = f.text.search(new RegExp(`\\b${w}\\b`));
    if (i >= 0 && (!best || i < best.i)) best = { i, w };
  }
  if (best) return best.w;
  if (/\bSAV\b/.test(f.text)) return "SAV";
  if (/Bhava Bala/.test(f.text)) return "Bhava Bala";
  if (/Argala/.test(f.text)) return "Argala";
  if (/Kartari/.test(f.text)) return "Kartari";
  const v = VARGA_WORD.exec(f.text);
  if (v) return v[1] ?? v[0];
  return f.short;
}

export function independent(factors: Factor[]): { support: string[]; oppose: string[] } {
  const net = new Map<string, number>();
  for (const f of factors) net.set(sourceOf(f), (net.get(sourceOf(f)) ?? 0) + f.w);
  const support = [...net.entries()].filter(([, w]) => w >= 0.3).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const oppose = [...net.entries()].filter(([, w]) => w <= -0.3).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  return { support, oppose };
}

/** Fine vargas (D10 and above) — dropped when the birth time is only good to 15 minutes. */
const FINE_VARGA = /\bD(1[0-9]|[2-6][0-9])\b|Dasamsa|Dwadasamsa|Vimsamsa|Chaturvimsamsa|D60/;
const ANY_VARGA = /\bD\d{1,2}\b|Navamsa|Dasamsa|Saptamsa|Dwadasamsa|Vimsamsa|Chaturvimsamsa|KP\b/;

// ---------------------------------------------------------------------------
// The pipeline
// ---------------------------------------------------------------------------

const STEP_DOWN: Record<GateLabel, GateLabel> = {
  "Strongly promised": "Promised",
  Promised: "Partially promised",
  "Promised with delay": "Partially promised",
  "Partially promised": "Weak",
  Weak: "Weak",
  "Not promised in this form": "Not promised in this form",
};

const lower = (c: GateResult["confidence"]): GateResult["confidence"] => (c === "High" ? "Medium" : "Low");

function limbWord(t: FrameTriad): string {
  return `${t.count}/3 (house ${t.house}, lord ${nm(t.lordId)} ${t.lord}, karaka ${t.karaka})`;
}

export function evaluateGates(rc: ReadingContext, spec: TopicGateSpec, factorsIn: Factor[]): { gate: GateResult; factors: Factor[] } {
  const acc = timeAccuracy(rc);
  const flags = boundaryFlags(rc);
  const lines: string[] = [];
  const notes: string[] = [];

  // Birth-time rule: drop the varga claims the time cannot carry.
  let factors = [...factorsIn, ...gateFactors(rc, spec)];
  if (acc === "15min") {
    const before = factors.length;
    factors = factors.filter((f) => !FINE_VARGA.test(f.text));
    if (factors.length < before) notes.push("fine-varga factors (D10 and above, D60) are left out because the birth time is only good to about 15 minutes");
  } else if (acc === "approximate") {
    factors = factors.filter((f) => !ANY_VARGA.test(f.text));
    notes.push("the birth time is approximate, so the verdict is read from the Moon chart only and divisional charts are not used");
  }

  // Gate 0.
  const base = baseStrength(rc);
  const age = ageNow(rc);
  const lagna = rc.chart.ascendant.sign;
  const lordId = SIGN_LORDS[(lagna + spec.house - 1) % 12];
  lines.push(`Gate 0 — foundation: base ${base.grade} (${base.why}). Roles: ${rolesLine(rc, spec, lordId)}.${age !== null ? ` Age now ${age}.` : ""}${flags.text.length ? ` Birth-time sensitive: ${flags.text.join("; ")}.` : ""}`);

  // Gate 1: triad.
  const frameIds = acc === "approximate" ? (["Moon"] as const) : (["Lagna", "Moon", "Sun"] as const);
  const triadSet = (h: number) => frameIds.map((fr) => triadFrom(rc, { ...spec, house: h }, fr)).filter((t): t is FrameTriad => t !== null);
  const median = (ts: FrameTriad[]) => { const c = ts.map((t) => t.count).sort((a, b) => a - b); return c.length ? c[Math.floor(c.length / 2)] : 0; };
  let triadHouse = spec.house;
  let frames = triadSet(spec.house);
  for (const h of spec.alt ?? []) {
    const alt = triadSet(h);
    if (median(alt) > median(frames)) { frames = alt; triadHouse = h; }
  }
  const T = median(frames);
  const lag = frames.find((t) => t.frame === "Lagna") ?? frames[0];
  lines.push(`Gate 1 — triad${triadHouse !== spec.house ? ` (read on the ${ord(triadHouse)}, which carries it better than the ${ord(spec.house)})` : spec.alt?.length ? ` (the ${ord(spec.house)} carries it better than the ${joinAnd(spec.alt.map(ord))})` : ""}: ${frames.map((t) => `from the ${t.frame} ${limbWord(t)}`).join("; ")} → ${T} of 3 (${T === 3 ? "strongly promised" : T === 2 ? "promised with limits" : T === 1 ? "weak or delayed" : "not promised in this form unless other factors carry it"}).`);

  // Independence.
  let { support, oppose } = independent(factors);
  if (acc === "approximate") {
    // Moon chart only: the passing Moon-frame limbs are the independent support.
    const m = frames[0];
    support = m ? (["house", "lord", "karaka"] as const).filter((k) => m[k] === "strong").map((k) => `Moon-chart ${k}`) : [];
    oppose = m ? (["house", "lord", "karaka"] as const).filter((k) => m[k] === "weak").map((k) => `Moon-chart ${k}`) : [];
  }
  const S = support.length;
  const O = oppose.length;
  lines.push(`Independent factors — supporting ${S}${S ? ` (${support.slice(0, 8).join(", ")})` : ""}; opposing ${O}${O ? ` (${oppose.slice(0, 8).join(", ")})` : ""}. Each source counts once at its net direction.`);

  // Dusthana / badhaka links and delays (Gate 5.4, 5.5).
  const links: string[] = [];
  const lp = planet(rc, lordId);
  if (lp && DUSTHANA.includes(lp.house) && !DUSTHANA.includes(spec.house)) links.push(`the ${ord(spec.house)} lord in the ${ord(lp.house)}`);
  const occ = rc.chart.planets.filter((p) => p.house === spec.house);
  for (const p of occ) {
    const dl = owned(rc, p.id).filter((h) => DUSTHANA.includes(h));
    if (dl.length && !owned(rc, p.id).includes(1) && !DUSTHANA.includes(spec.house)) links.push(`${nm(p.id)} (${joinAnd(dl.map(ord))} lord) in the house`);
  }
  if (factors.some((f) => f.short === "badhaka link")) links.push("a badhaka link");
  const delays: string[] = [];
  const hSign = (lagna + spec.house - 1) % 12;
  const sa = planet(rc, "Sa");
  if (sa && spec.house !== 8 && (sa.sign === hSign || aspectedSigns("Sa", sa.sign).includes(hSign) || (lp && lordId !== "Sa" && sa.sign === lp.sign))) {
    if (roleOf(rc, "Sa") !== "yogakaraka" && !owned(rc, "Sa").includes(spec.house)) delays.push(`Saturn ${sa.sign === hSign ? "occupies" : lp && sa.sign === lp.sign ? "joins the lord of" : "aspects"} the ${ord(spec.house)}`);
  }
  const tests = rc.chart.planets
    .filter((p) => (p.id === "Ma" || MALEFIC_NODES.includes(p.id)) && p.sign !== hSign && aspectedSigns(p.id, p.sign).includes(hSign) && roleOf(rc, p.id) !== "yogakaraka")
    .map((p) => nm(p.id));

  // D9 sustain (Gate 5.3).
  let sustain: GateResult["sustain"] = "unknown";
  const sustainWhy: string[] = [];
  if (rc.vargas && acc !== "approximate") {
    const k = karakaLimb(rc, spec).id;
    let good = 0;
    let bad = 0;
    const pairs: [PlanetId, string][] = k === lordId ? [[lordId, `${ord(spec.house)} lord and karaka`]] : [[lordId, `${ord(spec.house)} lord`], [k, "karaka"]];
    for (const [id, role] of pairs) {
      const d = vargaPos(rc, id, "D9");
      if (!d) continue;
      const nb = rc.yogas.some((y) => y.key === `nbrj-${id}`);
      if (rc.vargas.vargottama.includes(id)) { good++; sustainWhy.push(`${role} ${nm(id)} vargottama`); }
      else if (["exalted", "own", "moolatrikona"].includes(d.dignity)) { good++; sustainWhy.push(`${role} ${nm(id)} dignified in D9`); }
      else if (d.dignity === "debilitated" && !nb) { bad++; sustainWhy.push(`${role} ${nm(id)} debilitated in D9`); }
      else if (d.dignity === "greatEnemy") { bad += 0.5; sustainWhy.push(`${role} ${nm(id)} in a great enemy's sign in D9`); }
    }
    sustain = bad >= 1 && good === 0 ? "fails" : good >= 1 && bad < 1 ? "holds" : "neutral";
  }

  // The label.
  const allWeak = lag ? lag.house === "weak" && lag.lord === "weak" && lag.karaka === "weak" : false;
  let label: GateLabel;
  const why: string[] = [];
  // "Promised" in any form needs 3+ independent supporting factors. Where the
  // rule leaves a choice — 1 of 3 is "weak or delayed", 3 of 3 is strong or
  // plain — the choice goes by whether that support outweighs the opposition.
  const enough = S >= 3;
  const outweighs = S > O;
  if (T === 3) label = enough ? (outweighs ? "Strongly promised" : "Promised") : "Partially promised";
  else if (T === 2) label = enough ? "Promised" : "Partially promised";
  else if (T === 1) label = enough && outweighs ? "Promised with delay" : "Weak";
  else label = allWeak && links.length ? "Not promised in this form" : "Weak";
  if (!enough && T >= 1) why.push(`fewer than three independent supporting factors (${S})`);
  else if (T === 1 && !outweighs) why.push(`1 of 3, and the supporting factors (${S}) do not outweigh the opposing ones (${O}), so weak rather than delayed`);
  else if (T === 3 && !outweighs) why.push(`3 of 3, but the opposing factors (${O}) match the supporting ones (${S}), so not "strongly"`);

  if (sustain === "fails" && ["Strongly promised", "Promised", "Promised with delay"].includes(label)) {
    label = "Partially promised";
    why.push("D1 promises it but the Navamsa does not sustain it");
  }
  if ((links.length || delays.length) && (label === "Strongly promised" || label === "Promised")) {
    label = "Promised with delay";
    why.push(`delayed, not denied, by ${joinAnd([...links, ...delays])}`);
  }
  if (base.grade === "weak" && label !== STEP_DOWN[label]) {
    why.push(`scaled down one step because the chart's base is weak`);
    label = STEP_DOWN[label];
  }
  if (label === "Not promised in this form") why.push(`house, lord and karaka are all weak and ${joinAnd(links)}`);

  lines.push(`Gate 2 — maturity: ${[...new Set([lordId, ...spec.karakas])].map((id) => `${nm(id)} ${MATURITY[id]}`).join(", ")}${age !== null ? (() => { const late = [...new Set([lordId, ...spec.karakas])].filter((id) => MATURITY[id] > age); return late.length ? `; full results from ${joinAnd(late.map((id) => `${nm(id)} (${MATURITY[id]})`))} are still ahead` : "; all have matured"; })() : ""}.`);
  lines.push(`Gate 3 — modifiers: ${[...delays.map((d) => `${d} (delays)`), ...tests.map((t) => `${t} aspects the ${ord(spec.house)} (tests, does not deny)`)].join("; ") || "no malefic aspect or Saturn influence on the house"}.`);
  lines.push(`Gate 5 — resolution: D9 ${sustain === "holds" ? "sustains the promise" : sustain === "fails" ? "does not sustain it" : sustain === "neutral" ? "is neutral" : "not read"}${sustainWhy.length ? ` (${sustainWhy.join(", ")})` : ""}; dusthana/badhaka links: ${links.length ? `${joinAnd(links)} (${allWeak ? "deny, as house, lord and karaka are all weak" : "reduce or delay, do not deny"})` : "none"}.${why.length ? ` Verdict adjusted: ${why.join("; ")}.` : ""}`);

  // Conflict (Gate 5.6) and confidence, judged against the verdict's own
  // direction: for a positive verdict the supporting factors agree with it,
  // for Weak / Not promised the opposing ones (and the failed triad) do.
  const positive = ["Strongly promised", "Promised", "Promised with delay"].includes(label);
  const neutral = label === "Partially promised";
  const agree = positive ? S : neutral ? Math.min(S, O + (3 - T)) : O + (3 - T);
  const against = positive ? O : neutral ? Math.abs(S - O) : S;
  let conflict: string | null = null;
  if (O >= 2 && S >= 2 && against * 2 > agree) conflict = `${joinAnd(support.slice(0, 3))} support the ${spec.topic}, while ${joinAnd(oppose.slice(0, 3))} work against it. Both are real; the result comes in a mixed form and the verdict is held with less certainty.`;
  else if (!positive && !neutral && S >= 3) conflict = `the house, its lord and its karaka are not strong (triad ${T} of 3), yet ${S} independent factors (${joinAnd(support.slice(0, 3))}) support the ${spec.topic}. The promise is thin at its root but helped from outside; it may come in a modified form.`;

  let confidence: GateResult["confidence"];
  let reason: string;
  if (conflict) { confidence = agree <= 1 ? "Low" : "Medium"; reason = `split evidence (${S} for, ${O} against, triad ${T} of 3)`; }
  else if (agree >= 3 && agree >= 2 * against) { confidence = "High"; reason = positive ? `${S} independent factors agree, ${O} against` : `triad ${T} of 3 and ${O} independent factors against, only ${S} for`; }
  else if (S + O <= 1) { confidence = "Low"; reason = "only one factor speaks to it"; }
  else { confidence = "Medium"; reason = `${S} for and ${O} against with triad ${T} of 3, not enough agreement for High`; }
  if (flags.d10 && spec.varga === "D10") { confidence = lower(confidence); reason += "; Dasamsa Lagna near a boundary, so the D10 reading is low confidence"; }
  if (acc === "approximate") { confidence = "Low"; reason += "; approximate birth time, Moon chart only"; }
  else if (acc === "15min" && spec.varga && /^D(1\d|[2-6]\d)$/.test(spec.varga)) { confidence = lower(confidence); reason += `; ${spec.varga} not used on a ±15-minute time`; }
  if (flags.lagna) { confidence = lower(confidence); reason += "; Lagna within 1° of a sign boundary"; }
  else if (flags.d9 && sustain !== "unknown") { confidence = lower(confidence); reason += "; Navamsa Lagna near a boundary, so the D9 test is low confidence"; }
  if (notes.length) lines.push(`Birth time: ${notes.join("; ")}.`);
  if (conflict) lines.push(`Conflict — ${conflict}`);

  return {
    gate: {
      label,
      level: LABEL_LEVEL[label],
      confidence,
      confidenceReason: reason,
      triad: frames,
      triadCount: T,
      support,
      oppose,
      sustain,
      conflict,
      lines,
    },
    factors,
  };
}

/** A topic's judgement through the gates: lists, label, confidence and the gate lines. */
export function judgeGated(rc: ReadingContext, factors: Factor[], spec: TopicGateSpec): Judgement {
  const { gate, factors: used } = evaluateGates(rc, spec, factors);
  const { support, oppose } = split(used);
  const net = [...support, ...oppose].reduce((t, f) => t + f.w, 0);
  return { level: gate.level, net, confidence: gate.confidence, support, oppose, label: gate.label, gate };
}

// ---------------------------------------------------------------------------
// Gate 3 — yogas count only when they can deliver
// ---------------------------------------------------------------------------

export function yogaQualifies(rc: ReadingContext, y: { key: string; planets: PlanetId[] }): { ok: boolean; why: string; dasha: string | null } {
  const vipareeta = y.key.startsWith("vrj-");
  const bad: string[] = [];
  for (const id of y.planets) {
    const p = planet(rc, id);
    if (!p) continue;
    if (planetState(rc, id).grade === "weak") bad.push(`${nm(id)} weak`);
    if (p.combust && id !== "Su" && id !== "Ra" && id !== "Ke") bad.push(`${nm(id)} combust`);
    if (!vipareeta && DUSTHANA.includes(p.house)) bad.push(`${nm(id)} in the ${ord(p.house)}`);
  }
  let dasha: string | null = null;
  if (rc.dashaTree && rc.chart.birthUtc && y.planets.length) {
    const b = rc.chart.birthUtc.getTime();
    const now = rc.now.getTime();
    const useful = rc.dashaTree.filter((m) => y.planets.includes(m.lord) && m.end.getTime() > b + 16 * YEAR && m.start.getTime() < b + 75 * YEAR);
    const md = useful.find((m) => m.end.getTime() > now) ?? useful[useful.length - 1];
    if (md) dasha = `${nm(md.lord)} Mahadasha (${md.start.getUTCFullYear()}–${md.end.getUTCFullYear()})`;
    else bad.push("no Mahadasha of its planets falls between ages 16 and 75");
  }
  return { ok: bad.length === 0, why: bad.join(", "), dasha };
}

/** One factor for a set of yogas: qualified ones counted and named with their activating dasha. */
export function yogaFactor(rc: ReadingContext, ys: { key: string; name: string; planets: PlanetId[] }[], kind: string, per = 0.8): Factor | null {
  if (!ys.length) return null;
  const q = ys.map((y) => ({ y, r: yogaQualifies(rc, y) }));
  const ok = q.filter((x) => x.r.ok);
  const no = q.filter((x) => !x.r.ok);
  const okTxt = ok.map(({ y, r }) => `${y.name}${y.planets.length ? ` (${y.planets.map(nm).join(", ")})` : ""}${r.dasha ? `, activated in the ${r.dasha}` : ""}`);
  const noTxt = no.map(({ y, r }) => `${y.name} (${r.why})`);
  if (ok.length) {
    return {
      text: `${ok.length > 1 ? `${kind} yogas that can deliver` : `A ${kind} yoga that can deliver`}: ${joinAnd(okTxt)}.${noTxt.length ? ` Present but not counted: ${joinAnd(noTxt)}.` : ""}`,
      w: Math.min(2, per * ok.length),
      short: ok.length > 1 ? `${kind} yogas` : ok[0].y.name.replace(/ \(.*\)$/, ""),
      src: `yoga:${kind}`,
    };
  }
  return { text: `${cap(kind)} yogas are present but not counted, as their planets cannot deliver: ${joinAnd(noTxt)}.`, w: 0.1, short: `${kind} yogas (not counted)`, src: `yoga:${kind}` };
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
