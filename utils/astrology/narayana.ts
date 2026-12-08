import { isOddSign, signMobility } from "./constants";
import { rashiDrishti, resolvedLordSign } from "./jaimini";
import type { ChartData, PlanetId } from "./types";

/**
 * Narayana dasha — the principal Jaimini phalita (results) dasha, in the form
 * taught by PVR Narasimha Rao ("Vedic Astrology: An Integrated Approach",
 * Narayana dasa chapter), from Jaimini Upadesa Sutras 2.4.
 *
 * - Opening sign: the stronger of the Lagna and the 7th. Strength, in order
 *   (Jaimini's sources of strength): more planets in the sign; then more of
 *   Jupiter, Mercury and the sign's own lord conjoining or aspecting it (rashi
 *   drishti); then more exalted planets in it; then natural strength — dual
 *   over fixed over movable; then the lord at the higher degree in its sign.
 *   A full tie keeps the Lagna.
 * - Direction: zodiacal when the opening sign is odd, reverse when even.
 *   Saturn in the opening sign makes it zodiacal regardless; Ketu there
 *   reverses whatever the parity gave. (Saturn's rule wins when both are there.)
 * - Order by the opening sign's nature: movable — consecutive signs; fixed —
 *   every sixth sign (1, 6, 11, 4, 9, 2, 7, 12, 5, 10, 3, 8); dual — the
 *   kendras first (1, 4, 7, 10, 2, 5, 8, 11, 3, 6, 9, 12); in the direction
 *   found above.
 * - Years: count from the dasha sign to its lord, forward for an odd sign and
 *   backward for an even one, and subtract one; a lord in its own sign gives
 *   12. Exalted lord +1, debilitated −1. Scorpio and Aquarius use the Jaimini
 *   co-lord resolution in `jaimini.ts`, shared with Chara dasha.
 * - Second cycle: the same order, each sign 12 minus its first-cycle years.
 *
 * Antardashas are not computed: authorities differ on where they start.
 * This is a second Jaimini sign dasha beside K.N. Rao's Chara dasha
 * (`charaDasha.ts`); the two differ in where they start, in how they order
 * fixed and dual signs, and in the odd/even (not savya/apasavya) count.
 */

const YEAR_MS = 365.25 * 86400000;

export interface NarayanaPeriod {
  sign: number;
  lord: PlanetId;
  years: number;
  cycle: 1 | 2;
  start: Date;
  end: Date;
}

export interface NarayanaInfo {
  periods: NarayanaPeriod[];
  /** The opening sign and why it won. */
  opening: { sign: number; over: number; reason: string };
  forward: boolean;
  directionReason: string;
}

const occupants = (chart: ChartData, sign: number) => chart.planets.filter((p) => p.sign === sign);

/** Strength keys for comparing two signs, most decisive first. */
function strengthKeys(chart: ChartData, sign: number): { keys: number[]; labels: string[] } {
  const occ = occupants(chart, sign);
  const { lord } = resolvedLordSign(chart, sign);
  const influencers = new Set<PlanetId>();
  for (const id of ["Ju", "Me", lord] as PlanetId[]) {
    const p = chart.planets.find((q) => q.id === id);
    if (p && (p.sign === sign || rashiDrishti(p.sign).includes(sign))) influencers.add(id);
  }
  const exalted = occ.filter((p) => p.dignity === "exalted").length;
  const m = signMobility(sign);
  const nature = m === "dual" ? 3 : m === "fixed" ? 2 : 1;
  const lordDeg = chart.planets.find((q) => q.id === lord)?.degInSign ?? 0;
  return {
    keys: [occ.length, influencers.size, exalted, nature, lordDeg],
    labels: ["more planets in it", "more of Jupiter, Mercury and its lord joining or aspecting it", "more exalted planets", "its nature (dual > fixed > movable)", "its lord at a higher degree"],
  };
}

function stronger(chart: ChartData, a: number, b: number): { sign: number; over: number; reason: string } {
  const ka = strengthKeys(chart, a);
  const kb = strengthKeys(chart, b);
  for (let i = 0; i < ka.keys.length; i++) {
    if (ka.keys[i] !== kb.keys[i]) {
      const winA = ka.keys[i] > kb.keys[i];
      return { sign: winA ? a : b, over: winA ? b : a, reason: ka.labels[i] };
    }
  }
  return { sign: a, over: b, reason: "a full tie, which keeps the Lagna" };
}

/** First-cycle years for a sign under the Narayana count. */
export function narayanaYears(chart: ChartData, sign: number): { lord: PlanetId; years: number } {
  const { lord, sign: lordSign } = resolvedLordSign(chart, sign);
  const count = isOddSign(sign) ? ((lordSign - sign + 12) % 12) + 1 : ((sign - lordSign + 12) % 12) + 1;
  if (count === 1) return { lord, years: 12 };
  let years = count - 1;
  const dignity = chart.planets.find((p) => p.id === lord)?.dignity;
  if (dignity === "exalted") years += 1;
  if (dignity === "debilitated") years -= 1;
  return { lord, years: Math.max(0, years) };
}

const FIXED_STEPS = [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7];
const DUAL_STEPS = [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11];

export function narayanaDasha(chart: ChartData, birthUtc: Date, spanYears = 120): NarayanaInfo {
  const lagna = chart.ascendant.sign;
  const opening = stronger(chart, lagna, (lagna + 6) % 12);
  const start = opening.sign;
  const occ = occupants(chart, start).map((p) => p.id);
  let forward = isOddSign(start);
  let directionReason = `${forward ? "odd" : "even"} opening sign`;
  if (occ.includes("Sa")) { forward = true; directionReason = "Saturn in the opening sign"; }
  else if (occ.includes("Ke")) { forward = !forward; directionReason = `Ketu in the opening sign reverses the ${isOddSign(start) ? "odd" : "even"}-sign direction`; }

  const m = signMobility(start);
  const steps = m === "movable" ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : m === "fixed" ? FIXED_STEPS : DUAL_STEPS;
  const order = steps.map((k) => (start + (forward ? k : 12 - k)) % 12);
  const first = order.map((sign) => ({ sign, ...narayanaYears(chart, sign) }));

  const horizon = birthUtc.getTime() + spanYears * YEAR_MS;
  const periods: NarayanaPeriod[] = [];
  let t = birthUtc.getTime();
  outer: for (const cycle of [1, 2] as const) {
    for (const f of first) {
      if (t >= horizon) break outer;
      const years = cycle === 1 ? f.years : 12 - f.years;
      if (years <= 0) continue;
      const ms = years * YEAR_MS;
      periods.push({ sign: f.sign, lord: f.lord, years, cycle, start: new Date(t), end: new Date(t + ms) });
      t += ms;
    }
  }
  return { periods, opening, forward, directionReason };
}
