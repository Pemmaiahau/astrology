import { aspectedSigns } from "@/utils/astrology/aspects";
import type { CharaPeriod } from "@/utils/astrology/charaDasha";
import { computeAutoChart } from "@/utils/astrology/chart";
import { PLANET_NAMES, SHADBALA_PLANETS, SIGNS, SIGN_LORDS } from "@/utils/astrology/constants";
import { activeDashaAt } from "@/utils/astrology/dasha";
import { naturalRelation } from "@/utils/astrology/states";
import type { ChartData, DashaPeriod, GeoPlace, NodeMode, PlanetId } from "@/utils/astrology/types";
import { vargaSign } from "@/utils/astrology/varga";
import type { YoginiPeriod } from "@/utils/astrology/yogini";
import { badhakaFor, marakasFor } from "../lordships";
import { cap, joinAnd, lordOf, ord, owned, planet, ratio, type ReadingContext } from "../reading/context";
import { roleOf, type Factor } from "../reading/judge";
import { relevance, type TimingSpec } from "../reading/timeline";

/**
 * The computed facts behind the Married Life reading: who each partner is in
 * the write-up, the links between the two charts, the joint dasha windows,
 * and the checks of known events (wedding, children's births).
 */

export const YEAR = 365.25 * 86400000;
const MONTH = YEAR / 12;
export const name = (id: PlanetId) => PLANET_NAMES[id];
/** "the Moon", "Mars". */
export const the = (id: PlanetId) => (id === "Su" || id === "Mo" ? `the ${PLANET_NAMES[id]}` : PLANET_NAMES[id]);

export interface Side {
  rc: ReadingContext;
  role: "husband" | "wife";
  /** "H" or "W": the prefix of references to the partner's own report (H§12). */
  tag: "H" | "W";
  /** Display name: the entered name, or "Husband" / "Wife". */
  label: string;
  he: string;
  his: string;
  him: string;
}

export function makeSide(rc: ReadingContext, role: "husband" | "wife", label: string): Side {
  return role === "husband"
    ? { rc, role, tag: "H", label: label || "Husband", he: "he", his: "his", him: "him" }
    : { rc, role, tag: "W", label: label || "Wife", he: "she", his: "her", him: "her" };
}

export const ref = (s: Side, ...n: number[]) => n.map((x) => `${s.tag}§${x}`).join(", ");
export const houseSignOf = (rc: ReadingContext, h: number) => (rc.chart.ascendant.sign + h - 1) % 12;
export const houseFrom = (rc: ReadingContext, sign: number) => ((sign - rc.chart.ascendant.sign + 12) % 12) + 1;
export const signOf = (rc: ReadingContext, id: PlanetId) => planet(rc, id)?.sign;

const fmtM = (t: number) => new Date(t).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
/** "Jun–Oct 2027" within a year, "Nov 2027 – Apr 2028" across years. */
export function range(a: number, b: number): string {
  const A = new Date(a);
  const B = new Date(b);
  if (A.getUTCFullYear() === B.getUTCFullYear()) {
    const m = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
    return m(A) === m(B) ? fmtM(a) : `${m(A)}–${m(B)} ${A.getUTCFullYear()}`;
  }
  return `${fmtM(a)} – ${fmtM(b)}`;
}
export const month = fmtM;

// ---------------------------------------------------------------------------
// Roles and strength
// ---------------------------------------------------------------------------

/** "the yogakaraka", "his badhaka", "a maraka", "his 7th lord" — what a planet is for this Lagna. */
export function roleNotes(s: Side, id: PlanetId): string[] {
  const rc = s.rc;
  const lagna = rc.chart.ascendant.sign;
  const out: string[] = [];
  const hs = owned(rc, id);
  if (roleOf(rc, id) === "yogakaraka") out.push("the yogakaraka");
  if (hs.includes(1)) out.push(`${s.his} Lagna lord`);
  if (hs.includes(7)) out.push(`${s.his} 7th lord`);
  if (badhakaFor(lagna).lord === id) out.push(`${s.his} badhaka`);
  if (marakasFor(lagna).includes(id) && !hs.includes(7)) out.push("a maraka");
  return out;
}

export function strongestWeakest(rc: ReadingContext): { strong: PlanetId; weak: PlanetId } | null {
  const list = (SHADBALA_PLANETS as PlanetId[]).map((id) => ({ id, r: ratio(rc, id) })).filter((x) => x.r !== null) as { id: PlanetId; r: number }[];
  if (!list.length) return null;
  list.sort((a, b) => b.r - a.r);
  return { strong: list[0].id, weak: list[list.length - 1].id };
}

/** The planet the given planet exchanges signs with, if any. */
export function exchangeWith(rc: ReadingContext, id: PlanetId): PlanetId | null {
  const p = planet(rc, id);
  if (!p) return null;
  const q = rc.chart.planets.find((x) => x.id !== id && SIGN_LORDS[p.sign] === x.id && SIGN_LORDS[x.sign] === id);
  return q?.id ?? null;
}

export const neechabhanga = (rc: ReadingContext, id: PlanetId) => rc.yogas.some((y) => y.key === `nbrj-${id}`);

/** Uncancelled doshas a planet takes part in. */
export function doshasOf(rc: ReadingContext, id: PlanetId) {
  return rc.extended.filter((x) => x.kind === "dosha" && !x.cancelled && x.planets.includes(id));
}

// ---------------------------------------------------------------------------
// Timing specs and relevance
// ---------------------------------------------------------------------------

export function marriageSpec(s: Side): TimingSpec {
  const karakas: TimingSpec["karakas"] = [{ id: "Ve", label: "the marriage karaka" }];
  if (s.role === "wife") karakas.push({ id: "Ju", label: "the husband significator" });
  if (s.rc.jaimini) karakas.push({ id: s.rc.jaimini.karakas.DK, label: "the Darakaraka" });
  return {
    anchor: 7, houses: [2, 11], karakas,
    signs: s.rc.jaimini ? [{ sign: s.rc.jaimini.upapada, label: "the UL" }] : [],
    varga: { id: "D9", houses: [1, 7] }, active: "", pressure: "",
  };
}

export function childSpec(): TimingSpec {
  return { anchor: 5, houses: [9, 2], karakas: [{ id: "Ju", label: "the significator of children" }], varga: { id: "D7", houses: [1, 5] }, active: "", pressure: "" };
}

export function lordValue(s: Side, spec: TimingSpec, id: PlanetId): number {
  const r = relevance(s.rc, spec, id);
  if (r.score < 2) return 0;
  return r.tone === "pressure" ? -1 : 1;
}

// ---------------------------------------------------------------------------
// Event checks: the wedding, the children's births
// ---------------------------------------------------------------------------

export function eventChart(dateISO: string, time: string | undefined, place: GeoPlace | null | undefined, fallback: GeoPlace | null, rc: ReadingContext, nodeMode: NodeMode): ChartData | null {
  const p = place ?? fallback;
  if (!p || !dateISO) return null;
  try {
    return computeAutoChart({ name: "", dateISO, time: time || "12:00", place: p }, rc.ayanamsha, nodeMode);
  } catch {
    return null;
  }
}

const at = <T extends { start: Date; end: Date }>(list: T[] | undefined, t: number): T | undefined =>
  list?.find((x) => t >= x.start.getTime() && t < x.end.getTime());

export interface SystemCheck {
  /** "Mars–Venus–Mercury. Mars is yogakaraka and his UL lord; Venus occupies his 7th." */
  vim: string;
  vimPointed: boolean;
  /** Lords that scored for the event / did not (AD level). */
  delivered: PlanetId[];
  weak: PlanetId[];
  yogini: string | null;
  yoginiPointed: boolean;
  chara: string | null;
  charaPointed: boolean;
}

export function systemsAt(s: Side, when: Date, spec: TimingSpec, signs: { sign: number; label: string }[]): SystemCheck | null {
  const rc = s.rc;
  if (!rc.dashaTree) return null;
  const a = activeDashaAt(rc.dashaTree, when);
  if (!a) return null;
  const reasons: string[] = [];
  const delivered: PlanetId[] = [];
  const weak: PlanetId[] = [];
  let best = 0;
  const seen = new Set<PlanetId>();
  for (const [lvl, p] of [[1, a.maha], [2, a.antar], [3, a.pratyantar]] as [number, DashaPeriod][]) {
    const r = relevance(rc, spec, p.lord);
    if (lvl < 3) best = Math.max(best, r.score);
    else if (r.score >= 3) best = Math.max(best, 2);
    if (r.score >= 2) {
      if (!delivered.includes(p.lord)) delivered.push(p.lord);
      if (!seen.has(p.lord)) reasons.push(`${name(p.lord)} is ${joinAnd(r.tags.slice(0, 2))}`);
      seen.add(p.lord);
    } else if (lvl === 2) weak.push(p.lord);
  }
  const vim = `${name(a.maha.lord)}–${name(a.antar.lord)}–${name(a.pratyantar.lord)}.${reasons.length ? ` ${reasons.join("; ")}.` : ""}`;
  const t = when.getTime();
  let yogini: string | null = null;
  let yoginiPointed = false;
  const ym = at<YoginiPeriod>(rc.confirm?.yogini, t);
  const ya = at<YoginiPeriod>(ym?.children, t);
  const yp = ya ?? ym;
  if (yp) {
    const r = relevance(rc, spec, yp.yogini.lord);
    yoginiPointed = r.score >= 2;
    yogini = `Yogini was ${yp.yogini.name} (${name(yp.yogini.lord)}${yoginiPointed ? `, ${r.tags[0]}` : ""}).`;
  }
  let chara: string | null = null;
  let charaPointed = false;
  const cm = at<CharaPeriod>(rc.confirm?.chara, t);
  if (cm) {
    const h = houseFrom(rc, cm.sign);
    const hit = [...signs.filter((x) => x.sign === cm.sign).map((x) => x.label), ...(h === spec.anchor ? [`${s.his} ${ord(h)} house`] : [])];
    charaPointed = hit.length > 0;
    chara = `Chara was ${SIGNS[cm.sign]}${hit.length ? `, ${joinAnd([...new Set(hit)])}` : ` (${s.his} ${ord(h)})`}.`;
  }
  return { vim, vimPointed: best >= 2, delivered, weak, yogini, yoginiPointed, chara, charaPointed };
}

/** Jupiter and Saturn at the event on the given target signs (by occupation or aspect). */
export function transitHits(ev: ChartData, targets: { sign: number; label: string }[]): { ju: string[]; sa: string[]; juSign: number; saSign: number } {
  const ju = ev.planets.find((p) => p.id === "Ju")!;
  const sa = ev.planets.find((p) => p.id === "Sa")!;
  const on = (id: PlanetId, from: number) => [...new Set(targets.filter((t) => t.sign === from || aspectedSigns(id, from).includes(t.sign)).map((t) => t.label))];
  return { ju: on("Ju", ju.sign), sa: on("Sa", sa.sign), juSign: ju.sign, saSign: sa.sign };
}

// ---------------------------------------------------------------------------
// The links between the two charts
// ---------------------------------------------------------------------------

export interface LinkFactor extends Factor {
  /** Which partner's planet or point makes the link; null for pair-level facts. */
  from: "husband" | "wife" | null;
  kind: "spouse" | "overlay" | "pair" | "d9";
}

const ASPECT_NO = (id: PlanetId, from: number, to: number) => ((to - from + 12) % 12) + 1;

export function linkFactors(h: Side, w: Side): LinkFactor[] {
  const f: LinkFactor[] = [];
  const add = (x: LinkFactor) => f.push(x);
  for (const [x, y] of [[h, w], [w, h]] as [Side, Side][]) {
    const yL = y.rc.chart.ascendant.sign;
    const yM = signOf(y.rc, "Mo")!;
    const yVe = signOf(y.rc, "Ve")!;
    const y7 = houseSignOf(y.rc, 7);
    const x7 = houseSignOf(x.rc, 7);
    const yA1 = y.rc.jaimini?.arudhaLagna;
    const where = (sign: number) => (sign === yL ? `${y.his} Lagna sign` : `${y.his} Moon sign`);
    const hits = (sign: number | undefined) => sign !== undefined && (sign === yL || sign === yM);
    const from = x.role;

    if (x7 === yL) add({ from, kind: "spouse", w: 1, short: `${x.role}'s 7th = ${y.role}'s Lagna`, text: `${cap(y.his)} Lagna (${SIGNS[yL]}) is ${x.his} 7th sign: ${y.he} is the spouse ${x.his} chart describes (${ref(x, 4)}).` });
    else if (x7 === yM) add({ from, kind: "spouse", w: 0.8, short: `${x.role}'s 7th = ${y.role}'s Moon`, text: `${cap(y.his)} Moon sign (${SIGNS[yM]}) is ${x.his} 7th sign: an emotional fit with what ${x.his} chart seeks (${ref(x, 4)}).` });

    const ul = x.rc.jaimini?.upapada;
    if (ul !== undefined) {
      if (yA1 !== undefined && ul === yA1) add({ from, kind: "spouse", w: 1, short: `${x.role}'s UL = ${y.role}'s A1`, text: `${cap(x.his)} Upapada is ${SIGNS[ul]}, which is exactly ${y.his} Arudha Lagna (${ref(x, 15)} = ${ref(y, 15)}).` });
      else if (hits(ul)) add({ from, kind: "spouse", w: 0.6, short: `${x.role}'s UL on ${y.role}`, text: `${cap(x.his)} Upapada (${SIGNS[ul]}) falls on ${where(ul)} (${ref(x, 15)}).` });
      if (ul === y7) {
        const inIt = y.rc.chart.planets.filter((p) => p.sign === y7).map((p) => name(p.id));
        add({ from, kind: "spouse", w: 0.5, short: `${x.role}'s UL = ${y.role}'s 7th`, text: `${cap(x.his)} Upapada (${SIGNS[ul]}) is ${y.his} 7th house${inIt.length ? `, where ${y.his} ${joinAnd(inIt)} ${inIt.length > 1 ? "sit" : "sits"}` : ""} (${ref(x, 15)}, ${ref(y, 5)}).` });
      }
    }

    const l7 = planet(x.rc, lordOf(x.rc, 7));
    if (l7 && hits(l7.sign)) add({ from, kind: "spouse", w: 0.5, short: `${x.role}'s 7th lord on ${y.role}`, text: `${cap(x.his)} 7th lord ${name(l7.id)} sits in ${SIGNS[l7.sign]}, ${where(l7.sign)} (${ref(x, 5)}).` });

    const dk = x.rc.jaimini?.karakas.DK;
    if (dk) {
      const dkSign = signOf(x.rc, dk);
      const dkD9 = vargaSign("D9", planet(x.rc, dk)!.longitude);
      if (hits(dkSign)) add({ from, kind: "spouse", w: 0.6, short: `${x.role}'s DK on ${y.role}`, text: `${cap(x.his)} Darakaraka ${name(dk)} sits in ${SIGNS[dkSign!]}, ${where(dkSign!)} (${ref(x, 15)}).` });
      else if (dkD9 === yL) add({ from, kind: "d9", w: 0.4, short: `${x.role}'s DK in D9 on ${y.role}`, text: `${cap(x.his)} Darakaraka ${name(dk)} sits in ${SIGNS[dkD9]} in D9, ${y.his} Lagna sign (${ref(x, 8)}).` });
    }

    const ll = planet(x.rc, lordOf(x.rc, 1));
    if (ll && ll.sign === yL) add({ from, kind: "overlay", w: 0.5, short: `${x.role}'s Lagna lord in ${y.role}'s Lagna`, text: `${cap(x.his)} Lagna lord, ${the(ll.id)}, sits in ${y.his} Lagna sign (${SIGNS[yL]}).` });

    const karaka: PlanetId = x.role === "husband" ? "Ve" : "Ju";
    const ks = signOf(x.rc, karaka);
    if (karaka === "Ve" && hits(ks)) add({ from, kind: "spouse", w: 0.5, short: `${x.role}'s Venus on ${y.role}`, text: `${cap(x.his)} Venus, the significator of the wife, sits in ${SIGNS[ks!]}, ${where(ks!)}.` });

    // Jupiter: where it falls in the other chart and what it aspects there.
    const xJu = signOf(x.rc, "Ju");
    if (xJu !== undefined) {
      const targets: { sign: number; label: string; w: number }[] = [
        { sign: yL, label: `${y.his} Lagna`, w: 0.3 },
        { sign: yM, label: `${y.his} Moon`, w: 0.3 },
        { sign: yVe, label: `${y.his} Venus`, w: 0.15 },
        { sign: y7, label: `${y.his} 7th house`, w: 0.25 },
        { sign: houseSignOf(y.rc, 2), label: `${y.his} 2nd (wealth)`, w: 0.15 },
        { sign: houseSignOf(y.rc, 4), label: `${y.his} 4th (home)`, w: 0.15 },
      ];
      const on = targets.filter((t) => t.sign === xJu);
      const asp = targets.filter((t) => t.sign !== xJu && aspectedSigns("Ju", xJu).includes(t.sign));
      if (on.length || asp.length) {
        const byNo = new Map<number, string[]>();
        for (const t of asp) {
          const n = ASPECT_NO("Ju", xJu, t.sign);
          byNo.set(n, [...(byNo.get(n) ?? []), t.label.replace(`${y.his} `, "")]);
        }
        const aspText = [...byNo.entries()].sort((a, b) => a[0] - b[0]).map(([n, ls]) => `${y.his} ${joinAnd(ls)} (${ord(n)} aspect)`);
        const head = on.length
          ? `${cap(x.his)} Jupiter sits on ${joinAnd(on.map((t) => t.label))}`
          : `${cap(x.his)} Jupiter falls in ${y.his} ${ord(houseFrom(y.rc, xJu))}`;
        const wsum = Math.min(1, on.reduce((t, x2) => t + x2.w * 2, 0) + asp.reduce((t, x2) => t + x2.w, 0));
        // Jupiter's four aspects nearly always touch one of the six points; only a real hit counts.
        if (wsum >= 0.3) add({ from, kind: "overlay", w: wsum, short: `${x.role}'s Jupiter on ${y.role}`, text: `${head}${aspText.length ? ` and aspects ${joinAnd(aspText)}` : ""} (${ref(x, 5)}, ${ref(x, 7)}).` });
      }
    }

    // Hard overlays.
    const xSa = signOf(x.rc, "Sa");
    if (xSa === yM) add({ from, kind: "overlay", w: -0.6, short: `${x.role}'s Saturn on ${y.role}'s Moon`, text: `${cap(x.his)} Saturn sits on ${y.his} Moon (${SIGNS[yM]}): ${x.he} brings duty and restraint that ${y.he} can feel as coldness.` });
    else if (xSa === yVe) add({ from, kind: "overlay", w: -0.3, short: `${x.role}'s Saturn on ${y.role}'s Venus`, text: `${cap(x.his)} Saturn sits on ${y.his} Venus: affection is shown through duty more than romance.` });
    const xMa = signOf(x.rc, "Ma");
    if (xMa === yM || xMa === yVe) add({ from, kind: "overlay", w: -0.3, short: `${x.role}'s Mars on ${y.role}`, text: `${cap(x.his)} Mars sits on ${y.his} ${xMa === yM ? "Moon" : "Venus"} (${SIGNS[xMa!]}): attraction and energy, and tempers that rise quickly.` });
    const xRa = signOf(x.rc, "Ra");
    if (xRa === yM) add({ from, kind: "overlay", w: -0.4, short: `${x.role}'s Rahu on ${y.role}'s Moon`, text: `${cap(x.his)} Rahu sits on ${y.his} Moon: fascination, with restlessness or misunderstanding.` });
    else if (xRa !== undefined && aspectedSigns("Ra", xRa).includes(yM)) {
      const n = ASPECT_NO("Ra", xRa, yM);
      add({ from, kind: "overlay", w: -0.3, short: `${x.role}'s Rahu aspects ${y.role}'s Moon`, text: `${cap(x.his)} Rahu aspects ${y.his} Moon with its ${ord(n)} aspect (${ref(x, 7)}). When ${x.he} worries, it reaches ${y.his} mind directly, and irritation follows. It is not a fault in either of you.` });
    }
    const xKe = signOf(x.rc, "Ke");
    if (xKe === yM) add({ from, kind: "overlay", w: -0.4, short: `${x.role}'s Ketu on ${y.role}'s Moon`, text: `${cap(x.his)} Ketu sits on ${y.his} Moon: a deep but sometimes distant emotional tie.` });
    else if (xKe === houseSignOf(y.rc, 4)) add({ from, kind: "overlay", w: -0.2, short: `${x.role}'s Ketu in ${y.role}'s 4th`, text: `${cap(x.his)} Ketu falls in ${y.his} 4th: at times emotional distance at home.` });
  }

  // Pair-level facts.
  const hL = h.rc.chart.ascendant.sign;
  const wL = w.rc.chart.ascendant.sign;
  const pair = [((wL - hL + 12) % 12) + 1, ((hL - wL + 12) % 12) + 1].sort((a, b) => a - b).join("/");
  const LAGNA_PAIR: Record<string, [number, string]> = {
    "1/1": [0.3, "are the same sign: similar instincts"],
    "7/7": [0.4, "are opposite each other: you complement rather than mirror each other"],
    "5/9": [0.5, "are in trine: easy understanding of each other's values"],
    "3/11": [0.2, "are 3/11 apart: practical cooperation"],
    "4/10": [0.1, "are 4/10 apart: home and duty pull in related directions"],
    "6/8": [-0.6, "are 6/8 apart: different rhythms that need conscious adjustment"],
    "2/12": [-0.3, "are 2/12 apart: different priorities over money and space"],
  };
  const lp = LAGNA_PAIR[pair];
  if (lp) f.push({ from: null, kind: "pair", w: lp[0], short: `Lagnas ${pair}`, text: `Your Lagnas (${SIGNS[hL]} and ${SIGNS[wL]}) ${lp[1]}.` });
  const hl = SIGN_LORDS[hL];
  const wl = SIGN_LORDS[wL];
  if (hl !== wl) {
    const r = naturalRelation(hl, wl) + naturalRelation(wl, hl);
    if (r >= 2) f.push({ from: null, kind: "pair", w: 0.3, short: "Lagna lords friends", text: `Your Lagna lords, ${name(hl)} and ${name(wl)}, are natural friends.` });
    else if (r <= -2) f.push({ from: null, kind: "pair", w: -0.3, short: "Lagna lords enemies", text: `Your Lagna lords, ${name(hl)} and ${name(wl)}, are natural enemies: you go about things differently.` });
  }
  const hd = h.rc.vargas?.charts.D9.ascendant;
  const wd = w.rc.vargas?.charts.D9.ascendant;
  if (hd !== undefined && wd !== undefined) {
    if ((hd + 6) % 12 === wd) f.push({ from: null, kind: "d9", w: 0.6, short: "D9 Lagnas 1/7", text: `In the Navamsa her Lagna (${SIGNS[wd]}) is his 7th: the marriage chart confirms the match (${ref(h, 8)}, ${ref(w, 8)}).` });
    if (wd === hL) f.push({ from: null, kind: "d9", w: 0.5, short: "her D9 Lagna = his Lagna", text: `Her D9 Lagna is ${SIGNS[wd]}, which is his D1 Lagna (${ref(w, 8)}).` });
    if (hd === wL) f.push({ from: null, kind: "d9", w: 0.5, short: "his D9 Lagna = her Lagna", text: `His D9 Lagna is ${SIGNS[hd]}, which is her D1 Lagna (${ref(h, 8)}).` });
  }
  return f;
}

// ---------------------------------------------------------------------------
// Joint dasha windows
// ---------------------------------------------------------------------------

export interface Seg {
  start: number;
  end: number;
  h: number;
  w: number;
  hPer: PlanetId[][];
  wPer: PlanetId[][];
}

function periodsAt(tree: DashaPeriod[] | null, level: 2 | 3): { lords: PlanetId[]; start: number; end: number }[] {
  const out: { lords: PlanetId[]; start: number; end: number }[] = [];
  for (const md of tree ?? []) for (const ad of md.children ?? []) {
    if (level === 2) out.push({ lords: [md.lord, ad.lord], start: ad.start.getTime(), end: ad.end.getTime() });
    else for (const pd of ad.children ?? []) out.push({ lords: [md.lord, ad.lord, pd.lord], start: pd.start.getTime(), end: pd.end.getTime() });
  }
  return out;
}

/**
 * Strain on the household from one partner's running periods: AD and PD lords
 * that rule or occupy the 6th, 8th or 12th (debts, upheaval, loss) or take
 * part in an active dosha weigh against; lords that favour the marriage
 * weigh for. Used for the challenging windows, which the sample reads from
 * dusthana periods rather than from marriage significators alone.
 */
export function strainValue(s: Side, lords: PlanetId[]): number {
  const spec = marriageSpec(s);
  let v = 0;
  lords.forEach((id, i) => {
    const wgt = i === 0 ? 0.5 : 1;
    const hs = owned(s.rc, id);
    const p = planet(s.rc, id);
    const dus = (hs.some((x) => [6, 8, 12].includes(x)) && !hs.includes(1)) || (p !== undefined && [6, 8, 12].includes(p.house) && !hs.includes(1) && ["Sa", "Ma", "Ra", "Ke", "Su"].includes(id));
    const dosha = doshasOf(s.rc, id).length > 0;
    if (dus || dosha) v -= wgt;
    else {
      const r = relevance(s.rc, spec, id);
      if (r.score >= 2 && r.tone !== "pressure") v += 0.5 * wgt;
    }
  });
  return v;
}

export function jointSegments(h: Side, w: Side, spec: (s: Side) => TimingSpec, from: number, to: number, level: 2 | 3, value?: (s: Side, lords: PlanetId[]) => number): Seg[] {
  const hp = periodsAt(h.rc.dashaTree, level).filter((p) => p.end > from && p.start < to);
  const wp = periodsAt(w.rc.dashaTree, level).filter((p) => p.end > from && p.start < to);
  const cuts = [...new Set([from, to, ...[...hp, ...wp].flatMap((p) => [p.start, p.end]).filter((t) => t > from && t < to)])].sort((a, b) => a - b);
  const hs = spec(h);
  const ws = spec(w);
  const val = (s: Side, sp: TimingSpec, l: PlanetId[]) => lordValue(s, sp, l[1]) + 0.5 * lordValue(s, sp, l[0]) + (l[2] ? 0.5 * lordValue(s, sp, l[2]) : 0);
  const out: Seg[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    const a = hp.find((p) => mid >= p.start && mid < p.end);
    const b = wp.find((p) => mid >= p.start && mid < p.end);
    if (!a || !b) continue;
    out.push({
      start: cuts[i], end: cuts[i + 1],
      h: value ? value(h, a.lords) : val(h, hs, a.lords),
      w: value ? value(w, b.lords) : val(w, ws, b.lords),
      hPer: [a.lords], wPer: [b.lords],
    });
  }
  return out;
}

export function mergeSegs(list: Seg[], keep: (s: Seg) => boolean, minMonths = 2): Seg[] {
  const out: Seg[] = [];
  const add = (xs: PlanetId[][], ys: PlanetId[][]) => {
    for (const y of ys) if (!xs.some((x) => x.join() === y.join())) xs.push(y);
  };
  for (const s of list) {
    if (!keep(s)) continue;
    const last = out[out.length - 1];
    if (last && s.start - last.end < MONTH / 2) {
      const a = last.end - last.start;
      const b = s.end - s.start;
      last.h = (last.h * a + s.h * b) / (a + b);
      last.w = (last.w * a + s.w * b) / (a + b);
      last.end = s.end;
      add(last.hPer, s.hPer);
      add(last.wPer, s.wPer);
    } else out.push({ ...s, hPer: [...s.hPer], wPer: [...s.wPer] });
  }
  return out.filter((s) => s.end - s.start >= minMonths * MONTH);
}

/** Mahadasha changes for both partners between two instants. */
export function mdChanges(sides: Side[], from: number, to: number): { side: Side; lord: PlanetId; at: number }[] {
  const out: { side: Side; lord: PlanetId; at: number }[] = [];
  for (const s of sides) for (const md of s.rc.dashaTree ?? []) {
    const t = md.start.getTime();
    if (t > from && t < to) out.push({ side: s, lord: md.lord, at: t });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Mean joint value over a span. */
export function meanJoint(segs: Seg[], a: number, b: number): number {
  let num = 0;
  let den = 0;
  for (const s of segs) {
    const lo = Math.max(a, s.start);
    const hi = Math.min(b, s.end);
    if (hi > lo) { num += (s.h + s.w) * (hi - lo); den += hi - lo; }
  }
  return den ? num / den : 0;
}
