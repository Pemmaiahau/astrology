import { aspectedSigns } from "@/utils/astrology/aspects";
import { ashtakoota, gunaBand, taraFrom, TARA_NAMES, type AshtakootaResult } from "@/utils/astrology/ashtakoota";
import { computeAutoChart } from "@/utils/astrology/chart";
import { NAKSHATRAS, PLANET_NAMES, SIGNS, SIGN_LORDS } from "@/utils/astrology/constants";
import { activeDashaAt } from "@/utils/astrology/dasha";
import { computePanchang } from "@/utils/astrology/panchang";
import { sadeSatiPeriods } from "@/utils/astrology/sadeSati";
import { naturalRelation } from "@/utils/astrology/states";
import type { AutoInputState, ChartData, DashaPeriod, GeoPlace, NodeMode, PlanetId } from "@/utils/astrology/types";
import { vargaSign } from "@/utils/astrology/varga";
import { checkMangalDosha } from "../marriage";
import { childrenFactors, CHILDREN_CUT } from "../reading/children";
import { cap, joinAnd, lordOf, ord, owned, planet, type ReadingContext, type ReadingSubsection } from "../reading/context";
import { judge, VERDICT_WORD, type Factor, type Judgement, type VerdictLevel } from "../reading/judge";
import { marriageFactors } from "../reading/marriage";
import { relevance, type TimingSpec } from "../reading/timeline";

/**
 * The Married Life report: two charts read together.
 *
 * Third person throughout ("the husband", "the wife"), by the user's choice.
 * Marriage and family only — nothing is drawn from the gated Intimacy layer,
 * and the Yoni koota is read for temperament in daily living. Like the rest
 * of the reading, it never forecasts divorce or a partner's death: hard
 * periods are described as strain, distance or health needing care.
 *
 * Each partner's own promise reuses the Part 4 / Part 7 evidence
 * (`marriageFactors`, `childrenFactors`) and its calibrated cut-offs, read
 * only for the verdict and the short labels. Everything that compares the
 * two charts is new and lives here.
 */

export interface ChildInput {
  dateISO: string;
  time?: string;
  gender?: "male" | "female" | "";
}

export interface CoupleInput {
  husband: AutoInputState;
  wife: AutoInputState;
  marriage: { dateISO: string; time?: string; place?: GeoPlace | null } | null;
  /** First meeting or engagement. */
  metISO?: string;
  kind?: "love" | "arranged" | "";
  children: ChildInput[];
  /** Periods the couple lived apart. */
  apart: { fromISO: string; toISO?: string }[];
}

export interface CouplePart {
  key: string;
  title: string;
  subsections: ReadingSubsection[];
  detail?: ReadingSubsection[];
  verdict?: { word: string; confidence: "High" | "Medium" | "Low" };
}

export interface CoupleReport {
  parts: CouplePart[];
  koota: AshtakootaResult;
}

/** Cut-offs from 400 random pairs (≈15% strong, 35% good, 35% mixed, 15% weak); see SOURCES.md. */
export const SYNASTRY_CUT = { strong: 2.2, good: 1.0, weak: 0.1 };
export const OVERALL_CUT = { strong: 3.0, good: 1.5, weak: -0.5 };
const MARRIAGE_CUT = { strong: 3.2, good: -0.3, weak: -3.6 };

const YEAR = 365.25 * 86400000;
const fmt = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const name = (id: PlanetId) => PLANET_NAMES[id];
const LVL: Record<VerdictLevel, number> = { strong: 2, good: 1, mixed: 0, weak: -1 };

interface Side {
  rc: ReadingContext;
  who: string; // "the husband"
  whose: string; // "the husband's"
  role: "husband" | "wife";
}

const signOf = (rc: ReadingContext, id: PlanetId) => planet(rc, id)?.sign;
const houseSignOf = (rc: ReadingContext, h: number) => (rc.chart.ascendant.sign + h - 1) % 12;
const influences = (id: PlanetId, from: number, target: number) => from === target || aspectedSigns(id, from).includes(target);

// ---------------------------------------------------------------------------
// Timing specs — the same anchors as Parts 4 and 7
// ---------------------------------------------------------------------------

function marriageSpec(s: Side): TimingSpec {
  const karakas: TimingSpec["karakas"] = [{ id: "Ve", label: "the marriage karaka" }];
  if (s.role === "wife") karakas.push({ id: "Ju", label: "the husband karaka" });
  if (s.rc.jaimini) karakas.push({ id: s.rc.jaimini.karakas.DK, label: "the Darakaraka" });
  return {
    anchor: 7,
    houses: [2, 11],
    karakas,
    signs: s.rc.jaimini ? [{ sign: s.rc.jaimini.upapada, label: "the Upapada" }] : [],
    varga: { id: "D9", houses: [1, 7] },
    active: "",
    pressure: "",
  };
}

function childSpec(): TimingSpec {
  return { anchor: 5, houses: [9, 2], karakas: [{ id: "Ju", label: "the karaka of children" }], varga: { id: "D7", houses: [1, 5] }, active: "", pressure: "" };
}

// ---------------------------------------------------------------------------
// An event moment (wedding, a child's birth) and what each chart ran then
// ---------------------------------------------------------------------------

function eventChart(dateISO: string, time: string | undefined, place: GeoPlace | null | undefined, fallback: GeoPlace | null, rc: ReadingContext, nodeMode: NodeMode): ChartData | null {
  const p = place ?? fallback;
  if (!p || !dateISO) return null;
  try {
    return computeAutoChart({ name: "", dateISO, time: time || "12:00", place: p }, rc.ayanamsha, nodeMode);
  } catch {
    return null;
  }
}

function dashaLine(s: Side, when: Date, spec: TimingSpec): { line: string; pointed: boolean; lords: PlanetId[] } | null {
  if (!s.rc.dashaTree) return null;
  const a = activeDashaAt(s.rc.dashaTree, when);
  if (!a) return null;
  const parts: string[] = [];
  let best = 0;
  for (const [lvl, p] of [["Mahadasha", a.maha], ["Antardasha", a.antar], ["Pratyantar", a.pratyantar]] as [string, DashaPeriod][]) {
    const r = relevance(s.rc, spec, p.lord);
    if (lvl !== "Pratyantar") best = Math.max(best, r.score);
    else if (r.score >= 3) best = Math.max(best, 2);
    if (r.score >= 2) parts.push(`${name(p.lord)} (${lvl.toLowerCase()} lord) is ${joinAnd(r.tags.slice(0, 3))}${r.tone === "pressure" ? ", though under strain in this chart" : ""}`);
  }
  const head = `${cap(s.who)} was running ${name(a.maha.lord)}–${name(a.antar.lord)}–${name(a.pratyantar.lord)}`;
  return {
    line: parts.length ? `${head}: ${parts.join("; ")}.` : `${head}; none of the three lords is tied to this event in ${s.whose} chart.`,
    pointed: best >= 2,
    lords: [a.maha.lord, a.antar.lord],
  };
}

/** Jupiter and Saturn at the event over the target houses (from the Lagna and the Moon) and the house lord. */
function transitLine(s: Side, ev: ChartData, house: number): { line: string; double: boolean } {
  const ju = ev.planets.find((p) => p.id === "Ju");
  const sa = ev.planets.find((p) => p.id === "Sa");
  const mo = planet(s.rc, "Mo");
  const lord = planet(s.rc, lordOf(s.rc, house));
  const targets: { sign: number; label: string }[] = [{ sign: houseSignOf(s.rc, house), label: `the ${ord(house)} house` }];
  if (mo) targets.push({ sign: (mo.sign + house - 1) % 12, label: `the ${ord(house)} from the Moon` });
  if (lord) targets.push({ sign: lord.sign, label: `the ${ord(house)} lord ${name(lord.id)}` });
  const juOn = ju ? targets.filter((t) => influences("Ju", ju.sign, t.sign)) : [];
  const saOn = sa ? targets.filter((t) => influences("Sa", sa.sign, t.sign)) : [];
  const both = juOn.filter((t) => saOn.some((u) => u.sign === t.sign));
  const bits: string[] = [];
  if (juOn.length) bits.push(`Jupiter (in ${SIGNS[ju!.sign]}) touched ${joinAnd(juOn.map((t) => t.label))}`);
  if (saOn.length) bits.push(`Saturn (in ${SIGNS[sa!.sign]}) touched ${joinAnd(saOn.map((t) => t.label))}`);
  const line = bits.length
    ? `In ${s.whose} chart ${bits.join("; ")}${both.length ? ` — the Jupiter–Saturn double transit, the classical trigger` : ""}.`
    : `In ${s.whose} chart neither Jupiter nor Saturn touched the ${ord(house)} house, the ${ord(house)} from the Moon or its lord.`;
  return { line, double: both.length > 0 };
}

const VIVAHA_NAK = [3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26];

function weddingDay(ev: ChartData, h: Side, w: Side, timeGiven: boolean): ReadingSubsection {
  const su = ev.planets.find((p) => p.id === "Su")!;
  const mo = ev.planets.find((p) => p.id === "Mo")!;
  const pc = computePanchang(su.longitude, mo.longitude, ev.birthUtc!, ev.meta.timezone, ev.lat, ev.lon);
  const good: string[] = [];
  const bad: string[] = [];
  const tithiNo = (pc.tithiIndex % 15) + 1;
  if (VIVAHA_NAK.includes(pc.nakshatraIndex)) good.push(`${pc.nakshatraName} is one of the eleven nakshatras the Muhurta texts name for marriage`);
  else bad.push(`${pc.nakshatraName} is not among the classical marriage nakshatras`);
  if (pc.tithiIndex === 29) bad.push("Amavasya (new Moon) is avoided for weddings");
  else if ([4, 9, 14].includes(tithiNo)) bad.push(`${pc.tithiName} is a Rikta (empty) tithi, avoided for auspicious beginnings`);
  else good.push(`${pc.paksha} ${pc.tithiName} is an acceptable tithi`);
  if ([1, 3, 4, 5].includes(pc.varaIndex)) good.push(`${pc.varaName} is a favoured weekday`);
  else if ([2, 6].includes(pc.varaIndex)) bad.push(`${pc.varaName} is a weekday the texts avoid for weddings`);
  for (const id of ["Ju", "Ve"] as PlanetId[]) {
    const p = ev.planets.find((q) => q.id === id);
    if (p?.combust) bad.push(`${name(id)} was combust (${id === "Ju" ? "Guru" : "Shukra"} asta), a period tradition avoids for weddings`);
  }
  for (const s of [h, w]) {
    const nm = planet(s.rc, "Mo");
    if (!nm) continue;
    const t = taraFrom(nm.nakshatra, pc.nakshatraIndex);
    (t.good ? good : bad).push(`Tara Bala for ${s.who}: the day's star is ${TARA_NAMES[t.tara - 1]} from ${s.whose} birth star${t.good ? "" : " (inauspicious)"}`);
    const ch = ((mo.sign - nm.sign + 12) % 12) + 1;
    if (ch === 8) bad.push(`Chandrashtama for ${s.who}: the day's Moon was 8th from ${s.whose} natal Moon`);
  }
  return {
    heading: "The wedding day (Muhurta)",
    lead: [
      `${pc.varaName}, ${pc.paksha} ${pc.tithiName}, Moon in ${pc.nakshatraName} (${SIGNS[mo.sign]}), yoga ${pc.yogaName}, karana ${pc.karanaName}.${timeGiven ? "" : " No time was given, so noon was used; the nakshatra and tithi can change during the day."}`,
    ],
    bullets: [...good.map((g) => `✓ ${g}.`), ...bad.map((b) => `✗ ${b}.`)],
  };
}

// ---------------------------------------------------------------------------
// The two charts compared
// ---------------------------------------------------------------------------

export function synastryFactors(h: Side, w: Side): Factor[] {
  const f: Factor[] = [];
  for (const [x, y] of [[h, w], [w, h]] as [Side, Side][]) {
    const yL = y.rc.chart.ascendant.sign;
    const yM = signOf(y.rc, "Mo");
    const x7 = houseSignOf(x.rc, 7);
    const hits = (sign: number | undefined) => sign !== undefined && (sign === yL || sign === yM);
    const where = (sign: number) => (sign === yL ? `${y.whose} Lagna` : `${y.whose} Moon sign`);
    if (x7 === yL) f.push({ text: `${cap(y.whose)} Lagna (${SIGNS[yL]}) is ${x.whose} 7th sign — ${y.who} fits the spouse ${x.whose} chart describes.`, w: 1, short: `${y.role}'s Lagna = ${x.role}'s 7th` });
    else if (x7 === yM) f.push({ text: `${cap(y.whose)} Moon sign (${SIGNS[yM!]}) is ${x.whose} 7th sign — an emotional fit with what ${x.whose} chart seeks in a spouse.`, w: 0.8, short: `${y.role}'s Moon = ${x.role}'s 7th` });
    const l7 = planet(x.rc, lordOf(x.rc, 7));
    if (l7 && hits(l7.sign)) f.push({ text: `${cap(x.whose)} 7th lord ${name(l7.id)} sits in ${SIGNS[l7.sign]}, ${where(l7.sign)}.`, w: 0.5, short: `${x.role}'s 7th lord on ${y.role}` });
    const dk = x.rc.jaimini?.karakas.DK;
    const dkSign = dk ? signOf(x.rc, dk) : undefined;
    if (dk && hits(dkSign)) f.push({ text: `${cap(x.whose)} Darakaraka ${name(dk)} sits in ${SIGNS[dkSign!]}, ${where(dkSign!)} — Jaimini's spouse indicator points at ${y.who}.`, w: 0.6, short: `${x.role}'s DK on ${y.role}` });
    const up = x.rc.jaimini?.upapada;
    if (up !== undefined && hits(up)) f.push({ text: `${cap(x.whose)} Upapada (${SIGNS[up]}) falls on ${where(up)}.`, w: 0.6, short: `${x.role}'s Upapada on ${y.role}` });
    const karaka: PlanetId = x.role === "husband" ? "Ve" : "Ju";
    const ks = signOf(x.rc, karaka);
    if (hits(ks)) f.push({ text: `${cap(x.whose)} ${name(karaka)}, the karaka of the spouse, sits in ${SIGNS[ks!]}, ${where(ks!)}.`, w: 0.5, short: `${x.role}'s ${name(karaka)} on ${y.role}` });

    // Overlays: x's planets on y's Moon, Venus and Lagna.
    const yVe = signOf(y.rc, "Ve");
    const xJu = signOf(x.rc, "Ju");
    if (xJu !== undefined && yM !== undefined) {
      if (xJu === yM || xJu === yL) f.push({ text: `${cap(x.whose)} Jupiter sits on ${xJu === yM ? `${y.whose} Moon` : `${y.whose} Lagna`} (${SIGNS[xJu]}) — protection and good counsel from ${x.who}.`, w: 0.6, short: `${x.role}'s Jupiter on ${y.role}` });
      else if (aspectedSigns("Ju", xJu).includes(yM)) f.push({ text: `${cap(x.whose)} Jupiter aspects ${y.whose} Moon — goodwill and steadiness.`, w: 0.3, short: `${x.role}'s Jupiter aspects ${y.role}'s Moon` });
    }
    const xSa = signOf(x.rc, "Sa");
    if (xSa !== undefined && xSa === yM) f.push({ text: `${cap(x.whose)} Saturn sits on ${y.whose} Moon (${SIGNS[yM!]}) — ${x.who} brings duty and restraint that ${y.who} can feel as coldness; warmth has to be shown, not assumed.`, w: -0.6, short: `${x.role}'s Saturn on ${y.role}'s Moon` });
    else if (xSa !== undefined && yVe !== undefined && xSa === yVe) f.push({ text: `${cap(x.whose)} Saturn sits on ${y.whose} Venus — affection is expressed through duty more than romance.`, w: -0.3, short: `${x.role}'s Saturn on ${y.role}'s Venus` });
    const xMa = signOf(x.rc, "Ma");
    if (xMa !== undefined && (xMa === yM || xMa === yVe)) f.push({ text: `${cap(x.whose)} Mars sits on ${xMa === yM ? `${y.whose} Moon` : `${y.whose} Venus`} (${SIGNS[xMa]}) — energy and attraction, but quick tempers between them.`, w: -0.3, short: `${x.role}'s Mars on ${y.role}` });
    for (const node of ["Ra", "Ke"] as PlanetId[]) {
      const ns = signOf(x.rc, node);
      if (ns !== undefined && ns === yM) f.push({ text: `${cap(x.whose)} ${name(node)} sits on ${y.whose} Moon — ${node === "Ra" ? "fascination, with restlessness or misunderstanding" : "a karmic, sometimes distant, emotional tie"}.`, w: -0.4, short: `${x.role}'s ${name(node)} on ${y.role}'s Moon` });
    }
    const xVe = signOf(x.rc, "Ve");
    if (xVe !== undefined && xVe === yM && x.role === "husband") f.push({ text: `${cap(x.whose)} Venus sits on ${y.whose} Moon — natural affection.`, w: 0.3, short: `${x.role}'s Venus on ${y.role}'s Moon` });
  }

  // Lagnas: their mutual distance and their lords' friendship.
  const hL = h.rc.chart.ascendant.sign;
  const wL = w.rc.chart.ascendant.sign;
  const d = ((wL - hL + 12) % 12) + 1;
  const pair = [d, ((hL - wL + 12) % 12) + 1].sort((a, b) => a - b).join("/");
  const LAGNA_PAIR: Record<string, [number, string]> = {
    "1/1": [0.3, "share the same Lagna — similar instincts and approach to life"],
    "7/7": [0.4, "are opposite each other — they complement rather than mirror each other"],
    "5/9": [0.5, "are in trine — easy understanding of each other's values"],
    "3/11": [0.2, "are 3/11 apart — practical cooperation"],
    "4/10": [0.1, "are 4/10 apart — home and duty pull them in related directions"],
    "6/8": [-0.6, "are 6/8 apart (shadashtaka) — different rhythms that need conscious adjustment"],
    "2/12": [-0.3, "are 2/12 apart — differing priorities over money and space"],
  };
  const lp = LAGNA_PAIR[pair];
  if (lp) f.push({ text: `Their Lagnas (${SIGNS[hL]} and ${SIGNS[wL]}) ${lp[1]}.`, w: lp[0], short: `Lagnas ${pair}` });
  const hl = SIGN_LORDS[hL];
  const wl = SIGN_LORDS[wL];
  if (hl !== wl) {
    const r = naturalRelation(hl, wl) + naturalRelation(wl, hl);
    if (r >= 2) f.push({ text: `The Lagna lords ${name(hl)} and ${name(wl)} are natural friends.`, w: 0.3, short: "Lagna lords friends" });
    else if (r <= -2) f.push({ text: `The Lagna lords ${name(hl)} and ${name(wl)} are natural enemies — different ways of going about things.`, w: -0.3, short: "Lagna lords enemies" });
  }

  // Navamsa: each one's D9 Lagna against the other's D9 7th.
  const d9 = (rc: ReadingContext) => rc.vargas?.charts.D9.ascendant;
  const hd = d9(h.rc);
  const wd = d9(w.rc);
  if (hd !== undefined && wd !== undefined) {
    if ((hd + 6) % 12 === wd) f.push({ text: `In the Navamsa the wife's Lagna (${SIGNS[wd]}) is the husband's 7th — the marriage chart confirms the match.`, w: 0.6, short: "D9 Lagnas 1/7" });
    const hD9Moon = vargaSign("D9", planet(h.rc, "Mo")?.longitude ?? 0);
    const wD9Moon = vargaSign("D9", planet(w.rc, "Mo")?.longitude ?? 0);
    if (hD9Moon === wD9Moon) f.push({ text: `Both Moons fall in ${SIGNS[hD9Moon]} in the Navamsa — a shared emotional register.`, w: 0.3, short: "D9 Moons together" });
  }
  return f;
}

function lovePointers(rc: ReadingContext): string[] {
  const out: string[] = [];
  const l5 = planet(rc, lordOf(rc, 5));
  const l7 = planet(rc, lordOf(rc, 7));
  if (l5 && l7 && l5.id !== l7.id) {
    if (l5.sign === l7.sign) out.push(`the 5th lord ${name(l5.id)} joins the 7th lord ${name(l7.id)}`);
    else if (l5.house === 7 && l7.house === 5) out.push("the 5th and 7th lords exchange houses");
    else if (aspectedSigns(l5.id, l5.sign).includes(l7.sign) && aspectedSigns(l7.id, l7.sign).includes(l5.sign)) out.push("the 5th and 7th lords aspect each other");
    else if (l5.house === 7) out.push(`the 5th lord ${name(l5.id)} sits in the 7th`);
    else if (l7.house === 5) out.push(`the 7th lord ${name(l7.id)} sits in the 5th`);
  }
  const ve = planet(rc, "Ve");
  if (ve) {
    const withVe = rc.chart.planets.filter((p) => p.sign === ve.sign && (p.id === "Ma" || p.id === "Ra")).map((p) => name(p.id));
    if (withVe.length) out.push(`Venus is joined by ${joinAnd(withVe)}`);
  }
  if (planet(rc, "Ra")?.house === 7) out.push("Rahu is in the 7th");
  return out;
}

// ---------------------------------------------------------------------------
// Joint timeline
// ---------------------------------------------------------------------------

interface Seg { start: number; end: number; h: number; w: number; hLords: [PlanetId, PlanetId][]; wLords: [PlanetId, PlanetId][] }

function ads(tree: DashaPeriod[] | null): { md: DashaPeriod; ad: DashaPeriod }[] {
  return (tree ?? []).flatMap((md) => (md.children ?? []).map((ad) => ({ md, ad })));
}

function lordValue(s: Side, spec: TimingSpec, id: PlanetId): number {
  const r = relevance(s.rc, spec, id);
  if (r.score < 2) return 0;
  return r.tone === "pressure" ? -1 : 1;
}

function segments(h: Side, w: Side, spec: (s: Side) => TimingSpec, from: number, to: number): Seg[] {
  const ha = ads(h.rc.dashaTree);
  const wa = ads(w.rc.dashaTree);
  const cuts = [...new Set([from, to, ...[...ha, ...wa].flatMap(({ ad }) => [ad.start.getTime(), ad.end.getTime()]).filter((t) => t > from && t < to)])].sort((a, b) => a - b);
  const out: Seg[] = [];
  const hs = spec(h);
  const ws = spec(w);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    const hp = ha.find(({ ad }) => mid >= ad.start.getTime() && mid < ad.end.getTime());
    const wp = wa.find(({ ad }) => mid >= ad.start.getTime() && mid < ad.end.getTime());
    if (!hp || !wp) continue;
    out.push({
      start: cuts[i], end: cuts[i + 1],
      h: lordValue(h, hs, hp.ad.lord) + 0.5 * lordValue(h, hs, hp.md.lord),
      w: lordValue(w, ws, wp.ad.lord) + 0.5 * lordValue(w, ws, wp.md.lord),
      hLords: [[hp.md.lord, hp.ad.lord]], wLords: [[wp.md.lord, wp.ad.lord]],
    });
  }
  return out;
}

function stretchText(s: Seg, h: Side, w: Side, spec: (s: Side) => TimingSpec): string {
  const why = (side: Side, pairs: [PlanetId, PlanetId][]) => {
    const periods = joinAnd(pairs.map(([m, a]) => `${name(m)}–${name(a)}`));
    const lords = [...new Set(pairs.flatMap(([m, a]) => [a, m]))];
    const reasons = lords
      .map((id) => ({ id, r: relevance(side.rc, spec(side), id) }))
      .filter((x) => x.r.score >= 2)
      .slice(0, 2)
      .map((x) => `${name(x.id)}: ${joinAnd(x.r.tags.slice(0, 2))}${x.r.tone === "pressure" ? ", under strain" : ""}`);
    return `${side.who} runs ${periods}${reasons.length ? ` (${reasons.join("; ")})` : ""}`;
  };
  return `${fmt(new Date(s.start))} – ${fmt(new Date(s.end))}: ${why(h, s.hLords)}; ${why(w, s.wLords)}.`;
}

function merge(list: Seg[], cls: (s: Seg) => boolean): Seg[] {
  const out: Seg[] = [];
  const add = (xs: [PlanetId, PlanetId][], ys: [PlanetId, PlanetId][]) => {
    for (const y of ys) if (!xs.some((x) => x[0] === y[0] && x[1] === y[1])) xs.push(y);
  };
  for (const s of list) {
    if (!cls(s)) continue;
    const last = out[out.length - 1];
    if (last && last.end === s.start) {
      last.end = s.end;
      add(last.hLords, s.hLords);
      add(last.wLords, s.wLords);
    } else out.push({ ...s, hLords: [...s.hLords], wLords: [...s.wLords] });
  }
  return out.filter((s) => s.end - s.start >= 60 * 86400000);
}

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

export interface CoupleContexts {
  husband: ReadingContext;
  wife: ReadingContext;
}

export function overallScore(koota: AshtakootaResult, syn: Judgement, hm: Judgement, wm: Judgement, mangalImbalance: boolean): number {
  const band = gunaBand(koota.adjusted);
  const k = { excellent: 2, good: 1, average: 0, low: -1 }[band];
  return k + LVL[syn.level] + (LVL[hm.level] + LVL[wm.level]) / 2 - (mangalImbalance ? 0.5 : 0);
}

export function buildCoupleReport(ctx: CoupleContexts, input: CoupleInput, nodeMode: NodeMode): CoupleReport {
  const h: Side = { rc: ctx.husband, who: "the husband", whose: "the husband's", role: "husband" };
  const w: Side = { rc: ctx.wife, who: "the wife", whose: "the wife's", role: "wife" };
  const now = ctx.husband.now;
  const parts: CouplePart[] = [];
  const hMo = planet(h.rc, "Mo")!;
  const wMo = planet(w.rc, "Mo")!;

  // --- 1. The two charts at a glance -------------------------------------
  const glance = (s: Side): ReadingSubsection => {
    const rc = s.rc;
    const l7 = lordOf(rc, 7);
    const p7 = planet(rc, l7);
    const mo = planet(rc, "Mo")!;
    const dk = rc.jaimini?.karakas.DK;
    return {
      heading: cap(s.who),
      lead: [
        `Lagna ${SIGNS[rc.chart.ascendant.sign]}; Moon in ${SIGNS[mo.sign]}, ${NAKSHATRAS[mo.nakshatra]} pada ${mo.pada}. The 7th is ${SIGNS[houseSignOf(rc, 7)]}, its lord ${name(l7)}${p7 ? ` in the ${ord(p7.house)} (${SIGNS[p7.sign]})` : ""}.`,
      ],
      bullets: [
        `Venus in ${SIGNS[planet(rc, "Ve")!.sign]} (the ${ord(planet(rc, "Ve")!.house)}); Jupiter in ${SIGNS[planet(rc, "Ju")!.sign]} (the ${ord(planet(rc, "Ju")!.house)}).`,
        ...(dk ? [`Darakaraka (Jaimini's spouse significator): ${name(dk)}. Upapada: ${SIGNS[rc.jaimini!.upapada]}.`] : []),
        ...(rc.vargas ? [`Navamsa Lagna ${SIGNS[rc.vargas.charts.D9.ascendant]}.`] : []),
      ],
    };
  };
  parts.push({ key: "glance", title: "The two charts at a glance", subsections: [glance(h), glance(w)] });

  // --- 2. Ashtakoota --------------------------------------------------------
  const koota = ashtakoota(hMo.longitude, wMo.longitude);
  const band = gunaBand(koota.adjusted);
  const kootaLevel: VerdictLevel = { excellent: "strong", good: "good", average: "mixed", low: "weak" }[band] as VerdictLevel;
  const doshas = koota.kootas.filter((k) => k.dosha?.forms);
  const kootaBullets = koota.kootas.map(
    (k) => `${k.name} ${k.points}/${k.max} — ${k.about}. Husband ${k.groom}, wife ${k.bride}. ${k.note}${k.dosha?.forms ? (k.dosha.cancelledBy.length ? ` Dosha cancelled: ${joinAnd(k.dosha.cancelledBy)}.` : " The dosha stands.") : ""}`
  );
  parts.push({
    key: "koota",
    title: "Matching — Ashtakoota (36 gunas)",
    verdict: { word: VERDICT_WORD[kootaLevel], confidence: doshas.some((k) => !k.dosha!.cancelledBy.length) ? "Medium" : "High" },
    subsections: [
      {
        heading: "The eight kootas",
        lead: [`Total ${koota.total} of 36${koota.adjusted !== koota.total ? ` (${koota.adjusted} once the cancelled doshas are restored, as most matchers report it)` : ""}. The tradition calls 18 the minimum, 25 and above good, 32 and above excellent.`],
        bullets: kootaBullets,
      },
      {
        heading: "What the match shows",
        lead: [
          band === "excellent" ? "An excellent Moon match: temperaments, families and the rhythm of daily life sit easily together." :
          band === "good" ? "A good Moon match: the two minds understand each other, with ordinary differences." :
          band === "average" ? "An average Moon match: workable, with some areas that need conscious adjustment." :
          "A low Moon match by the points. For a couple already married this does not undo the marriage; it shows where understanding has to be built deliberately rather than assumed.",
        ],
        bullets: doshas.map((k) =>
          k.dosha!.cancelledBy.length
            ? `${k.name} dosha forms but is cancelled (${joinAnd(k.dosha!.cancelledBy)}).`
            : `${k.name} dosha stands — ${k.key === "nadi" ? "the tradition links it to health and progeny; health care before conception is the classical counsel" : k.key === "bhakoot" ? "the tradition links it to family welfare and finances; joint financial planning helps" : "differences in temperament under pressure; patience in arguments matters"}.`
        ),
      },
    ],
  });

  // --- 3. Mangal Dosha in both charts ------------------------------------
  const mh = checkMangalDosha(h.rc.chart);
  const mw = checkMangalDosha(w.rc.chart);
  const mdLine = (s: Side, m: typeof mh) =>
    !m.present ? `${cap(s.who)}: no Mangal Dosha.` :
    m.effective ? `${cap(s.who)}: Mangal Dosha forms (${[m.fromLagna && "from the Lagna", m.fromMoon && "from the Moon", m.fromVenus && "from Venus"].filter(Boolean).join(", ")}) and is not cancelled.` :
    `${cap(s.who)}: Mangal Dosha forms but is cancelled — ${m.cancellations.map((c) => c.replace(/\byour\b/g, s.whose)).join("; ")}.`;
  const mangalImbalance = mh.effective !== mw.effective;
  parts.push({
    key: "mangal",
    title: "Mangal Dosha in both charts",
    subsections: [{
      heading: "Mangal Dosha",
      lead: [mdLine(h, mh), mdLine(w, mw)],
      bullets: [
        mh.effective && mw.effective ? "Both charts carry it, so it balances (dosha samya) — the matching tradition's own remedy." :
        mangalImbalance ? `Only ${mh.effective ? "the husband's" : "the wife's"} chart carries an uncancelled dosha. Expect more heat and impatience from ${mh.effective ? "him" : "her"}, especially in the early years; it eases with age (traditionally after 28).` :
        "Neither chart carries an uncancelled Mangal Dosha.",
      ],
    }],
  });

  // --- 4. Each partner's own promise -------------------------------------
  const hm = judge(marriageFactors(h.rc), MARRIAGE_CUT);
  const wm = judge(marriageFactors(w.rc), MARRIAGE_CUT);
  const hc = judge(childrenFactors(h.rc), CHILDREN_CUT);
  const wc = judge(childrenFactors(w.rc), CHILDREN_CUT);
  const promise = (s: Side, j: Judgement, topic: string): string =>
    `${cap(s.whose)} chart: ${VERDICT_WORD[j.level].toLowerCase()} for ${topic}. Main supports: ${j.support.slice(0, 3).map((f) => f.short).join(", ") || "none"}. Main concerns: ${j.oppose.slice(0, 3).map((f) => f.short).join(", ") || "none"}.`;
  parts.push({
    key: "promise",
    title: "Each partner's own marriage and children promise",
    subsections: [
      { heading: "Marriage (Part 4 of each reading)", lead: [], bullets: [promise(h, hm, "marriage"), promise(w, wm, "marriage")] },
      { heading: "Children (Part 7 of each reading)", lead: [], bullets: [promise(h, hc, "children"), promise(w, wc, "children")] },
    ],
  });

  // --- 5. How the charts connect -----------------------------------------
  const syn = judge(synastryFactors(h, w), SYNASTRY_CUT);
  const synText = {
    strong: "The two charts are strongly linked: each describes the other as its spouse, and the overlays are mostly protective.",
    good: "The charts connect well: there are clear spouse links between them and more support than friction.",
    mixed: "The charts connect in some places and rub in others; understanding is built over time.",
    weak: "Few direct links between the charts and some friction in the overlays; the marriage rests more on commitment and shared purpose than on natural fit.",
  }[syn.level];
  parts.push({
    key: "connect",
    title: "How the two charts connect",
    verdict: { word: VERDICT_WORD[syn.level], confidence: syn.confidence },
    subsections: [
      { heading: "Supporting", lead: [], bullets: syn.support.map((f) => f.text) },
      { heading: "Opposing", lead: [], bullets: syn.oppose.length ? syn.oppose.map((f) => f.text) : ["Nothing significant opposes the link."] },
      { heading: `Verdict: ${VERDICT_WORD[syn.level]}`, lead: [synText], bullets: [`Confidence: ${syn.confidence}.`] },
    ],
  });

  // --- 6. The wedding -------------------------------------------------------
  const timingDoubts: string[] = [];
  if (input.marriage?.dateISO) {
    const ev = eventChart(input.marriage.dateISO, input.marriage.time, input.marriage.place, input.wife.place, h.rc, nodeMode);
    if (ev?.birthUtc) {
      const subs: ReadingSubsection[] = [];
      const bullets: string[] = [];
      for (const s of [h, w]) {
        const age = (ev.birthUtc.getTime() - s.rc.chart.birthUtc!.getTime()) / YEAR;
        const dl = dashaLine(s, ev.birthUtc, marriageSpec(s));
        const tl = transitLine(s, ev, 7);
        if (dl) {
          bullets.push(`${dl.line} (Age ${Math.floor(age)}.)`, tl.line);
          if (!dl.pointed && !tl.double) timingDoubts.push(s.who);
        }
      }
      subs.push({
        heading: "Was the marriage timed in both charts?",
        lead: [
          timingDoubts.length === 0
            ? "Both charts show the wedding through the running dasha or the Jupiter–Saturn transit — the event confirms the birth data."
            : timingDoubts.length === 2
              ? "Neither chart shows the wedding clearly. When a known event is not shown, the birth times are the first thing to check (the Rectify Time tab can test them)."
              : `The wedding shows clearly in ${timingDoubts[0] === h.who ? "the wife's" : "the husband's"} chart but not in ${timingDoubts[0]}'s. When a known event is not shown, the birth time is the first thing to check (the Rectify Time tab can test it).`,
        ],
        bullets,
      });
      subs.push(weddingDay(ev, h, w, Boolean(input.marriage.time)));
      if (input.metISO) {
        const met = new Date(`${input.metISO}T12:00:00Z`);
        const mb: string[] = [];
        for (const s of [h, w]) {
          const dl = dashaLine(s, met, marriageSpec(s));
          if (dl) mb.push(dl.line);
        }
        subs.push({ heading: "When they met or got engaged", lead: [`${fmt(met)}.`], bullets: mb });
      }
      if (input.kind) {
        const hp = lovePointers(h.rc);
        const wp = lovePointers(w.rc);
        const any = hp.length + wp.length > 0;
        subs.push({
          heading: input.kind === "love" ? "A love marriage" : "An arranged marriage",
          lead: [any ? "The classical love-marriage signatures (the 5th of romance linked to the 7th of marriage, Venus with Mars or Rahu):" : "Neither chart carries the classical love-marriage signatures (the 5th linked to the 7th, Venus with Mars or Rahu)."],
          bullets: [
            ...(hp.length ? [`The husband's chart: ${joinAnd(hp)}.`] : []),
            ...(wp.length ? [`The wife's chart: ${joinAnd(wp)}.`] : []),
            input.kind === "love"
              ? any ? "This agrees with a love marriage." : "A love marriage without these signatures usually grows out of friendship or shared work (the 11th and 10th) rather than romance."
              : any ? "An arranged marriage with these signatures often becomes a love match after the wedding." : "This agrees with an arranged marriage.",
          ],
        });
      }
      parts.push({ key: "wedding", title: "The wedding", subsections: subs });
    }
  }

  // --- 7. Children ------------------------------------------------------------
  {
    const subs: ReadingSubsection[] = [];
    const cl: string[] = [];
    input.children.forEach((c, i) => {
      if (!c.dateISO) return;
      const ev = eventChart(c.dateISO, c.time, null, input.wife.place, w.rc, nodeMode);
      if (!ev?.birthUtc) return;
      const label = `Child ${i + 1}${c.gender ? ` (${c.gender === "male" ? "son" : "daughter"})` : ""}, born ${ev.birthUtc.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`;
      const lines: string[] = [];
      let shown = 0;
      for (const s of [h, w]) {
        const dl = dashaLine(s, ev.birthUtc, childSpec());
        const tl = transitLine(s, ev, 5);
        if (dl) {
          lines.push(dl.line, tl.line);
          if (dl.pointed || tl.double) shown++;
        }
      }
      cl.push(`${label}: ${shown === 2 ? "shown in both parents' charts" : shown === 1 ? "shown in one parent's chart" : "not clearly shown in either chart"}.`);
      subs.push({ heading: label, lead: [], bullets: lines });
    });
    const intro: ReadingSubsection = {
      heading: "Promise of children",
      lead: [
        `The husband's chart: ${VERDICT_WORD[hc.level].toLowerCase()}; the wife's: ${VERDICT_WORD[wc.level].toLowerCase()}. Classically the wife's 5th and Jupiter carry more weight for conception, the husband's for the line continuing.`,
        ...(koota.kootas.find((k) => k.key === "nadi")?.dosha?.forms && !koota.kootas.find((k) => k.key === "nadi")!.dosha!.cancelledBy.length ? ["Nadi dosha stands between the charts; tradition advises extra health care around conception."] : []),
      ],
      bullets: cl,
    };
    // Windows ahead when both charts point to children.
    const wAge = (now.getTime() - w.rc.chart.birthUtc!.getTime()) / YEAR;
    const ahead: string[] = [];
    if (wAge < 42) {
      const segs = segments(h, w, () => childSpec(), now.getTime(), Math.min(now.getTime() + 8 * YEAR, w.rc.chart.birthUtc!.getTime() + 44 * YEAR));
      for (const s of merge(segs, (x) => x.h > 0 && x.w > 0).slice(0, 4)) ahead.push(stretchText(s, h, w, () => childSpec()));
    }
    if (ahead.length) subs.push({ heading: "Periods ahead when both charts point to children", lead: [], bullets: ahead });
    parts.push({ key: "children", title: "Children", subsections: [intro, ...subs] });
  }

  // --- 8. Living apart ----------------------------------------------------
  if (input.apart.length) {
    const bullets: string[] = [];
    for (const a of input.apart) {
      if (!a.fromISO) continue;
      const t = new Date(`${a.fromISO}T12:00:00Z`);
      bullets.push(`From ${fmt(t)}${a.toISO ? ` to ${fmt(new Date(`${a.toISO}T12:00:00Z`))}` : ""}:`);
      for (const s of [h, w]) {
        const act = s.rc.dashaTree ? activeDashaAt(s.rc.dashaTree, t) : null;
        if (!act) continue;
        const ties = (id: PlanetId) => {
          const p = planet(s.rc, id);
          const hs = owned(s.rc, id).filter((x) => [12, 6, 8].includes(x));
          const out: string[] = [];
          if (hs.length) out.push(`rules the ${joinAnd(hs.map(ord))}`);
          if (p && [12, 6, 8].includes(p.house)) out.push(`sits in the ${ord(p.house)}`);
          return out;
        };
        const tie = [act.maha.lord, act.antar.lord].map((id) => ({ id, t: ties(id) })).filter((x) => x.t.length);
        bullets.push(`${cap(s.who)} ran ${name(act.maha.lord)}–${name(act.antar.lord)}${tie.length ? `: ${tie.map((x) => `${name(x.id)} ${joinAnd(x.t)}`).join("; ")} — the 12th (distance), 6th (separation) and 8th (upheaval) are the houses that show time apart` : "; neither lord is tied to the 6th, 8th or 12th"}.`);
      }
    }
    parts.push({ key: "apart", title: "Periods lived apart", subsections: [{ heading: "What the charts ran then", lead: [], bullets }] });
  }

  // --- 9. The years ahead together ----------------------------------------
  {
    const from = now.getTime();
    const to = from + 15 * YEAR;
    const segs = segments(h, w, marriageSpec, from, to);
    const good = merge(segs, (s) => s.h > 0 && s.w > 0 && s.h + s.w >= 1.5).slice(0, 5);
    const hard = merge(segs, (s) => (s.h < 0 && s.w < 0) || s.h + s.w <= -1.5).slice(0, 5);
    const ss = (s: Side) => sadeSatiPeriods(s.rc.chart, s.rc.ayanamsha, now, now, new Date(to)).filter((p) => p.end.getTime() > from);
    const hs = ss(h);
    const ws = ss(w);
    const sadeLines: string[] = [];
    for (const [s, list] of [[h, hs], [w, ws]] as [Side, typeof hs][]) {
      for (const p of list) sadeLines.push(`${cap(s.whose)} Sade Sati: ${fmt(p.start)} – ${fmt(p.end)}.`);
    }
    for (const a of hs) for (const b of ws) {
      const s0 = Math.max(a.start.getTime(), b.start.getTime());
      const e0 = Math.min(a.end.getTime(), b.end.getTime());
      if (e0 > s0) sadeLines.push(`Both are under Sade Sati ${fmt(new Date(s0))} – ${fmt(new Date(e0))}: the household carries a heavier load (work, elders, health); sharing it keeps it from becoming friction.`);
    }
    parts.push({
      key: "ahead",
      title: "The years ahead together",
      subsections: [
        { heading: "Supportive stretches (both charts favour the marriage)", lead: [], bullets: good.length ? good.map((s) => stretchText(s, h, w, marriageSpec)) : ["No stretch in the next fifteen years has both charts actively favouring the marriage at once; the support comes from one partner at a time."] },
        { heading: "Demanding stretches (patience and attention needed)", lead: hard.length ? ["These are periods of strain — workload, distance, family duties or a partner's health needing care — not predictions of a break."] : [], bullets: hard.length ? hard.map((s) => stretchText(s, h, w, marriageSpec)) : ["No stretch in the next fifteen years puts both charts under marriage pressure at once."] },
        ...(sadeLines.length ? [{ heading: "Saturn's Sade Sati", lead: [], bullets: sadeLines }] : []),
      ],
    });
  }

  // --- 10. Overall -----------------------------------------------------------
  const score = overallScore(koota, syn, hm, wm, mangalImbalance);
  const level: VerdictLevel = score >= OVERALL_CUT.strong ? "strong" : score >= OVERALL_CUT.good ? "good" : score > OVERALL_CUT.weak ? "mixed" : "weak";
  const dirs = [LVL[kootaLevel], LVL[syn.level], (LVL[hm.level] + LVL[wm.level]) / 2].map((x) => Math.sign(x));
  let confidence: "High" | "Medium" | "Low" = dirs.every((d) => d >= 0) || dirs.every((d) => d <= 0) ? "High" : "Medium";
  if (timingDoubts.length) confidence = confidence === "High" ? "Medium" : "Low";
  const overallText = {
    strong: "A strong marriage by both charts: a good match, clear spouse links between the charts, and each partner's own chart supports married life.",
    good: "A good marriage: the charts fit each other and support married life, with ordinary differences to work through.",
    mixed: "A marriage with real strengths and real friction points. It does best with deliberate attention to the areas named above and patience in the demanding stretches.",
    weak: "A marriage that asks for effort from both: the charts fit less naturally, so commitment, communication and shared goals carry it. The supportive stretches above are the times to build on.",
  }[level];
  parts.push({
    key: "overall",
    title: "Overall verdict",
    verdict: { word: VERDICT_WORD[level], confidence },
    subsections: [{
      heading: `Verdict: ${VERDICT_WORD[level]}`,
      lead: [overallText],
      bullets: [
        `Moon match (Ashtakoota): ${koota.adjusted}/36, ${band}.`,
        `Links between the charts: ${VERDICT_WORD[syn.level].toLowerCase()}.`,
        `Marriage promise: the husband's ${VERDICT_WORD[hm.level].toLowerCase()}, the wife's ${VERDICT_WORD[wm.level].toLowerCase()}.`,
        `Mangal Dosha: ${mangalImbalance ? "in one chart only" : mh.effective ? "in both, balanced" : "not a factor"}.`,
        `Confidence: ${confidence}.${timingDoubts.length ? ` Lowered because the wedding is not clearly shown in ${joinAnd(timingDoubts.map((x) => `${x}'s chart`))}.` : ""}`,
      ],
    }],
  });

  return { parts, koota };
}
