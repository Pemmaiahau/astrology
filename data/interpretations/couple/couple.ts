import { aspectedSigns } from "@/utils/astrology/aspects";
import {
  ashtakoota, gunaBand, NADI_NAMES, nadiOf, NAK_GANA, NAK_YONI, GANA_NAMES, taraFrom, TARA_NAMES, VARNA_NAMES, varnaOf,
  VASHYA_NAMES, VASHYA_TABLE, vashyaOf, YONI_NAMES, YONI_TABLE, type AshtakootaResult,
} from "@/utils/astrology/ashtakoota";
import type { CharaPeriod } from "@/utils/astrology/charaDasha";
import { NAKSHATRAS, SIGN_LORDS, SIGNS } from "@/utils/astrology/constants";
import { activeDashaAt } from "@/utils/astrology/dasha";
import { dashakoota, type Porutham } from "@/utils/astrology/dashakoota";
import { computePanchang } from "@/utils/astrology/panchang";
import { sadeSatiPeriods } from "@/utils/astrology/sadeSati";
import { occupancyIntervals } from "@/utils/astrology/scan";
import { currentTransits } from "@/utils/astrology/transits";
import type { AutoInputState, GeoPlace, NodeMode, PlanetId } from "@/utils/astrology/types";
import { checkMangalDosha, type MangalDosha } from "../marriage";
import { cap, joinAnd, lordOf, ord, owned, planet, ratio, type ReadingContext } from "../reading/context";
import { houseState, judge, planetState, roleOf, type Judgement, type VerdictLevel } from "../reading/judge";
import { marriageFactors } from "../reading/marriage";
import { relevance } from "../reading/timeline";
import { HOUSE_GOVERNS } from "../significations";
import {
  childSpec, doshasOf, eventChart, exchangeWith, houseFrom, houseSignOf, jointSegments, linkFactors, makeSide, marriageSpec,
  mdChanges, meanJoint, mergeSegs, month, name, neechabhanga, range, ref, roleNotes, signOf, strainValue, strongestWeakest, systemsAt,
  the, transitHits, YEAR, type LinkFactor, type Seg, type Side,
} from "./facts";

/**
 * The Married Life reading: two charts read together, in the format of the
 * consultant's sample the user supplied (married_life_output_sample.txt):
 * Profiles → Couple summary → Compatibility snapshot → Ruled out → Strengths
 * and friction points → Watch-points → Guidance → Full reasoning (condensed).
 *
 * "He" and "she" for the husband and wife, "you" for the couple, as in the
 * sample. References such as H§12 point to section 12 of that partner's own
 * exported report. Marriage and family only; it never forecasts divorce or a
 * death — hard periods are strain, distance or health needing care.
 */

export type Concern = "money" | "arguments" | "health" | "children" | "distance" | "inlaws" | "career" | "home";
export const CONCERN_LABELS: Record<Concern, string> = {
  money: "Money or debt",
  arguments: "Frequent arguments",
  health: "Health",
  children: "Children",
  distance: "Living apart",
  inlaws: "In-laws",
  career: "Career",
  home: "Buying a home",
};

export interface ChildInput {
  dateISO: string;
  time?: string;
  gender?: "male" | "female" | "";
}

export interface CoupleInput {
  husband: AutoInputState;
  wife: AutoInputState;
  marriage: { dateISO: string; time?: string; place?: GeoPlace | null } | null;
  metISO?: string;
  kind?: "love" | "arranged" | "";
  children: ChildInput[];
  apart: { fromISO: string; toISO?: string }[];
  /** What the couple say is going on now; steers the summary and guidance. */
  concerns?: Concern[];
}

export type Item = string | { text: string; sub: string[] };
export type Block =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "ul"; items: Item[] }
  | { kind: "ol"; items: Item[] }
  | { kind: "table"; head: string[]; rows: string[][] };

export interface CoupleSection {
  key: string;
  title: string;
  blocks: Block[];
  /** Shown behind a "Full reasoning" toggle. */
  reasoning?: boolean;
}

export interface CoupleReport {
  title: string;
  note: string;
  sections: CoupleSection[];
  koota: AshtakootaResult;
  poruthams: Porutham[];
  level: VerdictLevel;
  confidence: "High" | "Medium" | "Low";
}

export interface CoupleContexts {
  husband: ReadingContext;
  wife: ReadingContext;
}

/** Cut-offs from 400 random pairs (≈15% strong, 35% good, 35% mixed, 15% weak); see SOURCES.md. */
export const SYNASTRY_CUT = { strong: 3.2, good: 1.9, weak: 0.8 };
export const OVERALL_CUT = { strong: 3.0, good: 1.5, weak: -1.0 };
const MARRIAGE_CUT = { strong: 3.2, good: -0.3, weak: -3.6 };
const LVL: Record<VerdictLevel, number> = { strong: 2, good: 1, mixed: 0, weak: -1 };

export function overallScore(koota: AshtakootaResult, syn: Judgement, hm: Judgement, wm: Judgement, mangalImbalance: boolean): number {
  const k = { excellent: 2, good: 1, average: 0, low: -1 }[gunaBand(koota.adjusted)];
  return k + LVL[syn.level] + (LVL[hm.level] + LVL[wm.level]) / 2 - (mangalImbalance ? 0.5 : 0);
}

const MALEFIC: PlanetId[] = ["Sa", "Ma", "Ra", "Ke", "Su"];
const DUSTHANA = [6, 8, 12];
const HOUSE_OF: Record<number, string> = {
  1: "health and self", 2: "savings and family", 3: "effort and initiative", 4: "home and property", 5: "children and speculation",
  6: "debts and disputes", 7: "partnership", 8: "sudden change and joint money", 9: "fortune and elders", 10: "career and status",
  11: "income and gains", 12: "expenses and distance",
};
const GOV = (h: number) => HOUSE_OF[h];

// ---------------------------------------------------------------------------
// Current theme: which houses both charts are working on now
// ---------------------------------------------------------------------------

interface Theme { key: string; houses: number[]; label: string; stress: string; driver: string; concern?: Concern }
const THEMES: Theme[] = [
  { key: "debt", driver: "Money", houses: [6], label: "debts, disputes and workload", stress: "money stress", concern: "money" },
  { key: "money", driver: "Money", houses: [2, 11], label: "money and savings", stress: "money pressure", concern: "money" },
  { key: "partnership", driver: "Relationship", houses: [7], label: "the partnership itself", stress: "relationship strain", concern: "arguments" },
  { key: "home", driver: "Home", houses: [4], label: "home and property", stress: "pressure at home", concern: "home" },
  { key: "children", driver: "Children", houses: [5], label: "children and risk-taking", stress: "worry over children or investments", concern: "children" },
  { key: "upheaval", driver: "Upheaval", houses: [8], label: "sudden changes and joint finances", stress: "upheaval", concern: "money" },
  { key: "distance", driver: "Distance", houses: [12], label: "expenses, distance and rest", stress: "expenses and distance", concern: "distance" },
  { key: "career", driver: "Career", houses: [10], label: "career and status", stress: "career pressure", concern: "career" },
  { key: "fortune", driver: "Direction", houses: [9], label: "fortune, faith and elders", stress: "questions of direction" },
  { key: "self", driver: "Health", houses: [1], label: "health and personal direction", stress: "personal strain", concern: "health" },
  { key: "effort", driver: "Effort", houses: [3], label: "effort, travel and initiative", stress: "effort without reward" },
];

interface Activation { score: Map<number, number>; why: Map<number, string[]>; charaHouse: number | null; charaSign: number | null }

function activation(s: Side, t: number): Activation {
  const score = new Map<number, number>();
  const why = new Map<number, string[]>();
  const add = (h: number, v: number, w: string) => {
    score.set(h, (score.get(h) ?? 0) + v);
    why.set(h, [...(why.get(h) ?? []), w]);
  };
  let charaHouse: number | null = null;
  let charaSign: number | null = null;
  const cm = s.rc.confirm?.chara.find((c: CharaPeriod) => t >= c.start.getTime() && t < c.end.getTime());
  if (cm) {
    charaSign = cm.sign;
    charaHouse = houseFrom(s.rc, cm.sign);
    add(charaHouse, 2, `${s.his} ${ord(charaHouse)}-house Chara dasha (${ref(s, 18)} ${SIGNS[cm.sign]})`);
  }
  const a = s.rc.dashaTree ? activeDashaAt(s.rc.dashaTree, new Date(t)) : null;
  if (a) {
    for (const [lvl, id, v] of [["Mahadasha", a.maha.lord, 1], ["Antardasha", a.antar.lord, 1.5], ["Pratyantar", a.pratyantar.lord, 0.5]] as [string, PlanetId, number][]) {
      for (const h of owned(s.rc, id)) add(h, v, `${s.his} ${name(id)} ${lvl.toLowerCase()} (${name(id)} rules ${s.his} ${ord(h)})`);
      const p = planet(s.rc, id);
      if (p) add(p.house, v, `${s.his} ${name(id)} ${lvl.toLowerCase()} (${name(id)} sits in ${s.his} ${ord(p.house)})`);
    }
  }
  return { score, why, charaHouse, charaSign };
}

// ---------------------------------------------------------------------------
// Remedies
// ---------------------------------------------------------------------------

const GEM: Record<PlanetId, string> = { Su: "ruby", Mo: "pearl", Ma: "red coral", Me: "emerald", Ju: "yellow sapphire", Ve: "diamond or white sapphire", Sa: "blue sapphire", Ra: "hessonite", Ke: "cat's eye" };
const WORSHIP: Record<PlanetId, string> = {
  Su: "Sunday Surya worship (Aditya Hridayam)", Mo: "Monday Chandra or Durga worship", Ma: "Tuesday Hanuman or Subrahmanya worship",
  Me: "Wednesday Vishnu worship", Ju: "Thursday Guru (Dakshinamurthy) worship", Ve: "Friday Lakshmi worship",
  Sa: "Saturday Shani or Hanuman worship", Ra: "Durga worship", Ke: "Ganesha worship",
};
const LIFESTYLE: Record<PlanetId, string> = {
  Su: "Regular mornings and time outdoors steady the Sun.",
  Mo: "A steady sleep routine and journaling help the worry settle.",
  Ma: "Regular exercise gives Mars an outlet other than arguments.",
  Me: "Writing things down and plain conversation help Mercury.",
  Ju: "Learning, teaching and counsel from elders strengthen Jupiter.",
  Ve: "Shared leisure, music and small comforts strengthen Venus.",
  Sa: "Routine, patience and service steady Saturn.",
  Ra: "Fewer screens and clear, written plans calm Rahu.",
  Ke: "Quiet time and simplifying commitments settle Ketu.",
};

function gemPermitted(rc: ReadingContext, id: PlanetId): { ok: boolean; why: string } {
  const hs = owned(rc, id);
  const role = roleOf(rc, id);
  if (id === "Ra" || id === "Ke") return { ok: false, why: "a node" };
  if (hs.includes(1)) return { ok: true, why: `the Lagna lord${role === "benefic" || role === "yogakaraka" ? " and a functional benefic" : ""}` };
  if (role === "yogakaraka") return { ok: true, why: "the yogakaraka" };
  const dus = hs.filter((h) => DUSTHANA.includes(h));
  if (role === "benefic" && !dus.length) return { ok: true, why: "a functional benefic" };
  if (dus.length) return { ok: false, why: `it also rules the ${joinAnd(dus.map(ord))} house` };
  return { ok: false, why: `a functional ${role}` };
}

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

export function buildCoupleReport(ctx: CoupleContexts, input: CoupleInput, nodeMode: NodeMode): CoupleReport {
  const h = makeSide(ctx.husband, "husband", input.husband.name?.trim() ?? "");
  const w = makeSide(ctx.wife, "wife", input.wife.name?.trim() ?? "");
  const sides = [h, w];
  const now = ctx.husband.now;
  const T = now.getTime();
  const concerns = input.concerns ?? [];
  const hMo = planet(h.rc, "Mo")!;
  const wMo = planet(w.rc, "Mo")!;

  // --- Shared computations ---------------------------------------------------
  const links = linkFactors(h, w);
  const syn = judge(links, SYNASTRY_CUT);
  const koota = ashtakoota(hMo.longitude, wMo.longitude);
  const poruthams = dashakoota(hMo.longitude, wMo.longitude);
  const mh = checkMangalDosha(h.rc.chart);
  const mw = checkMangalDosha(w.rc.chart);
  const mangalImbalance = mh.effective !== mw.effective;
  const hm = judge(marriageFactors(h.rc), MARRIAGE_CUT);
  const wm = judge(marriageFactors(w.rc), MARRIAGE_CUT);
  const score = overallScore(koota, syn, hm, wm, mangalImbalance);
  const level: VerdictLevel = score >= OVERALL_CUT.strong ? "strong" : score >= OVERALL_CUT.good ? "good" : score > OVERALL_CUT.weak ? "mixed" : "weak";

  // Windows come from the strain on the household (dusthana and dosha periods
  // against marriage-favouring ones) in both charts at once.
  const segPD = jointSegments(h, w, marriageSpec, T, T + 6 * YEAR, 3, strainValue);
  const segAD = jointSegments(h, w, marriageSpec, T - 3 * YEAR, T + 10 * YEAR, 2, strainValue);
  const nowVal = meanJoint(segPD, T, T + 0.25 * YEAR);
  const minJoint = Math.min(0, ...segPD.map((x) => x.h + x.w));
  const hardCut = Math.min(-1.5, minJoint + 1.6);
  // Ranked by depth more than length (depth × √months), within four years.
  const sev = (x: Seg) => (x.h + x.w) * Math.sqrt((x.end - x.start) / (YEAR / 12));
  const hard = mergeSegs(segPD, (x) => x.h < 0 && x.w < 0 && x.h + x.w <= hardCut, 1.5)
    .filter((x) => x.start < T + 4 * YEAR)
    .sort((a, b) => sev(a) - sev(b))
    .slice(0, 2)
    .sort((a, b) => a.start - b.start);
  const near = meanJoint(segPD, T, T + 2 * YEAR);
  const soft = nowVal < 0
    ? mergeSegs(segPD, (x) => x.h + x.w >= near + 1, 1).find((x) => x.start > T + 0.08 * YEAR && x.start < T + 3 * YEAR) ?? null
    : null;
  const best = mergeSegs(segAD.filter((x) => x.end > T), (x) => x.h >= 0 && x.w >= 0 && x.h + x.w >= 1, 4)
    .filter((x) => x.start < T + 8 * YEAR)
    .sort((a, b) => (b.h + b.w) * (b.end - b.start) - (a.h + a.w) * (a.end - a.start))[0] ?? null;
  const changes = mdChanges(sides, T, T + 10 * YEAR);
  const turning =
    changes.find((c) => meanJoint(segAD, c.at, c.at + 2 * YEAR) > meanJoint(segAD, Math.max(T, c.at - 2 * YEAR), c.at) + 0.5) ?? changes[0] ?? null;
  const pressured = nowVal <= -1.5 || hard.some((x) => x.start <= T + 0.25 * YEAR);

  // Current joint theme.
  const act = sides.map((s) => activation(s, T));
  const themeScore = (th: Theme) => {
    const a = act.map((x) => th.houses.reduce((t, hh) => t + (x.score.get(hh) ?? 0), 0));
    return Math.min(a[0], a[1]) + 0.25 * (a[0] + a[1]) + (th.concern && concerns.includes(th.concern) ? 0.75 : 0);
  };
  const theme = [...THEMES].sort((a, b) => themeScore(b) - themeScore(a))[0];
  const stressed = pressured || (theme.houses.some((x) => DUSTHANA.includes(x)) && nowVal < 0);

  // Wedding check (used by the summary's confidence and the full reasoning).
  const wedding = input.marriage?.dateISO ? eventChart(input.marriage.dateISO, input.marriage.time, input.marriage.place, input.wife.place, h.rc, nodeMode) : null;
  const weddingChecks = wedding?.birthUtc
    ? sides.map((s) => {
        const signs = [
          ...(s.rc.jaimini ? [{ sign: s.rc.jaimini.upapada, label: `${s.his} UL sign` }, { sign: s.rc.jaimini.padas[6], label: `${s.his} A7` }] : []),
          { sign: houseSignOf(s.rc, 7), label: `${s.his} 7th house` },
        ];
        return { s, sys: systemsAt(s, wedding.birthUtc!, marriageSpec(s), signs) };
      })
    : [];
  const weddingTargets = (s: Side) => [
    { sign: houseSignOf(s.rc, 7), label: `${s.his} 7th` },
    ...(s.rc.jaimini ? [{ sign: s.rc.jaimini.upapada, label: `${s.his} UL` }, { sign: s.rc.jaimini.arudhaLagna, label: `${s.his} A1` }] : []),
  ];
  const weddingTransit = wedding?.birthUtc ? transitHits(wedding, [...weddingTargets(h), ...weddingTargets(w)]) : null;
  const weddingDoubt = weddingChecks.filter((x) => x.sys && !x.sys.vimPointed && !x.sys.yoginiPointed && !x.sys.charaPointed).map((x) => x.s);

  const dirs = [LVL[{ excellent: "strong", good: "good", average: "mixed", low: "weak" }[gunaBand(koota.adjusted)] as VerdictLevel], LVL[syn.level], (LVL[hm.level] + LVL[wm.level]) / 2].map(Math.sign);
  let confidence: "High" | "Medium" | "Low" = dirs.every((d) => d >= 0) || dirs.every((d) => d <= 0) ? "High" : "Medium";
  if (!wedding) confidence = confidence === "High" ? "Medium" : confidence;
  if (koota.kootas.some((k) => (k.key === "nadi" || k.key === "bhakoot") && k.dosha?.forms && !k.dosha.cancelledBy.length)) confidence = confidence === "High" ? "Medium" : confidence;
  if (weddingDoubt.length) confidence = confidence === "High" ? "Medium" : "Low";

  const sections: CoupleSection[] = [];

  // === 1. Profiles =============================================================
  {
    const blocks: Block[] = [];
    for (const s of sides) {
      const rc = s.rc;
      const lagna = rc.chart.ascendant.sign;
      const L = lordOf(rc, 1);
      const lp = planet(rc, L)!;
      const inLagna = rc.chart.planets.filter((p) => p.house === 1).map((p) => p.id);
      const withL = rc.chart.planets.filter((p) => p.id !== L && p.sign === lp.sign).map((p) => the(p.id));
      const dign = (id: PlanetId) => {
        const d = planet(rc, id)!.dignity;
        return d === "exalted" ? " (exalted)" : d === "own" || d === "moolatrikona" ? " in its own sign" : d === "debilitated" ? " (debilitated)" : "";
      };
      const mo = planet(rc, "Mo")!;
      const moWith = rc.chart.planets.filter((p) => p.id !== "Mo" && p.sign === mo.sign).map((p) => the(p.id));
      const ak = rc.jaimini?.karakas.AK;
      const b1 = `${SIGNS[lagna]} Lagna${inLagna.length ? ` with ${joinAnd(inLagna.map(the))} in it` : ""}. Its lord, ${the(L)}, ${lp.house === 1 ? "sits in the Lagna itself" : `sits in the ${ord(lp.house)} in ${SIGNS[lp.sign]}`}${withL.length ? ` with ${joinAnd(withL)}` : ""}${dign(L)} (${ref(s, 4, 5)}). The Moon is in ${SIGNS[mo.sign]}, ${NAKSHATRAS[mo.nakshatra]} pada ${mo.pada}${moWith.length && L !== "Mo" ? `, together with ${joinAnd(moWith)}` : ""}.${ak ? ` Atmakaraka is ${the(ak)}${dign(ak)} (${ref(s, 15)}).` : ""}`;

      const s7 = houseSignOf(rc, 7);
      const occ7 = rc.chart.planets.filter((p) => p.sign === s7).map((p) => p.id);
      const L7 = lordOf(rc, 7);
      const p7 = planet(rc, L7)!;
      const ex = exchangeWith(rc, L7);
      const exRole = ex ? roleNotes(s, ex) : [];
      const deb = p7.dignity === "debilitated";
      const ve = planet(rc, "Ve")!;
      const b2 = `${occ7.length ? `${joinAnd(occ7.map(the))} ${occ7.length > 1 ? "sit" : "sits"} in ${s.his} 7th house in ${SIGNS[s7]}.` : `${cap(s.his)} 7th house (${SIGNS[s7]}) is empty.`} ${cap(s.his)} 7th lord, ${the(L7)}, ${p7.house === 7 ? "sits in its own house" : `is in the ${ord(p7.house)}`}${ex ? ` and exchanges signs with ${the(ex)}${exRole.includes("the yogakaraka") ? ", the yogakaraka" : ""}` : ""}${deb ? (neechabhanga(rc, L7) ? `. It is debilitated, but the debilitation is cancelled (Neechabhanga, ${ref(s, 5, 10)})` : `. It is debilitated (${ref(s, 5)})`) : ` (${ref(s, 5, 10)})`}.${!occ7.includes("Ve") ? ` Venus is in the ${ord(ve.house)} in ${SIGNS[ve.sign]}.` : ""}`;

      const sw = strongestWeakest(rc);
      const b3 = sw ? `Strongest planet is ${the(sw.strong)} (${ratio(rc, sw.strong)!.toFixed(2)}×); weakest is ${the(sw.weak)} (${ratio(rc, sw.weak)!.toFixed(2)}×) (${ref(s, 12)}).` : null;

      const a = rc.dashaTree ? activeDashaAt(rc.dashaTree, now) : null;
      let b4: string | null = null;
      if (a) {
        const notes: string[] = [];
        for (const id of [a.antar.lord, a.maha.lord]) {
          const r = roleNotes(s, id);
          if (r.length && !notes.some((n) => n.startsWith(name(id)))) notes.push(`${name(id)} is ${joinAnd(r)}`);
        }
        const dos = [...doshasOf(rc, a.antar.lord), ...doshasOf(rc, a.maha.lord)].filter((x, i, arr) => arr.findIndex((y) => y.key === x.key) === i);
        b4 = `Running ${name(a.maha.lord)}–${name(a.antar.lord)}–${name(a.pratyantar.lord)} (${ref(s, 16)}).${notes.length ? ` ${notes.join("; ")} (${ref(s, 3)}).` : ""}${dos.length ? ` This activates ${s.his} ${joinAnd(dos.map((d) => `${d.planets.map(name).join("–")} combination (${d.name.replace(/ Dosha$/, "")}, ${ref(s, 9)})`))}.` : ""}`;
      }
      blocks.push({ kind: "h", text: `${s.role === "husband" ? "Husband" : "Wife"}${s.label !== (s.role === "husband" ? "Husband" : "Wife") ? ` (${s.label})` : ""}:` });
      blocks.push({ kind: "ul", items: [b1, b2, b3, b4].filter(Boolean) as string[] });
    }
    sections.push({ key: "profiles", title: "Profiles", blocks });
  }

  // === 2. Couple summary =======================================================
  const bond = { strong: "a strong bond", good: "a good bond", mixed: "a bond with real strengths and real friction", weak: "a bond that asks for work from both of you" }[level];
  const coreItem = (() => {
    const bits: string[] = [];
    const ch = act.map((x) => x.charaHouse);
    if (ch[0] !== null && ch[0] === ch[1] && theme.houses.includes(ch[0])) {
      bits.push(`Both of you are in a ${ord(ch[0])}-house Chara dasha right now, the house of ${GOV(ch[0])} (${ref(h, 18)} ${SIGNS[act[0].charaSign!]}; ${ref(w, 18)} ${SIGNS[act[1].charaSign!]}).`);
    } else {
      const ev = sides.map((s, i) => theme.houses.flatMap((hh) => act[i].why.get(hh) ?? []).slice(0, 1)).flat();
      if (ev.length) bits.push(`The weight falls there in both charts: ${joinAnd(ev)}.`);
    }
    const key = ["money", "debt", "upheaval", "distance"].includes(theme.key) ? 2 : theme.houses[0];
    const lordsDus = sides.map((s) => {
      const p = planet(s.rc, lordOf(s.rc, key));
      return p && DUSTHANA.includes(p.house) ? `${ref(s, 4)} ${name(p.id)} in the ${ord(p.house)}` : null;
    });
    if (lordsDus[0] && lordsDus[1]) bits.push(`In both charts the ${ord(key)} lord, which rules ${key === 2 ? "savings" : GOV(key)}, sits in a dusthana (${lordsDus.join("; ")}). The ${key === 2 ? "money" : HOUSE_GOVERNS[key].short} weakness belongs to the couple, not to one person.`);
    const named = theme.concern && concerns.includes(theme.concern);
    return `Core dynamic: this is ${bond} going through ${stressed ? `a shared stretch of ${theme.stress}` : `a shared focus on ${theme.label}`}. ${bits.join(" ")}${named ? " This matches what you described." : concerns.length ? ` You named ${joinAnd(concerns.map((c) => CONCERN_LABELS[c].toLowerCase()))}; the charts put the most weight on ${theme.label} right now.` : ""}`;
  })();

  // Why it is heavy now: transit contacts and dosha activations.
  const heavy: string[] = [];
  {
    const satHits: { sign: number; s: Side; what: string; refTxt: string }[] = [];
    for (const s of sides) {
      const tr = currentTransits(s.rc.chart, s.rc.ayanamsha, now);
      const sa = tr.find((t) => t.id === "Sa")!;
      const mo = planet(s.rc, "Mo")!;
      const lagna = s.rc.chart.ascendant.sign;
      const hm2 = sa.houseFromMoon;
      const stance = hm2 === 12 ? "Sade Sati, rising" : hm2 === 1 ? "Sade Sati peak" : hm2 === 2 ? "Sade Sati, setting" : [4, 7, 10].includes(hm2) ? "Kantaka Shani" : hm2 === 8 ? "Ashtama Shani" : null;
      if (sa.sign === mo.sign || aspectedSigns("Sa", sa.sign).includes(mo.sign)) satHits.push({ sign: mo.sign, s, what: `${s.his} Moon`, refTxt: `${ref(s, 19)} ${stance ?? "Saturn on the Moon"}` });
      else if (stance) heavy.push(`${cap(s.he)} is in ${stance} (Saturn ${ord(hm2)} from ${s.his} Moon, ${ref(s, 19)}).`);
      if (sa.sign === lagna || aspectedSigns("Sa", sa.sign).includes(lagna)) satHits.push({ sign: lagna, s, what: `${s.his} Lagna`, refTxt: `${ref(s, 19)} Saturn on ${s.his} Ascendant` });
      for (const id of ["Ra", "Ke"] as PlanetId[]) {
        const n = tr.find((t) => t.id === id);
        if (n && (n.sign === mo.sign || n.sign === lagna)) heavy.push(`Transiting ${name(id)} is on ${s.his} ${n.sign === mo.sign ? "Moon" : "Lagna"} (${SIGNS[n.sign]}, ${ref(s, 19)}).`);
      }
      const a = s.rc.dashaTree ? activeDashaAt(s.rc.dashaTree, now) : null;
      if (a) {
        const dos = doshasOf(s.rc, a.antar.lord).concat(doshasOf(s.rc, a.maha.lord));
        if (dos.length) {
          const d = dos[0];
          const hh = planet(s.rc, d.planets[0])?.house;
          heavy.unshift(`${cap(s.his)} ${name(a.antar.lord)} period has switched on the ${d.planets.map(name).join("–")} pattern${hh ? ` in ${s.his} ${ord(hh)} house` : ""} (${d.name.replace(/ Dosha$/, "")}, ${ref(s, 9, 16)}).`);
        }
      }
    }
    const bySign = new Map<number, typeof satHits>();
    for (const x of satHits) bySign.set(x.sign, [...(bySign.get(x.sign) ?? []), x]);
    const tr0 = currentTransits(h.rc.chart, h.rc.ayanamsha, now).find((t) => t.id === "Sa")!;
    for (const [sign, xs] of bySign) {
      const how = tr0.sign === sign ? `Saturn sits in ${SIGNS[sign]}` : `Saturn's ${ord(((sign - tr0.sign + 12) % 12) + 1)} aspect falls on ${SIGNS[sign]}`;
      heavy.push(`${how}, which is ${xs.length > 1 ? "both " : ""}${joinAnd(xs.map((x) => x.what))} (${xs.map((x) => x.refTxt).join("; ")}).`);
    }
  }

  const summary: Item[] = [coreItem];
  if (heavy.length && stressed) summary.push(`Why it feels so heavy now: ${heavy.join(" ")}`);
  else if (heavy.length) summary.push(`What is pressing now: ${heavy.join(" ")}`);
  summary.push(hard.length ? `Most challenging windows: ${joinAnd(hard.map((x) => range(x.start, x.end)))}.` : "Most challenging windows: none in the next six years puts both charts under marriage pressure together.");
  if (turning) summary.push(`Turning point: ${month(turning.at)}, when ${turning.side.he} enters ${name(turning.lord)} Mahadasha.`);
  if (best) summary.push(`Best window: ${range(best.start, best.end)}, which is when you are most likely to start thinking alike.`);
  summary.push(`Overall confidence: ${confidence}.`);
  for (const s of sides) {
    const top = links.filter((f) => f.from === s.role && f.w > 0).sort((a, b) => b.w - a.w)[0];
    if (top) summary.push(`Strongest single reason in ${s.his} chart: ${top.text.charAt(0).toLowerCase()}${top.text.slice(1)}`);
  }
  sections.push({ key: "summary", title: "Couple summary", blocks: [{ kind: "ul", items: summary }] });

  // === 3. Compatibility snapshot ================================================
  {
    const g = koota.groom;
    const b = koota.bride;
    const moonDesc = (s: Side, m: typeof g) => `${SIGNS[m.sign]}, ${NAKSHATRAS[m.nakshatra]} pada ${m.pada + 1}, ${YONI_NAMES[NAK_YONI[m.nakshatra]].toLowerCase()} yoni, ${GANA_NAMES[NAK_GANA[m.nakshatra]]} gana`;
    const K = (k: string) => koota.kootas.find((x) => x.key === k)!;
    const vg = varnaOf(g.sign);
    const vb = varnaOf(b.sign);
    const wg = vashyaOf(g.lon);
    const wb = vashyaOf(b.lon);
    const half = (m: typeof g) => (m.sign === 8 || m.sign === 9 ? `${Math.floor(m.lon - m.sign * 30)}° ${SIGNS[m.sign]} (${VASHYA_NAMES[vashyaOf(m.lon)].split(" ")[0].toLowerCase()} half)` : null);
    const altSg = (m: typeof g) => (m.sign === 8 ? 1 : vashyaOf(m.lon));
    const vashyaAlt = g.sign === 8 || b.sign === 8 ? VASHYA_TABLE[altSg(g)][altSg(b)] : null;
    const tb = taraFrom(b.nakshatra, g.nakshatra);
    const tg = taraFrom(g.nakshatra, b.nakshatra);
    const yg = NAK_YONI[g.nakshatra];
    const yb = NAK_YONI[b.nakshatra];
    const yp = YONI_TABLE[yg][yb];
    const gg = NAK_GANA[g.nakshatra];
    const gb = NAK_GANA[b.nakshatra];
    const bh = K("bhakoot");
    const nd = K("nadi");
    const pair = (() => {
      const d1 = ((g.sign - b.sign + 12) % 12) + 1;
      return [d1, ((b.sign - g.sign + 12) % 12) + 1].sort((x, y) => x - y).join("/");
    })();
    const credited = koota.kootas.filter((k) => k.dosha?.forms && k.dosha.cancelledBy.length && (k.key === "bhakoot" || k.key === "nadi")).map((k) => k.name);
    const rows: string[][] = [
      ["Varna", `${K("varna").points}/1`, vg === vb ? `Both signs are ${VARNA_NAMES[vg]}` : `His ${VARNA_NAMES[vg]}, her ${VARNA_NAMES[vb]}${vg >= vb ? "" : ": hers ranks higher"}`],
      ["Vashya", `${K("vashya").points}/2`, `${half(g) ? `His Moon is at ${half(g)}` : `His ${VASHYA_NAMES[wg]}`}, hers ${half(b) ?? VASHYA_NAMES[wb]}${wg === wb ? " (same group)" : ""}.${vashyaAlt !== null && vashyaAlt !== K("vashya").points ? ` If Sagittarius is counted wholly human: ${vashyaAlt}` : ""}`],
      ["Tara", `${K("tara").points}/3`, `Count of ${tb.count} and of ${tg.count}, ${TARA_NAMES[tb.tara - 1] === TARA_NAMES[tg.tara - 1] ? `both ${TARA_NAMES[tb.tara - 1]}` : `${TARA_NAMES[tb.tara - 1]} and ${TARA_NAMES[tg.tara - 1]}`}; ${tb.good && tg.good ? "neither is a bad tara" : tb.good || tg.good ? "one is a bad tara" : "both are bad taras"}`],
      ["Yoni", `${yp}/4`, `${YONI_NAMES[yb]}–${YONI_NAMES[yg].toLowerCase()}: ${yg === yb ? "the same yoni" : yp === 0 ? "hostile" : yp >= 3 ? "friendly, not hostile" : "neutral"}`],
      ["Graha Maitri", `${K("maitri").points}/5`, `${K("maitri").note.replace(/\.$/, "")} (${ref(h, 11)})`],
      ["Gana", `${K("gana").points}/6`, gg === gb ? `Both ${GANA_NAMES[gg]}` : `His ${GANA_NAMES[gg]}, her ${GANA_NAMES[gb]}${K("gana").dosha?.cancelledBy.length ? `; eased by ${joinAnd(K("gana").dosha!.cancelledBy)}` : ""}`],
      ["Bhakoot", `${bh.points}/7`, `Moons are ${pair === "1/1" ? "in the same sign" : `${pair} apart`}.${bh.dosha?.forms ? (bh.dosha.cancelledBy.length ? ` Cancelled by the rule that ${bh.dosha.cancelledBy[0]}` : " Not cancelled") : ""}`],
      ["Nadi", `${nd.points}/8`, nd.dosha?.forms ? `Both ${NADI_NAMES[nadiOf(g.nakshatra)].split(" ")[0]}. ${nd.dosha.cancelledBy.length ? `Cancelled: ${joinAnd(nd.dosha.cancelledBy)}` : "The usual cancellations (same sign with different star, or same star with different pada) don't apply"}` : `${NADI_NAMES[nadiOf(g.nakshatra)].split(" ")[0]} and ${NADI_NAMES[nadiOf(b.nakshatra)].split(" ")[0]}`],
      ["Total", `${koota.total}/36`, credited.length ? `${koota.adjusted} if the ${joinAnd(credited)} cancellation is credited` : `${gunaBand(koota.total)} by the traditional bands`],
    ];
    const ok = poruthams.filter((p) => p.result === "match");
    const school = poruthams.filter((p) => p.result === "school");
    const fail = poruthams.filter((p) => p.result === "fail");
    const pNote = (p: Porutham) => (p.key === "mahendra" || p.key === "dina" ? `${p.name} (${p.note.toLowerCase()})` : p.key === "rasi" ? `${p.name} (${p.note.replace("The groom's Moon sign is ", "").replace(" from the bride's", "")})` : p.key === "vedha" ? `${p.name} (${p.note.toLowerCase()})` : p.name);
    const dashaText = `Dashakoota: ${ok.length} of 10 match: ${joinAnd(ok.map(pNote))}.${school.length ? ` ${joinAnd(school.map((p) => p.name))} ${school.length > 1 ? "depend" : "depends"} on the school.` : ""}${fail.map((p) => ` ${p.name} fails${p.key === "rajju" ? `: ${p.note.charAt(0).toLowerCase()}${p.note.slice(1)}` : ""}.`).join("")}`;
    const years = wedding?.birthUtc ? Math.floor((T - wedding.birthUtc.getTime()) / YEAR) : null;
    const kids = input.children.filter((c) => c.dateISO).length;
    const bg = years !== null && years >= 1
      ? `All of this is background only. ${years} years of marriage${kids ? ` and ${kids === 1 ? "a child" : `${["", "", "two", "three", "four", "five"][kids] ?? kids} children`}` : ""} already outweigh the scores.`
      : "All of this is background only: the two charts' own promise and timing matter more than the points.";
    const mdWhere = (s: Side, m: MangalDosha) => {
      const ma = planet(s.rc, "Ma")!;
      return `${ref(s, 9)} Mars in the ${ord(ma.house)}`;
    };
    const status = (m: MangalDosha) => (!m.present ? "Not present" : m.effective ? `Present, uncancelled, from ${joinAnd([m.fromLagna && "Lagna", m.fromMoon && "Moon", m.fromVenus && "Venus"].filter(Boolean) as string[])}` : "Present but cancelled");
    const regional = sides.filter((s) => { const ma = planet(s.rc, "Ma")!; return (s.role === "wife" ? mw : mh).effective && ma.house === 1 && (ma.sign === 8 || ma.sign === 11); });
    const mangal = mh.present || mw.present
      ? `Mangal Dosha: ${mh.effective && mw.effective && status(mh) === status(mw) ? `both of you are listed "${status(mh)}"` : `his is "${status(mh)}", hers "${status(mw)}"`} (${mdWhere(h, mh)}; ${mdWhere(w, mw)}). ${mh.effective && mw.effective ? "A dosha on both sides is classically balanced." : mangalImbalance ? `Only ${mh.effective ? "his" : "hers"} stands, so ${mh.effective ? "he" : "she"} brings more heat to arguments, easing with age.` : "Neither stands uncancelled."}${regional.length ? ` Under some regional rules, Mars in a Jupiter sign in the 1st would cancel ${regional.map((s) => s.his === "her" ? "hers" : "his").join(" and ")} outright.` : ""}`
      : "Mangal Dosha: neither chart has it.";
    const pos = links.filter((f) => f.w > 0).sort((a, b) => b.w - a.w).slice(0, 4);
    const neg = links.filter((f) => f.w < 0).sort((a, b) => a.w - b.w).slice(0, 1);
    sections.push({
      key: "compat",
      title: "Compatibility snapshot",
      blocks: [
        { kind: "p", text: `These scores are computed from his Moon (${moonDesc(h, g)}; ${ref(h, 5)}) and hers (${moonDesc(w, b)}; ${ref(w, 5)}).` },
        { kind: "table", head: ["Koota", "Score", "Note"], rows },
        { kind: "p", text: dashaText },
        { kind: "p", text: bg },
        { kind: "p", text: mangal },
        { kind: "h", text: "The overlays that matter most:" },
        { kind: "ol", items: [...pos, ...neg].map((f) => f.text) },
      ],
    });
  }

  // === 4. Ruled out ============================================================
  {
    const items: Item[] = [];
    // Serious breakdown.
    const protect: string[] = [];
    const risk: string[] = [];
    for (const s of sides) {
      const rc = s.rc;
      const s7 = houseSignOf(rc, 7);
      const ju = planet(rc, "Ju")!;
      if (ju.sign === s7 || aspectedSigns("Ju", ju.sign).includes(s7)) protect.push(`Jupiter ${ju.sign === s7 ? "sits in" : "aspects"} ${s.his} 7th (${ref(s, 7)})`);
      const ul = rc.jaimini?.upapada;
      if (ul !== undefined && (ju.sign === ul || ju.sign === (ul + 1) % 12)) protect.push(`Jupiter sits ${ju.sign === ul ? "on" : "2nd from"} ${s.his} UL (${ref(s, 15)})`);
      const l7 = planet(rc, lordOf(rc, 7))!;
      if (l7.sign === s7 || aspectedSigns(l7.id, l7.sign).includes(s7)) protect.push(`${s.his} 7th lord ${l7.sign === s7 ? "occupies" : "aspects"} its own house (${ref(s, 7)})`);
      if (DUSTHANA.includes(l7.house) && planetState(rc, l7.id).grade === "weak") risk.push(`${s.his} 7th lord is weak in the ${ord(l7.house)}`);
      if (ul !== undefined) {
        const second = rc.chart.planets.filter((p) => p.sign === (ul + 1) % 12 && ["Sa", "Ra", "Ke", "Ma"].includes(p.id)).map((p) => name(p.id));
        if (second.length) risk.push(`${joinAnd(second)} in the 2nd from ${s.his} UL`);
      }
    }
    const crossUL = links.filter((f) => f.short.includes("UL = ") && f.short.includes("A1"));
    if (crossUL.length) protect.push(crossUL[0].short.startsWith("husband") ? "his UL is her A1" : "her UL is his A1");
    if (mangalImbalance) risk.push("Mangal Dosha on one side only");
    items.push(protect.length >= 2 && risk.length <= protect.length
      ? `Serious breakdown: not supported. ${cap(joinAnd(protect.slice(0, 4)))}. Expect periods of strain, not a break.`
      : `Serious breakdown: not indicated as an outcome, but the charts carry strain points (${joinAnd(risk) || "few protections"})${protect.length ? `, balanced by ${joinAnd(protect)}` : ""}. They call for care, not alarm.`);

    // Living apart.
    const end3 = new Date(T + 3 * YEAR);
    const nodeHits: string[] = [];
    for (const id of ["Ke", "Ra"] as PlanetId[]) {
      const iv = occupancyIntervals(id, h.rc.ayanamsha, now, end3, 5, h.rc.chart.meta.nodeMode ?? "mean");
      for (const x of iv) {
        const tags: string[] = [];
        if (x.sign === houseSignOf(h.rc, 12)) tags.push("his 12th");
        if (x.sign === houseSignOf(w.rc, 12)) tags.push("her 12th");
        if (x.sign === houseSignOf(h.rc, 7)) tags.push("his 7th");
        if (x.sign === houseSignOf(w.rc, 7)) tags.push("her 7th");
        if (tags.length && x.end.getTime() > T) nodeHits.push(`${name(id)} crosses ${joinAnd(tags)} from ${month(Math.max(T, x.start.getTime()))}`);
      }
    }
    const tie12 = (s: Side, lords: PlanetId[]) => lords.some((id) => owned(s.rc, id).includes(12) || planet(s.rc, id)?.house === 12);
    const apartSegs = jointSegments(h, w, marriageSpec, T, end3.getTime(), 2).filter((sg) => tie12(h, sg.hPer[0]) && tie12(w, sg.wPer[0]));
    const apartLevel = apartSegs.length ? (concerns.includes("distance") ? "High" : "Medium") : nodeHits.length ? "Low" : "Low";
    items.push(`Living apart for long: ${apartSegs.length ? `indicated for a period: both charts run 12th-house periods together in ${range(apartSegs[0].start, apartSegs[apartSegs.length - 1].end)}` : "weakly indicated at most"}.${nodeHits.length ? ` ${cap(nodeHits[0])}, so short work trips are possible.` : ""} ${apartSegs.length ? "Plan the time apart rather than letting it drift." : "Neither chart shows a lasting separation."} ${apartLevel}.`);

    // In-laws.
    const inlaw: string[] = [];
    for (const s of sides) {
      const occ7 = s.rc.chart.planets.filter((p) => p.house === 7 && ["Ra", "Sa"].includes(p.id)).map((p) => name(p.id));
      if (occ7.length) inlaw.push(`${joinAnd(occ7)} in ${s.his} 7th`);
    }
    const ke4 = links.find((f) => f.short.includes("Ketu in"));
    items.push(`In-law interference: ${inlaw.length ? `possible: ${joinAnd(inlaw)}. Agree together on how much the families are told. ${inlaw.length > 1 ? "Medium" : "Low"}.` : `not supported. Neither 7th house nor UL shows it.${ke4 ? ` ${ke4.text.split(":")[0]}, which points to emotional distance at home, not to relatives.` : ""}`}`);

    // Health.
    const healthBits: string[] = [];
    for (const s of sides) {
      try {
        const ss = sadeSatiPeriods(s.rc.chart, s.rc.ayanamsha, now, now, new Date(T + 5 * YEAR));
        for (const p of ss) for (const ph of p.phases) if (ph.phase === "peak" && ph.end.getTime() > T) healthBits.push(`Saturn over ${s.his} Moon during the Sade Sati peak, ${range(Math.max(T, ph.start.getTime()), ph.end.getTime())} (${ref(s, 19)})`);
      } catch { /* transit scan unavailable */ }
      const mo = s.rc.avasthas.find((a) => a.id === "Mo");
      if (mo?.baladi.state.startsWith("Mrita")) healthBits.push(`${s.his} Moon in "Mrita" avastha (${ref(s, 5)})`);
    }
    items.push(`Major health crisis: not supported.${healthBits.length ? ` There is a stress-vulnerability stretch: ${joinAnd(healthBits)}. The fitting response is routine check-ups and sleep care.` : " Neither chart runs a health-pressure period in the next five years; routine check-ups are enough."}`);

    // Home.
    const homeWin: { start: number; text: string }[] = [];
    for (const s of sides) {
      const s4 = houseSignOf(s.rc, 4);
      const L4 = lordOf(s.rc, 4);
      const iv = occupancyIntervals("Ju", s.rc.ayanamsha, now, new Date(T + 6 * YEAR), 5, s.rc.chart.meta.nodeMode ?? "mean").filter((x) => x.sign === s4 || aspectedSigns("Ju", x.sign).includes(s4));
      for (const md of s.rc.dashaTree ?? []) for (const ad of md.children ?? []) {
        if (ad.end.getTime() < T || ad.start.getTime() > T + 6 * YEAR) continue;
        if (ad.lord !== L4 && md.lord !== L4) continue;
        const j = iv.find((x) => x.start < ad.end && x.end > ad.start);
        if (j) {
          const st = Math.max(ad.start.getTime(), j.start.getTime(), T);
          homeWin.push({ start: st, text: `${range(st, Math.min(ad.end.getTime(), j.end.getTime()))}: ${name(L4)} is ${s.his} 4th lord and Jupiter transits over ${s.his} 4th` });
        }
      }
    }
    const debtNow = ["debt", "money", "upheaval"].includes(theme.key) && stressed;
    homeWin.sort((a, b) => a.start - b.start);
    items.push(homeWin.length
      ? `Buying a home${debtNow ? ` before ${month(homeWin[0].start)}` : ""}: ${debtNow ? "not supported; the debt signature is still running. A possible window: " : "a possible window: "}${homeWin[0].text}. ${homeWin.length > 1 ? "Medium" : "Low"}.`
      : "Buying a home: no window in the next six years where a 4th-lord period and Jupiter's transit over the 4th coincide. Low.");
    sections.push({ key: "ruledout", title: "Ruled out", blocks: [{ kind: "ul", items }] });
  }

  // === 5. Strengths and friction points ========================================
  {
    const GIFT: Partial<Record<PlanetId, string>> = { Ju: "steadiness and counsel", Ve: "affection, comfort and ease", Mo: "care and emotional warmth", Me: "conversation and good sense", Su: "direction and confidence", Sa: "reliability and commitment", Ma: "drive and protection" };
    const brings = (s: Side, o: Side): Item => {
      const mine = links.filter((f) => f.from === s.role && f.w > 0 && f.kind === "overlay").sort((a, b) => b.w - a.w);
      const ju = mine.find((f) => f.short.includes("Jupiter"));
      const top = ju ?? mine[0];
      if (!top) {
        const sw = strongestWeakest(s.rc);
        return `${cap(s.he)} brings: the strength of ${s.his} ${sw ? name(sw.strong) : "chart"}${sw ? `, ${s.his} strongest planet (${ref(s, 12)})` : ""}.`;
      }
      const planetId = (["Ju", "Ve", "Mo", "Me", "Su", "Sa", "Ma"] as PlanetId[]).find((id) => top.short.includes(name(id))) ?? "Ju";
      const moneyHome = top.text.includes("2nd (wealth)") || top.text.includes("4th (home)");
      return `${cap(s.he)} brings: ${moneyHome && s.role === "wife" ? "protection of the household's money and home" : `${GIFT[planetId]} for ${o.him}`}. ${top.text}`;
    };
    const clash: string[] = [];
    const sw = sides.map((s) => strongestWeakest(s.rc));
    if (sw[0]?.strong === "Ma" && sw[1]?.strong === "Ma") clash.push(`Mars is the strongest planet in both charts${mh.present && mw.present ? ", and both of you are Manglik" : ""}, so arguments heat up fast.`);
    else if (mh.effective && mw.effective) clash.push("Both of you are Manglik, so arguments heat up fast.");
    for (const s of sides) {
      const pads = s.rc.jaimini?.padas;
      if (pads) {
        const d = ((pads[6] - pads[0] + 12) % 12) + 1;
        if (d === 6 || d === 8) clash.push(`${cap(s.his)} A1 (${SIGNS[pads[0]]}) and A7 (${SIGNS[pads[6]]}) sit 6/8 apart (${ref(s, 15)}). How ${s.he} sees ${s.him}self and how ${s.he} sees ${s.his} spouse's role pull against each other.`);
      }
    }
    for (const f of links.filter((x) => x.w < 0).sort((a, b) => a.w - b.w).slice(0, 2)) clash.push(f.text);
    const comp: string[] = [];
    const elem = (sg: number) => ["fire", "earth", "air", "water"][sg % 4];
    const md = ((wMo.sign - hMo.sign + 12) % 12) + 1;
    const mpair = [md, ((hMo.sign - wMo.sign + 12) % 12) + 1].sort((a, b) => a - b).join("/");
    if (elem(hMo.sign) === elem(wMo.sign)) comp.push(`The Moons are ${mpair === "1/1" ? "in the same sign" : `${mpair} apart`}, both in ${elem(hMo.sign)} signs.`);
    for (const f of links.filter((x) => x.w > 0 && (x.kind === "pair" || x.short.includes("Lagna lord in")))) comp.push(f.text);
    const rahuEnds = sides.map((s) => (s.rc.dashaTree ?? []).find((p) => p.lord === "Ra" && p.end.getTime() > T)).map((p) => p?.end.getTime() ?? null);
    const mdNow = sides.map((s) => (s.rc.dashaTree ?? []).find((p) => p.start.getTime() <= T && p.end.getTime() > T));
    if (mdNow[0] && mdNow[1] && Math.abs(mdNow[0].end.getTime() - mdNow[1].end.getTime()) < 4 * YEAR && mdNow[0].end.getTime() < T + 8 * YEAR) {
      comp.push(`Your current Mahadashas end close together, ${mdNow[1].end.getTime() < mdNow[0].end.getTime() ? `hers (${name(mdNow[1].lord)}) in ${month(mdNow[1].end.getTime())} and his (${name(mdNow[0].lord)}) in ${month(mdNow[0].end.getTime())}` : `his (${name(mdNow[0].lord)}) in ${month(mdNow[0].end.getTime())} and hers (${name(mdNow[1].lord)}) in ${month(mdNow[1].end.getTime())}`}. That gives a natural reset for both.`);
    }
    void rahuEnds;
    sections.push({
      key: "strengths",
      title: "Strengths and friction points",
      blocks: [{
        kind: "ul",
        items: [
          brings(h, w),
          brings(w, h),
          { text: "Where you clash:", sub: clash.length ? clash : ["No strong friction pattern between the charts."] },
          { text: "Where you complement each other:", sub: comp.length ? comp : ["The support comes from the spouse links above more than from shared temperament."] },
        ],
      }],
    });
  }

  // === 6. Watch-points ===========================================================
  {
    const confirms: string[] = [];
    const refutes: string[] = [];
    if (soft && soft.start > T) confirms.push(`A noticeable softening in ${range(soft.start, soft.end)}.`);
    if (turning) confirms.push(`${cap(turning.side.his)} outlook brightening after ${month(turning.at)}.`);
    if (best) confirms.push(`Visible progress on ${theme.label} in ${new Date(best.start + (best.end - best.start) / 2).getUTCFullYear()}.`);
    if (hard.length) refutes.push(`A real recovery arriving before ${month(Math.max(...hard.map((x) => x.start)))}.`);
    if (best) refutes.push(`Friction staying high right through ${range(best.start, best.end)}.`);
    sections.push({
      key: "watch",
      title: "Watch-points",
      blocks: [{ kind: "ul", items: [{ text: "Confirms the reading:", sub: confirms.length ? confirms : ["No dated marker in the next few years."] }, { text: "Refutes it, and would require recalibration:", sub: refutes.length ? refutes : ["No dated marker in the next few years."] }] }],
    });
  }

  // === 7. Guidance for the couple ================================================
  {
    const items: Item[] = [];
    const moneyFocus = ["debt", "money", "upheaval"].includes(theme.key) || concerns.includes("money");
    const worry = sides.map((s) => ({ s, d: s.rc.extended.find((x) => x.key.startsWith("grahan-chandra") && !x.cancelled) })).find((x) => x.d);
    if (moneyFocus) items.push({
      text: `Make the money visible.${worry ? ` ${cap(worry.s.his)} Moon–${name(worry.d!.planets.find((p) => p !== "Mo") ?? "Ra")} pattern feeds on uncertainty (${ref(worry.s, 9)}).` : ""}`,
      sub: ["Keep one written repayment or savings plan that both of you can see.", "Hold a short monthly \"numbers meeting\", then agree not to raise money outside that meeting."],
    });
    // Speculation caution: upcoming PDs whose lord rules or occupies the 5th or 8th.
    const risky: string[] = [];
    for (const s of sides) {
      for (const md of s.rc.dashaTree ?? []) for (const ad of md.children ?? []) for (const pd of ad.children ?? []) {
        if (pd.end.getTime() < T || pd.start.getTime() > T + 1.5 * YEAR) continue;
        const p = planet(s.rc, pd.lord);
        const hs = owned(s.rc, pd.lord);
        if ((hs.includes(5) || hs.includes(8) || p?.house === 5 || p?.house === 8) && relevance(s.rc, marriageSpec(s), pd.lord).tone === "pressure") {
          risky.push(`${s.his} ${name(ad.lord)}–${name(pd.lord)} PD (${range(Math.max(T, pd.start.getTime()), pd.end.getTime())})`);
        }
      }
    }
    if (moneyFocus || risky.length) items.push(`Agree on no new speculative risks while the 5th- and 8th-house lords are active.${risky.length ? ` Take particular care during ${joinAnd(risky.slice(0, 3))}.` : ""} Big money decisions should be made jointly.`);
    if ((mh.present && mw.present) || links.some((f) => f.short.includes("Mars on")) || concerns.includes("arguments")) items.push(`Use a pause rule for arguments. ${mh.present && mw.present ? "Both of you are Mars-strong and Manglik" : "Mars runs hot between your charts"}: when voices rise, stop for 20 minutes and come back.`);
    if (hard.length) items.push(`Get outside help at the right times. A couples counsellor${moneyFocus ? " and a debt or financial counsellor" : ""} would help most in ${joinAnd(hard.map((x) => range(x.start, x.end)))}. Start before those windows, not during them.`);
    for (const s of sides) {
      const rc = s.rc;
      const a = rc.dashaTree ? activeDashaAt(rc.dashaTree, now) : null;
      const cands: PlanetId[] = [...new Set([...(a ? [a.antar.lord] : []), "Mo", lordOf(rc, 7), s.role === "husband" ? "Ve" : "Ju"] as PlanetId[])];
      const activated = a ? [...doshasOf(rc, a.antar.lord), ...doshasOf(rc, a.maha.lord)].flatMap((d) => d.planets).filter((id) => cands.includes(id)) : [];
      const wl = activated.find((id) => id !== "Ra" && id !== "Ke") ?? cands.map((id) => ({ id, st: planetState(rc, id) })).sort((x, y) => x.st.score - y.st.score)[0].id;
      const gp = gemPermitted(rc, wl);
      const sub: string[] = [LIFESTYLE[wl], `Traditionally, ${WORSHIP[wl]}.`];
      let head: string;
      if (gp.ok) head = `For ${s.him} (weak link: ${the(wl)}, ${gp.why}): ${GEM[wl]} for ${the(wl)} is permitted.`;
      else {
        head = `For ${s.him} (weak link: ${the(wl)}, ${gp.why.replace(/^it also/, "which also")}, so no gemstone):`;
        const alt = (["Ju", "Ve", "Mo", "Me", "Su", "Ma", "Sa"] as PlanetId[])
          .filter((id) => gemPermitted(rc, id).ok && (ratio(rc, id) ?? 2) < 1)
          .sort((x, y) => (ratio(rc, x) ?? 2) - (ratio(rc, y) ?? 2))[0];
        if (alt) sub.push(`If ${s.he} wants a gemstone, ${GEM[alt]} for ${the(alt)}. ${name(alt)} is ${s.his} ${gemPermitted(rc, alt).why.replace(/^the /, "").replace(/^a /, "")} and sits below its required strength at ${ratio(rc, alt)!.toFixed(2)}× (${ref(s, 3, 12)}).`);
      }
      const lagnaLord = lordOf(rc, 1);
      const llGem = gemPermitted(rc, lagnaLord);
      const altShown = sub.some((x) => x.includes(`for ${the(lagnaLord)}.`));
      if (lagnaLord !== wl && !altShown && llGem.ok && planet(rc, lagnaLord)) sub.push(`${cap(GEM[lagnaLord])} for ${the(lagnaLord)} is permitted: ${s.his} Lagna lord${roleOf(rc, lagnaLord) === "benefic" ? " and a functional benefic" : ""} sitting in the ${ord(planet(rc, lagnaLord)!.house)} (${ref(s, 3)}).`);
      for (const id of ["Ju", "Ve"] as PlanetId[]) {
        const gpx = gemPermitted(rc, id);
        if (!gpx.ok && gpx.why.startsWith("it also rules")) sub.push(`Hold off on ${GEM[id]}. ${name(id)} also rules ${s.his} ${gpx.why.replace("it also rules the ", "")}.`);
      }
      items.push({ text: head, sub });
    }
    items.push("No remedy guarantees a result. The practical steps matter more.");
    sections.push({ key: "guidance", title: "Guidance for the couple", blocks: [{ kind: "ul", items }] });
  }

  // === 8. Full reasoning (condensed) =============================================
  {
    const blocks: Block[] = [];
    if (wedding?.birthUtc) {
      const items: Item[] = [];
      for (const { s, sys } of weddingChecks) {
        if (!sys) continue;
        items.push(`${s.role === "husband" ? "Him" : "Her"}: ${sys.vim}${sys.yogini ? ` ${sys.yogini}` : ""}${sys.chara ? ` ${sys.chara}` : ""}`);
      }
      if (weddingTransit) {
        const t = weddingTransit;
        items.push(`Transits: Jupiter in ${SIGNS[t.juSign]}${t.ju.length ? ` touched ${joinAnd(t.ju)}` : " touched neither 7th nor UL"}. Saturn in ${SIGNS[t.saSign]}${t.sa.length ? ` touched ${joinAnd(t.sa)}` : " touched neither 7th nor UL"}.`);
      }
      // Wedding-day Muhurta.
      const su = wedding.planets.find((p) => p.id === "Su")!;
      const mo = wedding.planets.find((p) => p.id === "Mo")!;
      const pc = computePanchang(su.longitude, mo.longitude, wedding.birthUtc, wedding.meta.timezone, wedding.lat, wedding.lon);
      const VIVAHA = [3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26];
      const tithiNo = (pc.tithiIndex % 15) + 1;
      const mu: string[] = [
        VIVAHA.includes(pc.nakshatraIndex) ? `${pc.nakshatraName} is a classical marriage nakshatra` : `${pc.nakshatraName} is not a classical marriage nakshatra`,
        pc.tithiIndex === 29 ? "Amavasya" : [4, 9, 14].includes(tithiNo) ? `${pc.tithiName} is a Rikta tithi` : `${pc.paksha} ${pc.tithiName} is acceptable`,
        [1, 3, 4, 5].includes(pc.varaIndex) ? `${pc.varaName} is favoured` : [2, 6].includes(pc.varaIndex) ? `${pc.varaName} is avoided by the texts` : `${pc.varaName} is neutral`,
        ...sides.map((s) => { const tt = taraFrom(planet(s.rc, "Mo")!.nakshatra, pc.nakshatraIndex); return `Tara Bala for ${s.him}: ${TARA_NAMES[tt.tara - 1]}${tt.good ? "" : " (inauspicious)"}`; }),
      ];
      items.push({ text: `Wedding day: ${pc.varaName}, ${pc.paksha} ${pc.tithiName}, Moon in ${pc.nakshatraName}${input.marriage?.time ? "" : " (noon used; no time given)"}.`, sub: mu });
      const allAgree = weddingChecks.every((x) => x.sys && x.sys.vimPointed && (x.sys.yoginiPointed || x.sys.charaPointed));
      items.push(weddingDoubt.length
        ? `The wedding is not shown by any dasha system in ${joinAnd(weddingDoubt.map((s) => `${s.his} chart`))}. Check that birth time first (the Rectify Time tab can test it).`
        : allAgree ? "Every system agrees. Both charts are reliable." : "Most systems agree; the charts are usable as they stand.");
      if (input.metISO) {
        const met = new Date(`${input.metISO}T12:00:00Z`);
        items.push({ text: `When you met or got engaged (${month(met.getTime())}):`, sub: sides.map((s) => { const c = systemsAt(s, met, marriageSpec(s), []); return c ? `${s.role === "husband" ? "Him" : "Her"}: ${c.vim}` : ""; }).filter(Boolean) });
      }
      if (input.kind) {
        const sig = sides.map((s) => {
          const out: string[] = [];
          const l5 = planet(s.rc, lordOf(s.rc, 5))!;
          const l7 = planet(s.rc, lordOf(s.rc, 7))!;
          if (l5.id !== l7.id && l5.sign === l7.sign) out.push(`the 5th and 7th lords together`);
          if (l5.house === 7) out.push("the 5th lord in the 7th");
          if (l7.house === 5) out.push("the 7th lord in the 5th");
          if (["Ra"].some((id) => planet(s.rc, id as PlanetId)!.house === 5 || planet(s.rc, id as PlanetId)!.sign === planet(s.rc, "Ve")!.sign)) out.push("Rahu in the 5th or with Venus");
          return out.length ? `${s.his} chart (${joinAnd(out)})` : null;
        }).filter(Boolean);
        items.push(`${input.kind === "love" ? "Love" : "Arranged"} marriage: ${sig.length ? `romance signatures in ${joinAnd(sig as string[])}, which fits ${input.kind === "love" ? "a love marriage" : "a love-cum-arranged match"}` : `no romance signatures (5th–7th link, Rahu with Venus)${input.kind === "love" ? "; the love likely grew from friendship or shared work" : ", which fits an arranged marriage"}`}.`);
      }
      blocks.push({ kind: "h", text: `Calibration on the marriage, ${wedding.birthUtc.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}:` }, { kind: "ul", items });
    }

    // Births.
    const kids = input.children.filter((c) => c.dateISO);
    if (kids.length) {
      const items: Item[] = [];
      const delivered = new Map<Side, Set<PlanetId>>(sides.map((s) => [s, new Set()]));
      const under: string[] = [];
      for (const c of kids) {
        const ev = eventChart(c.dateISO, c.time, null, input.wife.place, w.rc, nodeMode);
        if (!ev?.birthUtc) continue;
        const sub: string[] = [];
        for (const s of sides) {
          const sys = systemsAt(s, ev.birthUtc, childSpec(), [{ sign: houseSignOf(s.rc, 5), label: `${s.his} 5th` }]);
          if (!sys) continue;
          sys.delivered.forEach((id) => delivered.get(s)!.add(id));
          if (!sys.vimPointed) under.push(`${s.his} ${name(sys.weak[0] ?? sys.delivered[0] ?? "Sa")} as AD lord`);
          if (!sys.charaPointed) under.push(`${s.his} Chara dasha`);
          sub.push(`${s.role === "husband" ? "Him" : "Her"}: ${sys.vim}${sys.yogini ? ` ${sys.yogini}` : ""}${!sys.vimPointed ? " The weaker fit." : ""}`);
        }
        const tr = transitHits(ev, sides.flatMap((s) => [{ sign: houseSignOf(s.rc, 5), label: `${s.his} 5th` }]));
        sub.push(`Transits: ${[tr.sa.length ? `Saturn on ${joinAnd(tr.sa)}` : "", tr.ju.length ? `Jupiter on ${joinAnd(tr.ju)}` : ""].filter(Boolean).join("; ") || "neither Jupiter nor Saturn on a 5th house"}.`);
        items.push({ text: `${ev.birthUtc.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}${c.gender ? ` (${c.gender === "male" ? "son" : "daughter"})` : ""}:`, sub });
      }
      if (weddingChecks.length) for (const { s, sys } of weddingChecks) sys?.delivered.forEach((id) => delivered.get(s)!.add(id));
      items.push({ text: "What delivered:", sub: sides.map((s) => `For ${s.him}: ${joinAnd([...delivered.get(s)!].map(name)) || "no single lord"}.`) });
      const uniq = [...new Set(under)];
      if (uniq.length) items.push(`What underperformed: ${joinAnd(uniq.slice(0, 4))} for the births.`);
      blocks.push({ kind: "h", text: "Calibration on the births:" }, { kind: "ul", items });
    }

    // Marriage promise table.
    const word = (x: number) => (x >= 0.5 ? "Strong" : x >= -0.15 ? "Moderate" : x >= -0.6 ? "Moderate–Weak" : "Weak");
    const g = (rc: ReadingContext, id: PlanetId) => ({ strong: 1, moderate: 0, weak: -1 })[planetState(rc, id).grade];
    const rows = sides.map((s) => {
      const rc = s.rc;
      const s7 = houseSignOf(rc, 7);
      const ju = planet(rc, "Ju")!;
      const hs7 = ({ strong: 1, weak: -1 } as Record<string, number>)[houseState(rc, 7).grade] ?? 0;
      const harmony = (g(rc, "Ve") + g(rc, "Mo") + hs7) / 3;
      const ul = rc.jaimini?.upapada;
      const ulLord = ul !== undefined ? lordOf(rc, houseFrom(rc, ul)) : null;
      const jOn = ju.sign === s7 || aspectedSigns("Ju", ju.sign).includes(s7) ? 1 : 0;
      const mal2 = ul !== undefined && rc.chart.planets.some((p) => p.sign === (ul + 1) % 12 && MALEFIC.includes(p.id)) ? -1 : 0;
      const stability = (g(rc, lordOf(rc, 7)) + (ulLord ? g(rc, ulLord) : 0) + jOn + mal2) / 2.5;
      const kar: PlanetId = s.role === "husband" ? "Ve" : "Ju";
      const dk = rc.jaimini?.karakas.DK;
      const wellbeing = (g(rc, kar) + g(rc, lordOf(rc, 7)) + (dk ? g(rc, dk) : 0)) / 3;
      const j = s.role === "husband" ? hm : wm;
      const key = [...j.oppose.slice(0, 2), ...j.support.slice(0, 2)].map((f) => f.short).join("; ");
      return [s.role === "husband" ? "Husband" : "Wife", word(harmony), word(stability), word(wellbeing), key];
    });
    blocks.push({ kind: "h", text: "Marriage promise:" }, { kind: "table", head: ["", "Harmony", "Stability", "Spouse wellbeing", "Key factors"], rows });

    // Spouse-description check.
    const sd: string[] = [];
    let sdHits = 0;
    for (const [x, y] of [[h, w], [w, h]] as [Side, Side][]) {
      const d9 = x.rc.vargas?.charts.D9.ascendant;
      if (d9 === undefined) continue;
      const d7 = (d9 + 6) % 12;
      const yL = y.rc.chart.ascendant.sign;
      const yM = signOf(y.rc, "Mo");
      const x7 = houseSignOf(x.rc, 7);
      const d7lord = SIGN_LORDS[d7];
      const lordInY = d7lord ? planet(y.rc, d7lord) : undefined;
      const parts: string[] = [];
      if (d7 === yM) { parts.push(`${y.his} Moon sign`); sdHits++; }
      else if (d7 === yL) { parts.push(`${y.his} Lagna sign`); sdHits++; }
      else if (y.role === "husband" && d7 === houseSignOf(y.rc, 7)) { parts.push(`${y.his} natal 7th sign`); sdHits++; }
      if (y.role === "husband" && d7 === x7) parts.push(`${x.his} own natal 7th sign`);
      if (lordInY && lordInY.house === 1) parts.push(`and its lord ${name(lordInY.id)} sits in ${y.his} Lagna`);
      sd.push(`${cap(x.his)} D9 7th is ${SIGNS[d7]}${parts.length ? `, ${parts.join(" ")}` : `: no direct match with ${y.his} chart`}.`);
    }
    sd.push(sdHits === 2 ? "This is a strong match, which supports both birth times." : sdHits === 1 ? "One side matches; the other birth time is worth a check." : "Neither D9 describes the other directly; the D1 links carry the match.");
    blocks.push({ kind: "h", text: "Spouse-description check:" }, { kind: "ul", items: sd });

    // Hypotheses kept.
    const hyp: string[] = [];
    const chSame = act[0].charaHouse !== null && act[0].charaHouse === act[1].charaHouse;
    hyp.push(`${stressed ? `${theme.driver}-driven friction now` : `${cap(theme.label)} as the shared focus now`}: ${chSame && stressed ? "High" : "Medium"}. ${cap(theme.houses.flatMap((hh) => [...(act[0].why.get(hh) ?? []), ...(act[1].why.get(hh) ?? [])]).slice(0, 4).join("; "))}.`);
    if (best) hyp.push(`Joint recovery ${range(best.start, best.end)}: Medium. ${best.hPer.length ? "His" : ""}${best.hPer.slice(0, 2).map((l, i) => `${i ? "his " : " "}${name(l[0])}–${name(l[1])}`).join(", ")} and ${best.wPer.slice(0, 2).map((l) => `her ${name(l[0])}–${name(l[1])}`).join(", ")} periods favour the marriage in both charts.`);
    if (kids.length) {
      const L5 = (s: Side) => lordOf(s.rc, 5);
      const ahead = sides.flatMap((s) => (s.rc.dashaTree ?? []).flatMap((md) => (md.children ?? []).filter((ad) => ad.lord === L5(s) && ad.end.getTime() > T && ad.start.getTime() < T + 2 * YEAR).map((ad) => ({ s, md, ad }))));
      if (ahead.length) {
        const x = ahead[0];
        const ages = kids.map((c) => Math.floor((Math.max(T, x.ad.start.getTime()) - new Date(`${c.dateISO}T12:00:00Z`).getTime()) / YEAR)).filter((a) => a >= 0);
        hyp.push(`Focus on the children in ${range(Math.max(T, x.ad.start.getTime()), x.ad.end.getTime())}: Medium. ${cap(x.s.his)} ${name(x.md.lord)}–${name(x.ad.lord)} period (${name(x.ad.lord)} is ${x.s.his} 5th lord)${ages.length ? `, with the children at ${joinAnd([...new Set(ages)].map(String))}` : ""}.`);
      }
    }
    blocks.push({ kind: "h", text: "Hypotheses kept:" }, { kind: "ul", items: hyp });

    if (concerns.length) {
      const Q: Record<Concern, string> = {
        money: "the money stress", arguments: "the arguments", health: "the health worries", children: "the worries about the children",
        distance: "the time apart", inlaws: "the in-law friction", career: "the career pressure", home: "the wait for a home",
      };
      const answers: string[] = [`Will ${joinAnd(concerns.slice(0, 3).map((c) => Q[c]))} settle, and when? ${soft && soft.start > T ? `It eases first in ${range(soft.start, soft.end)}. ` : ""}${turning ? `The real turn starts in ${month(turning.at)}. ` : ""}${best ? `You are most likely to settle into the same thinking in ${range(best.start, best.end)}.` : ""}`.trim()];
      answers.push("What can you both do? The steps in Guidance above: the practical agreements first, outside help ahead of the hard windows, and remedies only as support.");
      blocks.push({ kind: "h", text: "To answer your questions directly:" }, { kind: "ul", items: answers });
    }
    sections.push({ key: "reasoning", title: "Full reasoning (condensed)", blocks, reasoning: true });
  }

  const hn = h.label;
  const wn = w.label;
  return {
    title: `Couple reading: ${hn} (husband, H) and ${wn} (wife, W)`,
    note: "H§n and W§n point to section n of each partner's own report (cast that chart on the left and download it).",
    sections,
    koota,
    poruthams,
    level,
    confidence,
  };
}

// Kept for the calibration script and checks.
export function synastryFactors(h: Side, w: Side): LinkFactor[] {
  return linkFactors(h, w);
}
export { makeSide };
