import { NAKSHATRA_LORDS, SIGN_LORDS } from "@/utils/astrology/constants";
import { gastDegrees, trueObliquity } from "@/utils/astrology/ephemeris";
import { DEG, norm360 } from "@/utils/astrology/math";
import type { PlanetId } from "@/utils/astrology/types";
import { planet, type ReadingContext } from "./context";

/**
 * KP (Krishnamurti Paddhati) cuspal sub-lord, the Gate 4.11 tie-breaker.
 *
 * KP reads Placidus cusps, so they are computed here from the birth instant
 * and coordinates (the chart's own bhava frame is Sripati). Each nakshatra is
 * cut into nine subs in Vimshottari proportion starting from its own lord; the
 * sub-lord of a cusp says yes when it signifies the houses that fulfil the
 * matter more than the houses that deny it. Significators follow the KP
 * order: houses occupied and owned by the sub-lord's star lord, then houses
 * occupied and owned by the sub-lord itself.
 *
 * Used only on an exact birth time: a sub spans well under a degree, about
 * four minutes of clock time on the Lagna.
 */

const DASHA_ORDER: PlanetId[] = ["Ke", "Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me"];
const DASHA_YEARS: Record<string, number> = { Ke: 7, Ve: 20, Su: 6, Mo: 10, Ma: 7, Ra: 18, Ju: 16, Sa: 19, Me: 17 };
const NAK = 360 / 27;

/** Favourable and denying houses for each topic house (standard KP groupings). */
const KP_HOUSES: Record<number, { yes: number[]; no: number[] }> = {
  1: { yes: [1, 5, 11], no: [6, 8, 12] },
  2: { yes: [2, 6, 11], no: [5, 8, 12] },
  3: { yes: [3, 11], no: [4, 8, 12] },
  4: { yes: [4, 9, 11], no: [3, 8, 12] },
  5: { yes: [2, 5, 11], no: [1, 4, 10] },
  7: { yes: [2, 7, 11], no: [1, 6, 10] },
  9: { yes: [9, 11, 5], no: [8, 10, 12] },
  10: { yes: [2, 6, 10, 11], no: [5, 8, 12] },
  12: { yes: [3, 9, 12], no: [2, 4, 11] },
};

/** Placidus cusps (sidereal, 12 longitudes), or null at polar latitudes. */
export function placidusCusps(rc: ReadingContext): number[] | null {
  const { birthUtc, lat, lon, mc, ascendant } = rc.chart;
  if (!birthUtc || lat === undefined || lon === undefined || mc === undefined || Math.abs(lat) > 66) return null;
  const ayan = rc.chart.meta.ayanamshaValue;
  const ramc = norm360(gastDegrees(birthUtc) + lon);
  const e = trueObliquity(birthUtc) * DEG;
  const phi = lat * DEG;
  const fromRa = (ra: number) => norm360(Math.atan2(Math.sin(ra * DEG), Math.cos(ra * DEG) * Math.cos(e)) / DEG);
  const solve = (f: number, above: boolean): number => {
    let lam = fromRa(norm360(ramc + (above ? f * 90 : 180 - f * 90)));
    for (let i = 0; i < 30; i++) {
      const dec = Math.asin(Math.sin(e) * Math.sin(lam * DEG));
      const x = Math.tan(phi) * Math.tan(dec);
      if (Math.abs(x) >= 1) return NaN;
      const ad = Math.asin(x) / DEG;
      const ra = above ? ramc + f * (90 + ad) : ramc + 180 - f * (90 - ad);
      const next = fromRa(norm360(ra));
      if (Math.abs(norm360(next - lam + 180) - 180) < 1e-6) return next;
      lam = next;
    }
    return lam;
  };
  const trop11 = solve(1 / 3, true);
  const trop12 = solve(2 / 3, true);
  const trop2 = solve(2 / 3, false);
  const trop3 = solve(1 / 3, false);
  if ([trop11, trop12, trop2, trop3].some(Number.isNaN)) return null;
  const sid = (x: number) => norm360(x - ayan);
  const c1 = ascendant.longitude;
  const c10 = mc;
  const c11 = sid(trop11);
  const c12 = sid(trop12);
  const c2 = sid(trop2);
  const c3 = sid(trop3);
  return [c1, c2, c3, norm360(c10 + 180), norm360(c11 + 180), norm360(c12 + 180), norm360(c1 + 180), norm360(c2 + 180), norm360(c3 + 180), c10, c11, c12];
}

export function subLordOf(longitude: number): { star: PlanetId; sub: PlanetId } {
  const lon = norm360(longitude);
  const idx = Math.floor(lon / NAK);
  const star = NAKSHATRA_LORDS[idx];
  let into = lon - idx * NAK;
  let k = DASHA_ORDER.indexOf(star);
  for (let i = 0; i < 9; i++) {
    const lord = DASHA_ORDER[(k + i) % 9];
    const span = (NAK * DASHA_YEARS[lord]) / 120;
    if (into < span) return { star, sub: lord };
    into -= span;
  }
  k = (k + 8) % 9;
  return { star, sub: DASHA_ORDER[k] };
}

function houseOfLon(cusps: number[], lon: number): number {
  for (let h = 0; h < 12; h++) {
    const a = cusps[h];
    const b = cusps[(h + 1) % 12];
    const span = norm360(b - a);
    if (norm360(lon - a) < span) return h + 1;
  }
  return 1;
}

function signified(rc: ReadingContext, cusps: number[], id: PlanetId): Set<number> {
  const out = new Set<number>();
  const add = (p: PlanetId) => {
    const pos = planet(rc, p);
    if (pos) out.add(houseOfLon(cusps, pos.longitude));
    if (p === "Ra" || p === "Ke") {
      if (pos) for (const h of houseOwnedOnCusps(cusps, SIGN_LORDS[pos.sign])) out.add(h);
    } else for (const h of houseOwnedOnCusps(cusps, p)) out.add(h);
  };
  const pos = planet(rc, id);
  if (pos) add(NAKSHATRA_LORDS[Math.floor(norm360(pos.longitude) / NAK) % 27]);
  add(id);
  return out;
}

function houseOwnedOnCusps(cusps: number[], id: PlanetId): number[] {
  return cusps.map((c, i) => (SIGN_LORDS[Math.floor(norm360(c) / 30)] === id ? i + 1 : 0)).filter(Boolean);
}

export interface KpVerdict {
  subLord: PlanetId;
  houses: number[];
  /** True = favours, false = denies, null = no KP grouping for this house or a tie. */
  yes: boolean | null;
}

export function kpVerdict(rc: ReadingContext, house: number): KpVerdict | null {
  const cusps = placidusCusps(rc);
  const group = KP_HOUSES[house];
  if (!cusps || !group) return null;
  const { sub } = subLordOf(cusps[house - 1]);
  const hs = [...signified(rc, cusps, sub)].sort((a, b) => a - b);
  const y = hs.filter((h) => group.yes.includes(h)).length;
  const n = hs.filter((h) => group.no.includes(h)).length;
  return { subLord: sub, houses: hs, yes: y === n ? null : y > n && hs.some((h) => group.yes.includes(h)) };
}
