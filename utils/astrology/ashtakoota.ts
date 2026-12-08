import { NAKSHATRAS, PLANET_NAMES, SIGNS, SIGN_LORDS } from "./constants";
import { norm360 } from "./math";
import { naturalRelation } from "./states";
import type { PlanetId } from "./types";

/**
 * Ashtakoota — the eight-fold (36-point) Moon matching of the North Indian
 * tradition (Muhurta Chintamani, Vivaha prakarana; the tables are the ones in
 * common published use). Every koota compares the two Moons: their signs and
 * their nakshatras. "Groom" and "bride" are the classical roles; several
 * kootas are not symmetric (Varna, Gana), so the order matters.
 *
 * The points are reported as the tradition reports them. Where software
 * differs (the Vashya table, the dosha exceptions) the variant used is the
 * common one and is logged in SOURCES.md.
 */

const NAK_SPAN = 360 / 27;

export interface MoonPoint {
  /** Sidereal longitude of the Moon. */
  lon: number;
  sign: number;
  /** 0–26 */
  nakshatra: number;
  /** 0–3 */
  pada: number;
}

export function moonPoint(lon: number): MoonPoint {
  const L = norm360(lon);
  const n = Math.floor(L / NAK_SPAN);
  return { lon: L, sign: Math.floor(L / 30), nakshatra: n, pada: Math.floor((L - n * NAK_SPAN) / (NAK_SPAN / 4)) };
}

// ---------------------------------------------------------------------------
// 1. Varna (1 point) — by Moon sign: water signs Brahmin, fire Kshatriya,
// earth Vaishya, air Shudra. Full point when the groom's varna is equal to or
// higher than the bride's.
// ---------------------------------------------------------------------------
export const VARNA_NAMES = ["Shudra", "Vaishya", "Kshatriya", "Brahmin"];
export function varnaOf(sign: number): number {
  // element by sign index: fire 0,4,8; earth 1,5,9; air 2,6,10; water 3,7,11
  return [2, 1, 0, 3][sign % 4];
}

// ---------------------------------------------------------------------------
// 2. Vashya (2 points) — by Moon sign; Sagittarius and Capricorn split at 15°.
// ---------------------------------------------------------------------------
export const VASHYA_NAMES = ["Chatushpada (quadruped)", "Manava (human)", "Jalachara (water)", "Vanachara (wild)", "Keeta (insect)"];
export function vashyaOf(lon: number): number {
  const L = norm360(lon);
  const sign = Math.floor(L / 30);
  const firstHalf = L - sign * 30 < 15;
  switch (sign) {
    case 0: case 1: return 0;
    case 2: case 5: case 6: case 10: return 1;
    case 3: case 11: return 2;
    case 4: return 3;
    case 7: return 4;
    case 8: return firstHalf ? 1 : 0;
    case 9: return firstHalf ? 0 : 2;
    default: return 1;
  }
}
export const VASHYA_TABLE = [
  [2, 1, 1, 0.5, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0.5, 0, 1, 2, 0],
  [1, 1, 1, 0, 2],
];

// ---------------------------------------------------------------------------
// 4. Yoni (4 points) — the nakshatra's animal. Read here for instinctive
// temperament and ease in daily living together.
// ---------------------------------------------------------------------------
export const YONI_NAMES = ["Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat", "Cow", "Buffalo", "Tiger", "Deer", "Monkey", "Mongoose", "Lion"];
// Ashwini … Revati
export const NAK_YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
export const YONI_TABLE = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
];

// ---------------------------------------------------------------------------
// 6. Gana (6 points) — Deva / Manushya / Rakshasa by nakshatra.
// ---------------------------------------------------------------------------
export const GANA_NAMES = ["Deva", "Manushya", "Rakshasa"];
export const NAK_GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
// rows groom, columns bride
const GANA_TABLE = [
  [6, 6, 0],
  [5, 6, 0],
  [1, 0, 6],
];

// ---------------------------------------------------------------------------
// 8. Nadi (8 points) — Adi / Madhya / Antya, repeating Adi Madhya Antya Antya
// Madhya Adi from Ashwini.
// ---------------------------------------------------------------------------
export const NADI_NAMES = ["Adi (Vata)", "Madhya (Pitta)", "Antya (Kapha)"];
export const nadiOf = (nak: number) => [0, 1, 2, 2, 1, 0][nak % 6];

export interface Koota {
  key: "varna" | "vashya" | "tara" | "yoni" | "maitri" | "gana" | "bhakoot" | "nadi";
  name: string;
  /** What the koota is read for. */
  about: string;
  max: number;
  points: number;
  groom: string;
  bride: string;
  /** For the three dosha-bearing kootas: the dosha forms (0 points) and whether an exception removes it. */
  dosha?: { forms: boolean; cancelledBy: string[] };
  note: string;
}

export interface AshtakootaResult {
  kootas: Koota[];
  total: number;
  /** Total with cancelled Bhakoot/Nadi doshas restored to full points, as many matchers report it. */
  adjusted: number;
  groom: MoonPoint;
  bride: MoonPoint;
}

const relWord = (r: -1 | 0 | 1) => (r === 1 ? "friend" : r === -1 ? "enemy" : "neutral");

/** Tara from one nakshatra to another: 1–9 cycle position, and whether it is a benefic tara. */
export function taraFrom(fromNak: number, toNak: number): { count: number; tara: number; good: boolean } {
  const count = ((toNak - fromNak + 27) % 27) + 1;
  const tara = ((count - 1) % 9) + 1;
  return { count, tara, good: ![3, 5, 7].includes(tara) };
}
export const TARA_NAMES = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "Parama Mitra"];

/** Graha Maitri points from the two Moon-sign lords' natural relationships. */
export function maitriPoints(a: PlanetId, b: PlanetId): number {
  if (a === b) return 5;
  const ab = naturalRelation(a, b);
  const ba = naturalRelation(b, a);
  const s = [ab, ba].sort().join(",");
  // sorted pairs: "-1,-1" "-1,0" "-1,1" "0,0" "0,1" "1,1"
  return ({ "1,1": 5, "0,1": 4, "0,0": 3, "-1,1": 1, "-1,0": 0.5, "-1,-1": 0 } as Record<string, number>)[s];
}

export function ashtakoota(groomMoonLon: number, brideMoonLon: number): AshtakootaResult {
  const g = moonPoint(groomMoonLon);
  const b = moonPoint(brideMoonLon);
  const kootas: Koota[] = [];

  // 1. Varna
  const vg = varnaOf(g.sign);
  const vb = varnaOf(b.sign);
  kootas.push({
    key: "varna", name: "Varna", about: "temperament and outlook in the marriage", max: 1, points: vg >= vb ? 1 : 0,
    groom: VARNA_NAMES[vg], bride: VARNA_NAMES[vb],
    note: vg >= vb ? "The groom's varna is equal to or above the bride's." : "The bride's varna is above the groom's.",
  });

  // 2. Vashya
  const wg = vashyaOf(g.lon);
  const wb = vashyaOf(b.lon);
  kootas.push({
    key: "vashya", name: "Vashya", about: "mutual influence and give-and-take", max: 2, points: VASHYA_TABLE[wg][wb],
    groom: VASHYA_NAMES[wg], bride: VASHYA_NAMES[wb],
    note: wg === wb ? "Same group." : "Different groups; points per the common Vashya table.",
  });

  // 3. Tara
  const tb = taraFrom(b.nakshatra, g.nakshatra); // groom's star counted from the bride's
  const tg = taraFrom(g.nakshatra, b.nakshatra); // bride's star counted from the groom's
  kootas.push({
    key: "tara", name: "Tara", about: "the fortune each brings to the other", max: 3, points: (tb.good ? 1.5 : 0) + (tg.good ? 1.5 : 0),
    groom: NAKSHATRAS[g.nakshatra], bride: NAKSHATRAS[b.nakshatra],
    note: `Groom's star from the bride's: ${tb.count} (${TARA_NAMES[tb.tara - 1]}${tb.good ? "" : ", inauspicious"}); bride's from the groom's: ${tg.count} (${TARA_NAMES[tg.tara - 1]}${tg.good ? "" : ", inauspicious"}).`,
  });

  // 4. Yoni
  const yg = NAK_YONI[g.nakshatra];
  const yb = NAK_YONI[b.nakshatra];
  const yp = YONI_TABLE[yg][yb];
  kootas.push({
    key: "yoni", name: "Yoni", about: "instinctive nature and ease of living together", max: 4, points: yp,
    groom: YONI_NAMES[yg], bride: YONI_NAMES[yb],
    note: yg === yb ? "Same yoni." : yp === 0 ? "Inimical yonis." : yp >= 3 ? "Friendly yonis." : "Neutral yonis.",
  });

  // 5. Graha Maitri
  const lg = SIGN_LORDS[g.sign];
  const lb = SIGN_LORDS[b.sign];
  const mp = maitriPoints(lg, lb);
  kootas.push({
    key: "maitri", name: "Graha Maitri", about: "mental affinity and friendship", max: 5, points: mp,
    groom: `${SIGNS[g.sign]} (lord ${PLANET_NAMES[lg]})`, bride: `${SIGNS[b.sign]} (lord ${PLANET_NAMES[lb]})`,
    note: lg === lb ? "Both Moon signs share a lord." : `${PLANET_NAMES[lg]} holds ${PLANET_NAMES[lb]} a ${relWord(naturalRelation(lg, lb))}; ${PLANET_NAMES[lb]} holds ${PLANET_NAMES[lg]} a ${relWord(naturalRelation(lb, lg))}.`,
  });

  // 6. Gana
  const gg = NAK_GANA[g.nakshatra];
  const gb = NAK_GANA[b.nakshatra];
  const gp = GANA_TABLE[gg][gb];
  const ganaCancel: string[] = [];
  if (gp === 0 || gp === 1) {
    if (mp >= 4) ganaCancel.push("good Graha Maitri (the Moon-sign lords are friendly)");
    if (tb.good && tg.good) ganaCancel.push("Tara is favourable both ways");
  }
  kootas.push({
    key: "gana", name: "Gana", about: "temperament under pressure", max: 6, points: gp,
    groom: GANA_NAMES[gg], bride: GANA_NAMES[gb],
    dosha: gp <= 1 ? { forms: true, cancelledBy: ganaCancel } : undefined,
    note: gg === gb ? "Same gana." : gp <= 1 ? "Gana dosha: Rakshasa against Deva or Manushya." : "Compatible ganas.",
  });

  // 7. Bhakoot — the Moon signs' mutual distance.
  const fromB = ((g.sign - b.sign + 12) % 12) + 1;
  const fromG = ((b.sign - g.sign + 12) % 12) + 1;
  const pair = [fromB, fromG].sort((x, y) => x - y).join("/");
  const badBhakoot = ["2/12", "5/9", "6/8"].includes(pair);
  const bhakootCancel: string[] = [];
  if (badBhakoot) {
    if (lg === lb) bhakootCancel.push("both Moon signs are ruled by the same planet");
    else if (naturalRelation(lg, lb) === 1 && naturalRelation(lb, lg) === 1) bhakootCancel.push("the two Moon-sign lords are mutual friends");
  }
  kootas.push({
    key: "bhakoot", name: "Bhakoot", about: "family welfare, prosperity and children", max: 7, points: badBhakoot ? 0 : 7,
    groom: SIGNS[g.sign], bride: SIGNS[b.sign],
    dosha: badBhakoot ? { forms: true, cancelledBy: bhakootCancel } : undefined,
    note: `The Moon signs are ${pair === "1/1" ? "the same" : `${pair} from each other`}${badBhakoot ? " — a Bhakoot dosha placement" : ""}.`,
  });

  // 8. Nadi
  const ng = nadiOf(g.nakshatra);
  const nb = nadiOf(b.nakshatra);
  const nadiCancel: string[] = [];
  if (ng === nb) {
    if (g.sign === b.sign && g.nakshatra !== b.nakshatra) nadiCancel.push("same Moon sign but different nakshatras");
    if (g.nakshatra === b.nakshatra && g.sign !== b.sign) nadiCancel.push("same nakshatra but different Moon signs");
    if (g.nakshatra === b.nakshatra && g.pada !== b.pada) nadiCancel.push("same nakshatra but different padas");
  }
  kootas.push({
    key: "nadi", name: "Nadi", about: "health, constitution and progeny", max: 8, points: ng === nb ? 0 : 8,
    groom: NADI_NAMES[ng], bride: NADI_NAMES[nb],
    dosha: ng === nb ? { forms: true, cancelledBy: nadiCancel } : undefined,
    note: ng === nb ? "Same Nadi — Nadi dosha." : "Different Nadis.",
  });

  const total = kootas.reduce((t, k) => t + k.points, 0);
  const adjusted = kootas.reduce((t, k) => t + (k.dosha?.forms && k.dosha.cancelledBy.length && (k.key === "bhakoot" || k.key === "nadi") ? k.max : k.points), 0);
  return { kootas, total, adjusted, groom: g, bride: b };
}

/** The tradition's bands for the 36-point total. */
export function gunaBand(total: number): "excellent" | "good" | "average" | "low" {
  return total >= 32 ? "excellent" : total >= 25 ? "good" : total >= 18 ? "average" : "low";
}
