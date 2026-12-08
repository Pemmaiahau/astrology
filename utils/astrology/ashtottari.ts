import { SIGN_LORDS } from "./constants";
import { norm360 } from "./math";
import type { ChartData, PlanetId } from "./types";

/**
 * Ashtottari dasha — the 108-year nakshatra dasha (BPHS).
 *
 * Eight lords, no Ketu: Sun 6, Moon 15, Mars 8, Mercury 17, Saturn 10,
 * Jupiter 19, Rahu 12, Venus 21 years. The scheme counts 28 nakshatras
 * (Abhijit included) from Ardra: four to the Sun, three to the Moon, four to
 * Mars, three to Mercury, four to Saturn, three to Jupiter, four to Rahu and
 * three to Venus.
 *
 * Abhijit is the last quarter of Uttara Ashadha plus the first 1/15 of
 * Shravana (276°40' – 280°53'20"), carved out of those two nakshatras.
 *
 * Balance at birth: each nakshatra of a lord's group carries an equal share of
 * that lord's years; the Moon's unelapsed fraction of its own nakshatra, plus
 * the shares of the nakshatras still ahead in the group, give the balance.
 * (Abhijit only matters under this per-nakshatra reading; the alternative,
 * proportional to arc over the whole group, is the minority convention.)
 *
 * Antardashas run in the same order from the Mahadasha lord, each lasting
 * MD years × AD lord's years / 108. One year is 365.25 days, as in
 * Vimshottari.
 *
 * Applicability (BPHS): Ashtottari is the dasha to use when Rahu is in a
 * kendra or trikona from the Lagna lord (Rahu not in the Lagna), or — the
 * second reading — for a day birth in Krishna paksha or a night birth in
 * Shukla paksha. Both tests are reported; the periods are computed either way.
 */

export const ASHTOTTARI_ORDER: PlanetId[] = ["Su", "Mo", "Ma", "Me", "Sa", "Ju", "Ra", "Ve"];
export const ASHTOTTARI_YEARS: Partial<Record<PlanetId, number>> = { Su: 6, Mo: 15, Ma: 8, Me: 17, Sa: 10, Ju: 19, Ra: 12, Ve: 21 };
const GROUP_SIZE: Partial<Record<PlanetId, number>> = { Su: 4, Mo: 3, Ma: 4, Me: 3, Sa: 4, Ju: 3, Ra: 4, Ve: 3 };
const YEAR_MS = 365.25 * 86400000;
const NAK = 360 / 27;

/** The 28 segments from Ardra, each with its arc and its lord. */
interface Segment { name: string; start: number; end: number; lord: PlanetId }

const SEGMENTS: Segment[] = (() => {
  const NAMES = [
    "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati",
    "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Abhijit", "Shravana", "Dhanishta",
    "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati", "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira",
  ];
  const abhijitStart = 20 * NAK + 0.75 * NAK; // 276°40'
  const abhijitEnd = 21 * NAK + NAK / 15; // 280°53'20"
  const out: Segment[] = [];
  let nak = 5; // Ardra
  for (const nm of NAMES) {
    let start: number;
    let end: number;
    if (nm === "Uttara Ashadha") { start = 20 * NAK; end = abhijitStart; }
    else if (nm === "Abhijit") { start = abhijitStart; end = abhijitEnd; }
    else if (nm === "Shravana") { start = abhijitEnd; end = 22 * NAK; }
    else { start = (nak % 27) * NAK; end = start + NAK; }
    if (nm !== "Abhijit") nak++;
    out.push({ name: nm, start, end, lord: "Su" });
  }
  // Assign lords group by group.
  let i = 0;
  for (const lord of ASHTOTTARI_ORDER) {
    for (let k = 0; k < GROUP_SIZE[lord]!; k++) out[i++].lord = lord;
  }
  return out;
})();

export interface AshtottariPeriod {
  lord: PlanetId;
  start: Date;
  end: Date;
  level: 1 | 2;
  children?: AshtottariPeriod[];
}

export interface AshtottariApplicability {
  /** Rahu in a kendra or trikona from the Lagna lord, and not in the Lagna. */
  rahuRule: boolean;
  /** Day birth in Krishna paksha, or night birth in Shukla paksha. */
  pakshaRule: boolean | null;
  detail: string;
}

/** Which of the 28 segments holds a sidereal longitude. */
export function ashtottariSegment(lon: number): { index: number; segment: Segment; elapsed: number } {
  const L = norm360(lon);
  for (let i = 0; i < SEGMENTS.length; i++) {
    const s = SEGMENTS[i];
    const inside = s.start <= s.end ? L >= s.start && L < s.end : L >= s.start || L < s.end;
    if (inside) return { index: i, segment: s, elapsed: (norm360(L - s.start)) / norm360(s.end - s.start) };
  }
  return { index: 0, segment: SEGMENTS[0], elapsed: 0 };
}

/** Balance of the opening Mahadasha at birth, in years. */
export function ashtottariBalance(moonLon: number): { lord: PlanetId; years: number } {
  const { index, segment, elapsed } = ashtottariSegment(moonLon);
  const lord = segment.lord;
  const share = ASHTOTTARI_YEARS[lord]! / GROUP_SIZE[lord]!;
  let after = 0;
  for (let i = index + 1; i < SEGMENTS.length && SEGMENTS[i].lord === lord; i++) after++;
  return { lord, years: share * (1 - elapsed) + share * after };
}

export function ashtottariDasha(moonLon: number, birthUtc: Date, spanYears = 120): AshtottariPeriod[] {
  const { lord, years } = ashtottariBalance(moonLon);
  const startIdx = ASHTOTTARI_ORDER.indexOf(lord);
  const full = ASHTOTTARI_YEARS[lord]!;
  let t = birthUtc.getTime() - (full - years) * YEAR_MS;
  const horizon = birthUtc.getTime() + spanYears * YEAR_MS;
  const out: AshtottariPeriod[] = [];
  for (let i = 0; t < horizon; i++) {
    const md = ASHTOTTARI_ORDER[(startIdx + i) % 8];
    const mdMs = ASHTOTTARI_YEARS[md]! * YEAR_MS;
    const children: AshtottariPeriod[] = [];
    let ta = t;
    for (let j = 0; j < 8; j++) {
      const ad = ASHTOTTARI_ORDER[(startIdx + i + j) % 8];
      const adMs = (mdMs * ASHTOTTARI_YEARS[ad]!) / 108;
      children.push({ lord: ad, start: new Date(ta), end: new Date(ta + adMs), level: 2 });
      ta += adMs;
    }
    out.push({ lord: md, start: new Date(t), end: new Date(t + mdMs), level: 1, children });
    t += mdMs;
  }
  return out;
}

/**
 * BPHS's two conditions for preferring Ashtottari. `isDayBirth` is null
 * when the sunrise frame is unavailable (manual charts), and the paksha rule
 * is then reported as unknown.
 */
export function ashtottariApplicability(chart: ChartData, isDayBirth: boolean | null): AshtottariApplicability {
  const lagnaLord = chart.planets.find((p) => p.id === SIGN_LORDS[chart.ascendant.sign]);
  const rahu = chart.planets.find((p) => p.id === "Ra");
  const moon = chart.planets.find((p) => p.id === "Mo");
  const sun = chart.planets.find((p) => p.id === "Su");
  let rahuRule = false;
  if (lagnaLord && rahu && rahu.house !== 1) {
    const h = ((rahu.sign - lagnaLord.sign + 12) % 12) + 1;
    rahuRule = [1, 4, 7, 10, 5, 9].includes(h);
  }
  let pakshaRule: boolean | null = null;
  if (moon && sun && isDayBirth !== null) {
    const waxing = norm360(moon.longitude - sun.longitude) < 180;
    pakshaRule = (isDayBirth && !waxing) || (!isDayBirth && waxing);
  }
  const parts = [
    rahuRule ? "Rahu stands in a kendra or trikona from the Lagna lord" : "Rahu is not in a kendra or trikona from the Lagna lord (or sits in the Lagna)",
    pakshaRule === null ? "the day/night and paksha test needs a birth time and place" : pakshaRule ? "the birth is a day birth in Krishna paksha or a night birth in Shukla paksha" : "the paksha test does not apply",
  ];
  return { rahuRule, pakshaRule, detail: `${parts[0]}; ${parts[1]}.` };
}

export function activeAshtottariAt(tree: AshtottariPeriod[], when: Date): { maha: AshtottariPeriod; antar: AshtottariPeriod } | null {
  const t = when.getTime();
  const maha = tree.find((p) => t >= p.start.getTime() && t < p.end.getTime());
  const antar = maha?.children?.find((p) => t >= p.start.getTime() && t < p.end.getTime());
  return maha && antar ? { maha, antar } : null;
}
