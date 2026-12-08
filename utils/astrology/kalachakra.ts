import { norm360 } from "./math";

/**
 * Kalachakra dasha (BPHS) — the nakshatra-pada sign dasha.
 *
 * Each of the 108 padas owns a run of nine signs (its "dasha rashis") and a
 * total span, the paramayus. Every sign's period is fixed by its lord:
 * Aries/Scorpio 7, Taurus/Libra 16, Gemini/Virgo 9, Cancer 21, Leo 5,
 * Sagittarius/Pisces 10, Capricorn/Aquarius 4 years.
 *
 * The nakshatras fall in triads that alternate Savya (direct) and Apasavya
 * (reverse): Ashwini–Krittika savya, Rohini–Ardra apasavya, Punarvasu–Ashlesha
 * savya, and so on to Purva Bhadrapada–Revati savya. Within a savya triad the
 * first and third nakshatras share one table (pattern A, the Ashwini table)
 * and the middle one another (pattern B, the Bharani table). The apasavya
 * triads are the mirror image: Rohini and Ardra take B read backwards
 * (Rohini pada 1 = Bharani pada 4 reversed), Mrigashira takes A backwards.
 * The four paramayus of a savya nakshatra are 100, 85, 83 and 86 years; the
 * mirror gives 86, 83, 85, 100. The harness re-adds every pada's nine sign
 * years against these totals.
 *
 * Balance: the Moon's elapsed fraction of its pada × that pada's paramayus is
 * the time already run; the dasha opens in whichever of the nine signs that
 * lands in. After the ninth sign the dasha continues into the next pada's
 * run — the progression most software uses; some authors restart instead.
 *
 * Gati (the named leaps between consecutive dasha signs) are labelled, since
 * the texts read results from them; see `gati`. Antardashas, and the Deha/Jeeva readings, are not computed:
 * their rules differ between authorities.
 */

export const KALACHAKRA_SIGN_YEARS = [7, 16, 9, 21, 5, 9, 16, 7, 10, 4, 4, 10];

// Sign indices: Ar 0 … Pi 11.
const Ar = 0, Ta = 1, Ge = 2, Cn = 3, Le = 4, Vi = 5, Li = 6, Sc = 7, Sg = 8, Cp = 9, Aq = 10, Pi = 11;

/** Savya pattern A (Ashwini, Krittika, Punarvasu, …): padas 1–4. */
const A: number[][] = [
  [Ar, Ta, Ge, Cn, Le, Vi, Li, Sc, Sg],
  [Cp, Aq, Pi, Sc, Li, Vi, Cn, Le, Ge],
  [Ta, Ar, Pi, Aq, Cp, Sg, Ar, Ta, Ge],
  [Cn, Le, Vi, Li, Sc, Sg, Cp, Aq, Pi],
];
/** Savya pattern B (Bharani, Pushya, Chitra, …): padas 1–4. */
const B: number[][] = [
  [Sc, Li, Vi, Cn, Le, Ge, Ta, Ar, Pi],
  [Aq, Cp, Sg, Ar, Ta, Ge, Cn, Le, Vi],
  [Li, Sc, Sg, Cp, Aq, Pi, Sc, Li, Vi],
  [Cn, Le, Ge, Ta, Ar, Pi, Aq, Cp, Sg],
];
/** Apasavya mirror: pada k is pada (5−k) of the savya pattern, read backwards. */
const mirror = (p: number[][]): number[][] => [3, 2, 1, 0].map((k) => [...p[k]].reverse());
const RA = mirror(B); // Rohini, Ardra, Magha, …
const MA = mirror(A); // Mrigashira, Purva Phalguni, …

export const PARAMAYUS_SAVYA = [100, 85, 83, 86];

/** The nine dasha signs of a pada (nakshatra 0–26, pada 0–3). */
export function kalachakraPadaSigns(nakshatra: number, pada: number): number[] {
  const triad = Math.floor(nakshatra / 3);
  const pos = nakshatra % 3;
  const savya = triad % 2 === 0;
  const table = savya ? (pos === 1 ? B : A) : (pos === 1 ? MA : RA);
  return table[pada];
}

export function isSavyaNakshatra(nakshatra: number): boolean {
  return Math.floor(nakshatra / 3) % 2 === 0;
}

export function paramayus(signs: number[]): number {
  return signs.reduce((t, s) => t + KALACHAKRA_SIGN_YEARS[s], 0);
}

export type Gati = "Manduka" | "Markati" | "Simhavalokana" | null;

/**
 * The named leaps (BPHS), listed for the savya direction: Manduka (frog) —
 * Virgo→Cancer and Leo→Gemini; Markati (monkey) — Leo→Cancer; Simhavalokana
 * (lion's glance) — Pisces→Scorpio and Sagittarius→Aries. In an apasavya run
 * the same pairs occur reversed. Every other change of sign, including the
 * backward runs inside a pada's table, is the ordinary course of the cycle.
 */
const GATI_SAVYA: [number, number, Exclude<Gati, null>][] = [
  [Vi, Cn, "Manduka"], [Le, Ge, "Manduka"], [Le, Cn, "Markati"], [Pi, Sc, "Simhavalokana"], [Sg, Ar, "Simhavalokana"],
];

export function gati(from: number, to: number, savya: boolean): Gati {
  for (const [a, b, g] of GATI_SAVYA) {
    if (savya ? from === a && to === b : from === b && to === a) return g;
  }
  return null;
}

export interface KalachakraPeriod {
  sign: number;
  years: number;
  start: Date;
  end: Date;
  /** Nakshatra (0–26) and pada (0–3) whose run this sign belongs to. */
  nakshatra: number;
  pada: number;
  savya: boolean;
  /** The leap into this sign from the previous one, if any. */
  gati: Gati;
}

const YEAR_MS = 365.25 * 86400000;

export function kalachakraDasha(moonLon: number, birthUtc: Date, spanYears = 120): KalachakraPeriod[] {
  const L = norm360(moonLon);
  const padaSpan = 360 / 108;
  let padaIndex = Math.floor(L / padaSpan);
  const elapsedFrac = (L - padaIndex * padaSpan) / padaSpan;
  let signs = kalachakraPadaSigns(Math.floor(padaIndex / 4), padaIndex % 4);
  let elapsed = elapsedFrac * paramayus(signs);

  // Find the opening sign and how far into it birth falls.
  let i = 0;
  while (i < 8 && elapsed >= KALACHAKRA_SIGN_YEARS[signs[i]]) {
    elapsed -= KALACHAKRA_SIGN_YEARS[signs[i]];
    i++;
  }
  let t = birthUtc.getTime() - elapsed * YEAR_MS;
  const horizon = birthUtc.getTime() + spanYears * YEAR_MS;
  const out: KalachakraPeriod[] = [];
  let prev: { sign: number; savya: boolean } | null = null;
  while (t < horizon) {
    const nak = Math.floor(padaIndex / 4);
    const savya = isSavyaNakshatra(nak);
    for (; i < 9 && t < horizon; i++) {
      const sign = signs[i];
      const ms = KALACHAKRA_SIGN_YEARS[sign] * YEAR_MS;
      out.push({
        sign, years: KALACHAKRA_SIGN_YEARS[sign], start: new Date(t), end: new Date(t + ms),
        nakshatra: nak, pada: padaIndex % 4, savya,
        gati: prev ? gati(prev.sign, sign, prev.savya) : null,
      });
      prev = { sign, savya };
      t += ms;
    }
    padaIndex = (padaIndex + 1) % 108;
    signs = kalachakraPadaSigns(Math.floor(padaIndex / 4), padaIndex % 4);
    i = 0;
  }
  return out;
}
