import { NAKSHATRAS, SIGN_LORDS } from "./constants";
import { maitriPoints, moonPoint, NAK_GANA, NAK_YONI, YONI_TABLE } from "./ashtakoota";

/**
 * Dashakoota — the ten poruthams of South Indian matching, counted from the
 * bride's star to the groom's. Several rules differ between schools; the
 * common Tamil forms are used and each porutham says when a school differs.
 */

export interface Porutham {
  key: "dina" | "gana" | "mahendra" | "streeDeergha" | "yoni" | "rasi" | "rasyadhipati" | "vasya" | "rajju" | "vedha";
  name: string;
  /** "match", "fail", or "school" when the result depends on the school. */
  result: "match" | "fail" | "school";
  note: string;
}

/** Rajju body part by nakshatra: Pada, Kati (Uru), Nabhi, Kantha, Shiro — 1,2,3,4,5,4,3,2,1 repeating from Ashwini. */
export const RAJJU_NAMES = ["Pada (feet)", "Kati/Uru (waist)", "Nabhi (navel)", "Kantha (neck)", "Shiro (head)"];
export const rajjuOf = (nak: number) => [0, 1, 2, 3, 4, 3, 2, 1, 0][nak % 9];
const RAJJU_MEANING = [
  "travel and unsettled living",
  "finances",
  "children",
  "the wife's wellbeing",
  "the husband's wellbeing",
];

/** Vedha (mutually obstructing) nakshatra pairs. Mrigashira, Chitra and Dhanishta obstruct one another. */
const VEDHA_PAIRS: [number, number][] = [
  [0, 17], [1, 16], [2, 15], [3, 14], [5, 21], [6, 20], [7, 19], [8, 18], [9, 26], [10, 25], [11, 24], [12, 23],
  [4, 13], [4, 22], [13, 22],
];

/** Sign vasya (South Indian list): the signs each sign holds under its influence. */
const SIGN_VASYA: number[][] = [
  [4, 7], [3, 6], [5], [7, 8], [6], [11, 2], [5, 9], [3], [11], [0, 10], [0], [9],
];

export function dashakoota(groomMoonLon: number, brideMoonLon: number): Porutham[] {
  const g = moonPoint(groomMoonLon);
  const b = moonPoint(brideMoonLon);
  const n = ((g.nakshatra - b.nakshatra + 27) % 27) + 1; // groom's star counted from the bride's
  const out: Porutham[] = [];

  const r9 = n % 9;
  out.push({
    key: "dina", name: "Dina",
    result: r9 === 1 ? "school" : [0, 2, 4, 6, 8].includes(r9) ? "match" : "fail",
    note: r9 === 1 ? `Count ${n} falls in the Janma group; schools differ on it` : `Count ${n}`,
  });

  const gg = NAK_GANA[g.nakshatra];
  const gb = NAK_GANA[b.nakshatra];
  const ganaOk = gg === gb || (gg !== 2 && gb !== 2);
  out.push({ key: "gana", name: "Gana", result: ganaOk ? "match" : "fail", note: gg === gb ? "Same gana" : ganaOk ? "Deva and Manushya" : "Rakshasa against Deva or Manushya" });

  out.push({ key: "mahendra", name: "Mahendra", result: [4, 7, 10, 13, 16, 19, 22, 25].includes(n) ? "match" : "fail", note: `Count ${n}` });

  out.push({ key: "streeDeergha", name: "Stree-Deergha", result: n > 13 ? "match" : n >= 9 ? "school" : "fail", note: `Count ${n}${n >= 9 && n <= 13 ? " (some schools accept 9 and above)" : ""}` });

  const yp = YONI_TABLE[NAK_YONI[g.nakshatra]][NAK_YONI[b.nakshatra]];
  out.push({ key: "yoni", name: "Yoni", result: yp >= 2 ? "match" : "fail", note: yp === 0 ? "Inimical yonis" : yp >= 3 ? "Friendly yonis" : "Neutral yonis" });

  const rs = ((g.sign - b.sign + 12) % 12) + 1;
  out.push({ key: "rasi", name: "Rasi", result: rs === 1 || rs > 6 ? "match" : "fail", note: `The groom's Moon sign is ${rs === 1 ? "the same as the bride's" : `${rs}th from the bride's`}` });

  const lg = SIGN_LORDS[g.sign];
  const lb = SIGN_LORDS[b.sign];
  out.push({ key: "rasyadhipati", name: "Rasyadhipati", result: maitriPoints(lg, lb) >= 3 ? "match" : "fail", note: maitriPoints(lg, lb) >= 3 ? "The Moon-sign lords are friendly or neutral" : "The Moon-sign lords are hostile" });

  const vasya = SIGN_VASYA[b.sign].includes(g.sign) || SIGN_VASYA[g.sign].includes(b.sign) || g.sign === b.sign;
  out.push({ key: "vasya", name: "Vasya", result: vasya ? "match" : "fail", note: vasya ? "One Moon sign is vasya to the other" : "Neither Moon sign is vasya to the other" });

  const rg = rajjuOf(g.nakshatra);
  const rb = rajjuOf(b.nakshatra);
  out.push({
    key: "rajju", name: "Rajju",
    result: rg === rb ? "fail" : "match",
    note: rg === rb ? `Both stars are ${RAJJU_NAMES[rg]} rajju, which one school links to ${RAJJU_MEANING[rg]}` : `${RAJJU_NAMES[rg]} and ${RAJJU_NAMES[rb]}`,
  });

  const vedha = VEDHA_PAIRS.some(([x, y]) => (x === g.nakshatra && y === b.nakshatra) || (y === g.nakshatra && x === b.nakshatra));
  out.push({ key: "vedha", name: "Vedha", result: vedha ? "fail" : "match", note: vedha ? `${NAKSHATRAS[g.nakshatra]} and ${NAKSHATRAS[b.nakshatra]} obstruct each other` : "No vedha" });
  return out;
}
