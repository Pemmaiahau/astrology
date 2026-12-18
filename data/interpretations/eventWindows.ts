import { ageAt, agePrior, ageYearsAt, dateAtAge } from "@/utils/astrology/ageBands";
import type { AshtakavargaResult } from "@/utils/astrology/ashtakavarga";
import { PLANET_NAMES, SIGNS } from "@/utils/astrology/constants";
import {
  buildTimingContext,
  findEventWindows,
  natalPromise,
  type EventTimingSpec,
  type EventWindow,
  type NatalPromise,
  type TimingContext,
} from "@/utils/astrology/eventTiming";
import { ordinal } from "@/utils/astrology/format";
import type { JaiminiInfo } from "@/utils/astrology/jaimini";
import { resolveHouses } from "@/utils/astrology/rectification/eventRules";
import { computeBhavaBala, computeShadbala, type BhavaBala, type ShadbalaSet } from "@/utils/astrology/shadbala";
import { allStrengths, type PlanetStrength } from "@/utils/astrology/strength";
import type { AyanamshaId, ChartData, DashaPeriod, PlanetId } from "@/utils/astrology/types";
import { computeVargaSet, type VargaSet } from "@/utils/astrology/varga";
import { LIFE_EVENT_BY_KEY, type LifeEventDef, type LifeEventKey } from "./lifeEventRules";
import type { TimingWindow } from "./report";

/**
 * The single timing engine every screen reads.
 *
 * Before this module the app timed the same event three ways: the Life Events
 * tab through `eventTiming.ts` (promise, dasha, double transit, gochara), the
 * Marriage/Career/Wealth/Foreign cards through `scan.ts` (dasha relevance and
 * a transit bonus, admitting nearly every sub-period), and the reading parts
 * through dasha relevance alone. A reader could see three different "best
 * years" for one marriage. Everything now goes through `findEventWindows`, and
 * every window carries the engine's tier: "window" only when the chart
 * promises the event, a dasha lord signifies it and the double transit
 * reaches it; otherwise "background".
 *
 * Deliberately imports no reading part and not `lifeEvents.ts`, so both of
 * those can import it without a cycle.
 */

/**
 * Events whose "promise" is the strength of the 6th/8th/12th — which protects
 * rather than afflicts — so it is not used as a gate (`promiseGate: false`).
 * These are gated by the caller on actual affliction instead.
 */
export const ADVERSE_EVENTS: ReadonlySet<LifeEventKey> = new Set<LifeEventKey>([
  "illness",
  "accident",
  "litigation",
  "divorce",
  "breakup",
  "jobLoss",
]);

/** The layers a timing context is built from; missing ones are computed. */
export interface EventLayers {
  chart: ChartData;
  dashaTree: DashaPeriod[] | null;
  ayanamsha: AyanamshaId;
  av: AshtakavargaResult | null;
  now: Date;
  shadbala?: ShadbalaSet | null;
  bhavaBala?: BhavaBala[] | null;
  strengths?: Partial<Record<PlanetId, PlanetStrength>>;
  vargas?: VargaSet | null;
}

interface CacheEntry {
  tree: DashaPeriod[];
  ayanamsha: AyanamshaId;
  nowMs: number;
  av: AshtakavargaResult | null;
  ctx: TimingContext | null;
}

// Keyed by chart object: the four ingress scans are the expensive part and
// every card on the Interpretation tab asks for the same chart.
const contextCache = new WeakMap<ChartData, CacheEntry>();

/**
 * One timing context per (chart, tree, ayanamsha, now), shared by every
 * caller. Layers the caller does not pass are computed here — undefined means
 * "compute it", null means "known to be unavailable".
 */
export function timingContextFor(l: EventLayers): TimingContext | null {
  const { chart, dashaTree } = l;
  if (!dashaTree || !chart.birthUtc) return null;
  const hit = contextCache.get(chart);
  if (
    hit &&
    hit.tree === dashaTree &&
    hit.ayanamsha === l.ayanamsha &&
    hit.nowMs === l.now.getTime() &&
    hit.av === l.av
  ) {
    return hit.ctx;
  }
  const shadbala = l.shadbala === undefined ? safe(() => computeShadbala(chart)) : l.shadbala;
  const bhavaBala =
    l.bhavaBala === undefined ? (shadbala ? safe(() => computeBhavaBala(chart, shadbala)) : null) : l.bhavaBala;
  const ctx = buildTimingContext({
    chart,
    tree: dashaTree,
    ayanamsha: l.ayanamsha,
    av: l.av,
    shadbala,
    bhavaBala,
    strengths: l.strengths ?? allStrengths(chart, l.av),
    vargas: l.vargas === undefined ? computeVargaSet(chart) : l.vargas,
    now: l.now,
  });
  contextCache.set(chart, { tree: dashaTree, ayanamsha: l.ayanamsha, nowMs: l.now.getTime(), av: l.av, ctx });
  return ctx;
}

function safe<T>(f: () => T): T | null {
  try {
    return f();
  } catch {
    return null;
  }
}

/**
 * Turn a catalogue entry into the engine's spec.
 *
 * `resolveHouses` collapses the Bhavat Bhavam references to plain house
 * numbers here rather than in the engine, so the engine never has to know that
 * "the 12th from the 10th" and "the 9th" are the same thing — and the
 * reasoning panel can still print the unresolved form from the rule.
 */
export function eventSpec(
  def: LifeEventDef,
  ctx: TimingContext,
  jaimini: JaiminiInfo | null
): EventTimingSpec {
  const rule = def.rule;
  const karakas: PlanetId[] = [
    ...rule.karakas,
    ...(ctx.gender === "female" ? rule.karakasFemale ?? [] : []),
  ];

  // Jaimini padas as extra double-transit targets, where the tradition names
  // one for the theme: the Upapada for union, the Arudha Lagna for standing.
  // The chara karakas join the naisargika ones the same way: the Darakaraka
  // signifies the spouse, the Amatyakaraka the career.
  const extraSigns: number[] = [];
  if (jaimini) {
    if (def.category === "relationships") extraSigns.push(jaimini.upapada);
    if (def.category === "career" || def.key === "wealthPeak") extraSigns.push(jaimini.arudhaLagna);
    if (def.category === "spiritual") extraSigns.push(jaimini.karakamsa);
    if (def.key === "marriage" || def.key === "remarriage") karakas.push(jaimini.karakas.DK);
    if (def.category === "career" && !ADVERSE_EVENTS.has(def.key)) karakas.push(jaimini.karakas.AmK);
  }

  return {
    primaryHouses: resolveHouses(rule.primaryHouses),
    supportingHouses: resolveHouses(rule.supportingHouses),
    negatingHouses: resolveHouses(rule.negatingHouses),
    karakas: [...new Set(karakas)],
    rule,
    extraSigns,
    saturnStance: rule.transit.sadeSati,
    nodeContact: rule.transit.nodeContact,
    agePriorAt: def.band
      ? (t: number) => agePrior(def.band!, ageAt(ctx.birthUtc, new Date(t)))
      : undefined,
    maxWindows: def.maxWindows ?? 5,
    minScore: def.minScore,
    promiseGate: !ADVERSE_EVENTS.has(def.key),
  };
}

/** The scan range for one event: its age band, clipped to the context's span. */
export function eventRange(def: LifeEventDef, ctx: TimingContext): { from: Date; to: Date } {
  if (!def.band) return { from: ctx.from, to: ctx.to };
  const from = dateAtAge(ctx.birthUtc, def.band.start);
  const to = dateAtAge(ctx.birthUtc, def.band.end);
  return {
    from: from > ctx.from ? from : ctx.from,
    to: to < ctx.to ? to : ctx.to,
  };
}

export interface EventScan {
  def: LifeEventDef;
  spec: EventTimingSpec;
  promise: NatalPromise;
  windows: EventWindow[];
}

/** Scan one catalogue event (optionally with a spec override) over its band. */
export function scanEvent(
  ctx: TimingContext,
  defOrKey: LifeEventDef | LifeEventKey,
  jaimini: JaiminiInfo | null,
  override: Partial<EventTimingSpec> = {},
  /** Only scan from this date on (e.g. divorce only after a marriage window). */
  after?: Date
): EventScan {
  const def = typeof defOrKey === "string" ? LIFE_EVENT_BY_KEY[defOrKey] : defOrKey;
  const spec = { ...eventSpec(def, ctx, jaimini), ...override };
  const promise = natalPromise(ctx, spec);
  const range = eventRange(def, ctx);
  if (after && after > range.from) range.from = after;
  const windows =
    range.to > range.from && spec.maxWindows !== 0
      ? findEventWindows({ ...ctx, from: range.from, to: range.to }, spec, promise)
      : [];
  return { def, spec, promise, windows };
}

export function gradeOf(score: number): TimingWindow["grade"] {
  return score >= 68 ? "strong" : score >= 50 ? "moderate" : "weak";
}

/** Short label for a background-tier period, shared by every renderer. */
export const BACKGROUND_LABEL = "Background";
export const BACKGROUND_EXPLAINER =
  "A background period leans toward this theme, but the chart's promise, the dasha and the Jupiter–Saturn transit do not all agree on it — read it as a supporting stretch, not as the time of the event.";

/**
 * The engine's `EventWindow` dressed as the display `TimingWindow`.
 *
 * A background-tier period never grades "strong": its score can be high on
 * dasha and age alone, and a "strong" pill beside "background" contradicts
 * itself.
 */
export function eventToTimingWindow(w: EventWindow, birthUtc: Date, group?: string, labelSuffix = ""): TimingWindow {
  const background = w.tier === "background";
  const grade = (score: number): TimingWindow["grade"] => {
    const g = gradeOf(score);
    return background && g === "strong" ? "moderate" : g;
  };
  const subWindows: TimingWindow[] = [];
  if (w.peak) {
    subWindows.push({
      label: w.peak.label,
      start: w.peak.start,
      end: w.peak.end,
      grade: grade(w.score),
      confidence: Math.min(w.confidence + 5, 90),
      reasons: [
        "The tightest stretch inside this window — where the Pratyantardasha lord signifies the same houses as the period around it",
      ],
      ageRange: { from: ageYearsAt(birthUtc, w.peak.start), to: ageYearsAt(birthUtc, w.peak.end) },
      phase: w.peak.end <= w.start ? "past" : w.phase,
      tier: w.tier,
    });
  }
  for (const c of w.contacts.slice(0, 3)) {
    subWindows.push({
      label: `${PLANET_NAMES[c.id]} transits ${SIGNS[c.sign]} — over ${c.note || `the ${ordinal(c.houseFromLagna)} from your Lagna`}`,
      start: c.start,
      end: c.end,
      grade: "moderate",
      confidence: w.confidence,
      reasons: [
        "A slow graha standing on the houses, lords or karakas of this event is the classical trigger inside a period — the months where a window tends to actually deliver",
      ],
      ageRange: { from: ageYearsAt(birthUtc, c.start), to: ageYearsAt(birthUtc, c.end) },
      phase: w.phase,
      tier: w.tier,
    });
  }

  return {
    label: `${PLANET_NAMES[w.dasha.maha]}–${PLANET_NAMES[w.dasha.antar]} period${labelSuffix}`,
    start: w.start,
    end: w.end,
    grade: grade(w.score),
    confidence: w.confidence,
    reasons: [
      ...(background ? [BACKGROUND_EXPLAINER] : []),
      ...w.reasons.slice(0, 3).map((r) => r.text),
    ],
    ageRange: { from: ageYearsAt(birthUtc, w.start), to: ageYearsAt(birthUtc, w.end) },
    phase: w.phase,
    group,
    subWindows: subWindows.sort((a, b) => a.start.getTime() - b.start.getTime()),
    confirmedBy: w.confirmedBy,
    tier: w.tier,
  };
}

/**
 * Merge several scans' windows into one list: window tier first, then score,
 * at most `max`, then chronological — the same ordering the engine uses.
 */
export function mergeWindows(lists: { w: EventWindow; suffix: string }[][], max: number): { w: EventWindow; suffix: string }[] {
  const all = lists.flat();
  const seen = new Set<number>();
  const unique = all
    .sort((a, b) => (a.w.tier === b.w.tier ? 0 : a.w.tier === "window" ? -1 : 1) || b.w.score - a.w.score)
    .filter((x) => {
      const k = x.w.start.getTime();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  return unique.slice(0, max).sort((a, b) => a.w.start.getTime() - b.w.start.getTime());
}
