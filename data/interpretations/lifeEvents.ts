import { ageAt, ageYearsAt } from "@/utils/astrology/ageBands";
import type { AshtakavargaResult } from "@/utils/astrology/ashtakavarga";
import { PLANET_NAMES, SIGNS } from "@/utils/astrology/constants";
import {
  buildTimingContext,
  type EventTimingSpec,
  type EventWindow,
  type NatalPromise,
} from "@/utils/astrology/eventTiming";
import { SATURN_STANCE_TEXT } from "@/utils/astrology/gochara";
import { ordinal } from "@/utils/astrology/format";
import type { JaiminiInfo } from "@/utils/astrology/jaimini";
import type { BhavaBala, ShadbalaSet } from "@/utils/astrology/shadbala";
import type { PlanetStrength } from "@/utils/astrology/strength";
import type { AyanamshaId, ChartData, DashaPeriod, PlanetId } from "@/utils/astrology/types";
import { computeVargaSet, type VargaSet } from "@/utils/astrology/varga";
import { detectYogas } from "@/utils/astrology/yogas";
import { adversityGates } from "./eventGates";
import { eventToTimingWindow, scanEvent } from "./eventWindows";
import { buildReadingContext, type ReadingContext } from "./reading/context";
import {
  CATEGORY_ORDER,
  LIFE_EVENTS,
  type LifeEventCategory,
  type LifeEventDef,
  type LifeEventKey,
} from "./lifeEventRules";
import { plain, verdictOf, type Evidence, type TimingWindow, type Verdict } from "./report";

/**
 * The Life Events timeline: every event in the catalogue, scanned across the
 * native's life, returned chronologically with the reasoning that produced it.
 *
 * This module is the seam between the timing engine (`utils/astrology/
 * eventTiming.ts`, which knows arithmetic and no prose) and the panel (which
 * knows layout and no astrology). It walks `LIFE_EVENTS`, turns each entry's
 * classical rule into an `EventTimingSpec`, runs the engine, and dresses the
 * windows in the display shapes the Interpretation tab already uses —
 * `TimingWindow`, `Evidence`, `Verdict` — so the timeline can render through
 * the existing `WhyList` / `ConfidenceBadge` / `TimingWindows` vocabulary
 * rather than inventing a second one.
 *
 * Pure function of (chart, tree, ayanamsha, precomputed strengths, now). One
 * shared `TimingContext` carries the four slow-graha ingress scans for all
 * twenty-five events, so the whole timeline costs roughly what a single event
 * would cost computed naively.
 */

export interface EventReasoning {
  /** One sentence naming the combination, for the collapsed row. */
  headline: string;
  dashaLabel: string;
  mahaClaims: string[];
  antarClaims: string[];
  /** The natal-promise limb: does the chart hold this event at all? */
  promiseScore: number;
  promiseVerdict: Verdict;
  promiseEvidence: Evidence[];
  /** Guru–Shani coverage as a percentage of the window. */
  doubleTransitPct: number;
  contactLines: string[];
  gocharaLines: string[];
  saturnLine: string | null;
  ageLine: string | null;
  /** Every weighted contribution to the score, strongest first. */
  weighted: Evidence[];
  /** The classical rule this window was read from. */
  doctrine: string;
  /** Houses actually consulted, for the audit line. */
  houses: { primary: number[]; supporting: number[]; negating: number[] };
  karakas: PlanetId[];
}

export interface LifeEventOccurrence {
  /** Stable identity for React keys and filter state. */
  id: string;
  key: LifeEventKey;
  category: LifeEventCategory;
  label: string;
  blurb: string;
  window: TimingWindow;
  score: number;
  reasoning: EventReasoning;
}

/** A Mahadasha spanning part of the life, with the events that fall inside it. */
export interface DashaGroup {
  lord: PlanetId;
  start: Date;
  end: Date;
  ageFrom: number;
  ageTo: number;
  phase: "past" | "current" | "future";
  eventIds: string[];
}

export interface EventPromiseSummary {
  key: LifeEventKey;
  label: string;
  category: LifeEventCategory;
  score: number;
  verdict: Verdict;
  /** Null when the chart raises no specific objection. */
  weakness: string | null;
  /** True when the scan produced no window above the event's floor. */
  silent: boolean;
}

export interface LifeEventTimeline {
  entries: LifeEventOccurrence[];
  groups: DashaGroup[];
  promises: EventPromiseSummary[];
  /** Categories that actually produced at least one entry. */
  categories: LifeEventCategory[];
  hasDasha: boolean;
  currentAge: number | null;
  span: { from: Date; to: Date } | null;
  caveats: string[];
}

const EMPTY: LifeEventTimeline = {
  entries: [],
  groups: [],
  promises: [],
  categories: [],
  hasDasha: false,
  currentAge: null,
  span: null,
  caveats: [],
};

const fmtMonth = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });

function toWindow(def: LifeEventDef, w: EventWindow, birthUtc: Date): TimingWindow {
  return eventToTimingWindow(w, birthUtc, def.label);
}

function buildReasoning(
  def: LifeEventDef,
  spec: EventTimingSpec,
  w: EventWindow,
  promise: NatalPromise
): EventReasoning {
  const maha = PLANET_NAMES[w.dasha.maha];
  const antar = PLANET_NAMES[w.dasha.antar];

  const trigger =
    w.doubleTransit > 0.25
      ? `with Jupiter and Saturn jointly on the ${spec.primaryHouses.map(ordinal).join(" and ")}`
      : w.contacts.length
        ? `with ${PLANET_NAMES[w.contacts[0].id]} transiting the ${ordinal(w.contacts[0].houseFromLagna)}`
        : "on the strength of the period alone";

  const headline = `${maha}–${antar} ${trigger}.`;

  const ageLine =
    w.agePrior === undefined
      ? null
      : w.agePrior >= 0.85
        ? "These are the years this event most commonly occurs in."
        : w.agePrior < 0.4
          ? "This sits at the edge of the usual age range, so the chart is carrying more of the claim than the age is."
          : "This falls inside the usual age range for the event.";

  return {
    headline,
    dashaLabel: `${maha} Mahadasha · ${antar} Antardasha`,
    mahaClaims: w.mahaClaims,
    antarClaims: w.antarClaims,
    promiseScore: promise.score,
    promiseVerdict: verdictOf(promise.score),
    promiseEvidence: promise.evidence.slice(0, 8).map((e) => ({ text: e.text, weight: e.weight })),
    doubleTransitPct: Math.round(w.doubleTransit * 100),
    contactLines: w.contacts.map(
      (c) =>
        `${fmtMonth(c.start)} → ${fmtMonth(c.end)}: ${PLANET_NAMES[c.id]} in ${SIGNS[c.sign]} — over ${c.note} (${ordinal(c.houseFromLagna)} from Lagna, ${ordinal(c.houseFromMoon)} from Moon)`
    ),
    gocharaLines: w.gocharaText,
    saturnLine: w.saturn ? SATURN_STANCE_TEXT[w.saturn] : null,
    ageLine,
    weighted: w.reasons.map((r) => ({ text: r.text, weight: r.weight })),
    doctrine: def.rule.doctrine,
    houses: {
      primary: spec.primaryHouses,
      supporting: spec.supportingHouses,
      negating: spec.negatingHouses,
    },
    karakas: spec.karakas,
  };
}

/**
 * The whole timeline.
 *
 * Expensive by the standards of this codebase — four ingress scans plus one
 * `planetSignification` pass per event — so callers should keep it behind a
 * lazy boundary (the panel computes it in a `useMemo` that only runs once the
 * tab is opened), exactly as the Sade Sati and rectification panels do.
 */
export function buildLifeEventTimeline(opts: {
  chart: ChartData;
  dashaTree: DashaPeriod[] | null;
  ayanamsha: AyanamshaId;
  ashtakavarga: AshtakavargaResult | null;
  shadbala: ShadbalaSet | null;
  bhavaBala: BhavaBala[] | null;
  strengths: Partial<Record<PlanetId, PlanetStrength>>;
  jaimini: JaiminiInfo | null;
  now: Date;
  /** Divisional charts for the natal-promise varga check; computed when omitted. */
  vargas?: VargaSet | null;
  /**
   * The reading context the adversity gates judge from (the same one the
   * Interpretation tab uses). Built from the other inputs when omitted.
   */
  reading?: ReadingContext | null;
}): LifeEventTimeline {
  const { chart, dashaTree, ayanamsha, now } = opts;
  const vargas = opts.vargas === undefined ? computeVargaSet(chart) : opts.vargas;

  const ctx = buildTimingContext({
    chart,
    tree: dashaTree,
    ayanamsha,
    av: opts.ashtakavarga,
    shadbala: opts.shadbala,
    bhavaBala: opts.bhavaBala,
    strengths: opts.strengths,
    vargas,
    now,
  });

  if (!ctx) {
    return {
      ...EMPTY,
      caveats: [
        "This timeline is built entirely from Vimshottari dasha periods, and a dasha needs an exact birth moment. Supply a birth date, time and place — or a birth anchor in Manual Configuration — and the whole timeline populates.",
      ],
    };
  }

  const caveats: string[] = [];
  if (!opts.shadbala) {
    caveats.push(
      `Shadbala could not be computed for this chart, so the natal-promise scores below fall back on the engine's composite planetary strength. That is a coarser measure — ${plain("Shadbala")} is what the classical rule actually asks for.`
    );
  }
  if (!opts.ashtakavarga) {
    caveats.push(
      `Ashtakavarga is unavailable for this chart, so ${plain("Sarvashtakavarga")} support is not counted in the natal promise.`
    );
  }
  if (chart.meta.bhavaMethod === "equal") {
    caveats.push(
      "This chart's quadrant geometry could not support a Sripati trisection, so an equal-house frame was used. Cusp-based readings — the nakshatra lords of the house cusps in particular — are correspondingly softer here."
    );
  }
  if (!chart.meta.gender) {
    caveats.push(
      "No gender was recorded, so the classical gender-specific karakas (Jupiter added for a woman's marriage reading) are omitted. Both readings are treated as the ungendered default."
    );
  }

  const entries: LifeEventOccurrence[] = [];
  const promises: EventPromiseSummary[] = [];

  const rc =
    opts.reading ??
    buildReadingContext({
      chart,
      ayanamsha,
      now,
      vargas,
      jaimini: opts.jaimini,
      shadbala: opts.shadbala,
      bhavaBala: opts.bhavaBala,
      av: opts.ashtakavarga,
      strengths: opts.strengths,
      yogas: detectYogas(chart),
      extended: [],
      special: null,
      dashaTree,
      confirm: null,
    });
  const gates = adversityGates(rc);
  const gateNotes: string[] = [];

  // Divorce and remarriage are only searched after the first marriage window,
  // so the scan order matters: marriage is found first.
  let firstMarriage: Date | undefined;

  for (const def of LIFE_EVENTS) {
    const gate = gates[def.key];
    let windows: EventWindow[] = [];
    let spec: EventTimingSpec;
    let promise: NatalPromise;
    const needsMarriage = def.key === "divorce" || def.key === "remarriage";
    if (gate && !gate.allowed) {
      const scan = scanEvent(ctx, def, opts.jaimini, { maxWindows: 0 });
      spec = scan.spec;
      promise = scan.promise;
      gateNotes.push(gate.why);
    } else if (needsMarriage && !firstMarriage) {
      const scan = scanEvent(ctx, def, opts.jaimini, { maxWindows: 0 });
      spec = scan.spec;
      promise = scan.promise;
    } else {
      const scan = scanEvent(
        ctx,
        def,
        opts.jaimini,
        gate?.maxWindows !== undefined ? { maxWindows: gate.maxWindows } : {},
        needsMarriage ? firstMarriage : undefined
      );
      spec = scan.spec;
      promise = scan.promise;
      windows = scan.windows;
      if (gate) gateNotes.push(gate.why);
    }
    if (def.key === "marriage" && windows.length) {
      const pick = windows.find((w) => w.tier === "window") ?? windows[0];
      firstMarriage = pick.start;
    }

    for (const w of windows) {
      entries.push({
        id: `${def.key}:${w.start.getTime()}`,
        key: def.key,
        category: def.category,
        label: def.label,
        blurb: def.blurb,
        window: toWindow(def, w, ctx.birthUtc),
        score: w.score,
        reasoning: buildReasoning(def, spec, w, promise),
      });
    }

    promises.push({
      key: def.key,
      label: def.label,
      category: def.category,
      score: promise.score,
      verdict: verdictOf(promise.score),
      weakness: promise.weakness,
      silent: windows.length === 0,
    });
  }

  entries.sort((a, b) => a.window.start.getTime() - b.window.start.getTime());

  // --- Mahadasha grouping --------------------------------------------------
  const groups: DashaGroup[] = [];
  for (const md of ctx.tree) {
    if (md.end <= ctx.from || md.start >= ctx.to) continue;
    const start = md.start > ctx.from ? md.start : ctx.from;
    const end = md.end < ctx.to ? md.end : ctx.to;
    const eventIds = entries
      .filter((e) => e.window.start < end && e.window.end > start)
      .map((e) => e.id);
    groups.push({
      lord: md.lord,
      start,
      end,
      ageFrom: ageYearsAt(ctx.birthUtc, start),
      ageTo: ageYearsAt(ctx.birthUtc, end),
      phase:
        start.getTime() > now.getTime()
          ? "future"
          : end.getTime() <= now.getTime()
            ? "past"
            : "current",
      eventIds,
    });
  }

  const categories = CATEGORY_ORDER.filter((c) => entries.some((e) => e.category === c));

  caveats.push(...gateNotes);
  const background = entries.filter((e) => e.window.tier === "background").length;
  if (background) {
    caveats.push(
      `${background} of the periods below are marked "background": the dasha leans toward the event, but the chart's promise and the Jupiter–Saturn transit do not both confirm it. Only periods where all three agree are called windows.`
    );
  }

  const silent = promises.filter((p) => p.silent);
  if (silent.length) {
    caveats.push(
      `No window cleared the reporting threshold for: ${silent.map((p) => p.label).join(", ")}. That is a statement about this chart, not a gap in the scan — the natal-promise panel still shows what the chart holds for each of them.`
    );
  }

  return {
    entries,
    groups,
    promises: promises.sort((a, b) => b.score - a.score),
    categories,
    hasDasha: true,
    currentAge: ageAt(ctx.birthUtc, now),
    span: { from: ctx.from, to: ctx.to },
    caveats,
  };
}
