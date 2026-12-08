import { naturalBenefics } from "./aspects";
import { SHADBALA_PLANETS, SIGNS, signMobility } from "./constants";
import { ordinal } from "./format";
import type { ChartData, PlanetId } from "./types";

/**
 * Nabhasa yogas — BPHS Ch. 35 (Nabhasa Yoga adhyaya), also Saravali Ch. 21 and
 * Brihat Jataka Ch. 12. Thirty-two configurations of the seven planets
 * (Sun to Saturn; the nodes take no part) read from the pattern of the whole
 * chart rather than from any one planet:
 *
 *   Ashraya (3)  — sign modality: Rajju (all movable), Musala (all fixed),
 *                  Nala (all dual).
 *   Dala (2)     — Mala (benefics alone in three kendras), Sarpa (malefics
 *                  alone in three kendras).
 *   Akriti (20)  — shapes made by the occupied houses: Gada, Shakata, Vihaga,
 *                  Shringataka, Hala, Vajra, Yava, Kamala, Vapi, Yupa, Shara,
 *                  Shakti, Danda, Nauka, Kuta, Chhatra, Chapa, Ardha Chandra,
 *                  Chakra, Samudra.
 *   Sankhya (7)  — the number of occupied signs, 7 → 1: Vallaki, Damini,
 *                  Pasha, Kedara, Shula, Yuga, Gola. BPHS 35.16: these count
 *                  only when no other Nabhasa yoga forms.
 *
 * Conditions used (where texts are loose, the stricter reading, so a pattern
 * is never claimed on a technicality):
 *   - "All planets in houses X" means all seven sit inside that set AND every
 *     house in the set is occupied. Without the second clause, Yupa (1–4)
 *     would also fire for a chart with all planets in the 1st. Vapi is the
 *     exception: its four houses are not contiguous, so "all inside" suffices.
 *   - Seven consecutive houses (Nauka … Ardha Chandra): all seven planets in
 *     a run of seven houses, the first and last of the run occupied.
 *   - Vajra/Yava: all seven planets in kendras, benefics only in one pair of
 *     opposite kendras and malefics only in the other.
 *   - Benefic/malefic use the chart's own natural benefics (waxing Moon and
 *     an unafflicted Mercury count as benefics) via `naturalBenefics`.
 *
 * The results BPHS gives are general colourings of the life, read alongside
 * the rest of the chart, not verdicts; the descriptions say so. `adverse`
 * marks the yogas BPHS describes unfavourably, for the ▲/▼ marker only —
 * they are never treated as doshas.
 */

export interface NabhasaFinding {
  key: string;
  name: string;
  group: "Ashraya" | "Dala" | "Akriti" | "Sankhya";
  planets: PlanetId[];
  adverse: boolean;
  description: string;
}

const KENDRAS = [1, 4, 7, 10];

/** BPHS / Saravali results, condensed. */
const RESULT: Record<string, { adverse: boolean; text: string }> = {
  rajju: { adverse: false, text: "fond of travel and movement; livelihood away from home" },
  musala: { adverse: false, text: "steady, proud and resolute; wealth and standing through persistence" },
  nala: { adverse: true, text: "an uneven temperament and fortunes that need deliberate effort to hold" },
  mala: { adverse: false, text: "comfort, pleasures and a pleasant life" },
  sarpa: { adverse: true, text: "hardship and dependence on others; struggle before ease" },
  gada: { adverse: false, text: "steady effort, learning and wealth earned through work" },
  shakata: { adverse: true, text: "fortunes that rise and fall like a cart's wheel; livelihood through hard toil" },
  vihaga: { adverse: false, text: "travel and roving work — an emissary, messenger or wanderer" },
  shringataka: { adverse: false, text: "a happy, well-supported life; favoured by those in authority" },
  hala: { adverse: false, text: "a living from the land, labour or production" },
  vajra: { adverse: false, text: "happiness in youth and old age, with a harder middle stretch" },
  yava: { adverse: false, text: "the middle of life as the most prosperous and settled stretch" },
  kamala: { adverse: false, text: "virtue, renown and a long, distinguished life" },
  vapi: { adverse: false, text: "accumulation — saving and holding wealth rather than displaying it" },
  yupa: { adverse: false, text: "a charitable, ritual and principled life; generosity" },
  shara: { adverse: true, text: "a sharp, combative streak; work with weapons, tools or force" },
  shakti: { adverse: true, text: "a slow start and effort against the grain; idleness has a cost" },
  danda: { adverse: true, text: "separation from those dear to you and work in service of others" },
  nauka: { adverse: false, text: "renown and wealth through enterprise, held cautiously" },
  kuta: { adverse: true, text: "a guarded or untruthful streak; dealings with confinement or the margins" },
  chhatra: { adverse: false, text: "a protective nature — sheltering and helping others; happiness late in life" },
  chapa: { adverse: true, text: "a restless, scheming streak; wandering and contested gains" },
  ardhachandra: { adverse: false, text: "a handsome bearing, leadership of others and a good name" },
  chakra: { adverse: false, text: "high standing — command over others and a royal bearing" },
  samudra: { adverse: false, text: "wealth, enjoyment and a generous, wide-reaching life" },
  vallaki: { adverse: false, text: "skill in the arts, many friends and a cultured life" },
  damini: { adverse: false, text: "generosity, helpfulness and material comfort" },
  pasha: { adverse: true, text: "ties and obligations that bind — capable, but entangled" },
  kedara: { adverse: false, text: "usefulness to others, truthfulness and a living from cultivation" },
  shula: { adverse: true, text: "sharpness and conflict; gains through struggle" },
  yuga: { adverse: true, text: "an unconventional path, often outside the mainstream; lean phases" },
  gola: { adverse: true, text: "a narrow, single-tracked life; fortunes that need outside support" },
};

const NAME: Record<string, string> = {
  rajju: "Rajju", musala: "Musala", nala: "Nala", mala: "Mala (Srik)", sarpa: "Sarpa (Bhujanga)",
  gada: "Gada", shakata: "Shakata (Nabhasa)", vihaga: "Vihaga (Pakshi)", shringataka: "Shringataka", hala: "Hala",
  vajra: "Vajra", yava: "Yava", kamala: "Kamala (Padma)", vapi: "Vapi", yupa: "Yupa", shara: "Shara (Ishu)",
  shakti: "Shakti", danda: "Danda", nauka: "Nauka", kuta: "Kuta", chhatra: "Chhatra", chapa: "Chapa (Dhanus)",
  ardhachandra: "Ardha Chandra", chakra: "Chakra", samudra: "Samudra",
  vallaki: "Vallaki (Veena)", damini: "Damini (Dama)", pasha: "Pasha", kedara: "Kedara", shula: "Shula", yuga: "Yuga", gola: "Gola",
};

const GROUP: Record<string, NabhasaFinding["group"]> = {
  rajju: "Ashraya", musala: "Ashraya", nala: "Ashraya", mala: "Dala", sarpa: "Dala",
  vallaki: "Sankhya", damini: "Sankhya", pasha: "Sankhya", kedara: "Sankhya", shula: "Sankhya", yuga: "Sankhya", gola: "Sankhya",
};

export function detectNabhasaYogas(chart: ChartData): NabhasaFinding[] {
  const seven = chart.planets.filter((p) => (SHADBALA_PLANETS as PlanetId[]).includes(p.id));
  if (seven.length < 7) return [];
  const ben = naturalBenefics(chart);
  const isBen = (id: PlanetId) => ben.includes(id);
  const houses = new Set(seven.map((p) => p.house));
  const signs = new Set(seven.map((p) => p.sign));
  const ids = seven.map((p) => p.id);
  const out: NabhasaFinding[] = [];

  const add = (key: string, detail: string, planets: PlanetId[] = ids) => {
    const r = RESULT[key];
    out.push({
      key: `nabhasa-${key}`,
      name: `${NAME[key]} Yoga (Nabhasa)`,
      group: GROUP[key] ?? "Akriti",
      planets,
      adverse: r.adverse,
      description: `${detail} — BPHS reads ${r.text}. A Nabhasa yoga colours the whole life in a general way; weigh it beside the house and dasha reading, not above it.`,
    });
  };
  const hl = (hs: number[]) => hs.map(ordinal).join(", ");
  /** All seven inside `set`, every house of `set` occupied. */
  const exactly = (set: number[]) => [...houses].every((h) => set.includes(h)) && set.every((h) => houses.has(h));

  // ---- Ashraya: sign modality.
  const mob = new Set([...signs].map(signMobility));
  if (mob.size === 1) {
    const m = [...mob][0];
    const key = m === "movable" ? "rajju" : m === "fixed" ? "musala" : "nala";
    add(key, `All seven planets occupy ${m} signs (${[...signs].map((s) => SIGNS[s]).join(", ")})`);
  }

  // ---- Dala: three kendras held by benefics alone, or malefics alone.
  {
    const kendraOcc = KENDRAS.map((h) => seven.filter((p) => p.house === h).map((p) => p.id));
    const benOnly = kendraOcc.filter((xs) => xs.length && xs.every(isBen)).length;
    const malOnly = kendraOcc.filter((xs) => xs.length && xs.every((id) => !isBen(id))).length;
    const anyMalInKendra = kendraOcc.some((xs) => xs.some((id) => !isBen(id)));
    const anyBenInKendra = kendraOcc.some((xs) => xs.some(isBen));
    if (benOnly >= 3 && !anyMalInKendra) add("mala", "Benefics alone occupy three kendras", kendraOcc.flat());
    if (malOnly >= 3 && !anyBenInKendra) add("sarpa", "Malefics alone occupy three kendras", kendraOcc.flat());
  }

  // ---- Akriti: shapes.
  const pairsK: [number, number][] = [[1, 4], [4, 7], [7, 10], [10, 1]];
  for (const pr of pairsK) {
    if (exactly(pr)) { add("gada", `All seven planets in the ${hl(pr)} houses, two successive kendras`); break; }
  }
  if (exactly([1, 7])) add("shakata", "All seven planets in the 1st and 7th houses");
  if (exactly([4, 10])) add("vihaga", "All seven planets in the 4th and 10th houses");
  if (exactly([1, 5, 9])) add("shringataka", "All seven planets in the trines from the Lagna (1st, 5th, 9th)");
  for (const tri of [[2, 6, 10], [3, 7, 11], [4, 8, 12]]) {
    if (exactly(tri)) add("hala", `All seven planets in the ${hl(tri)} houses, a trine set other than the Lagna's`);
  }
  if ([...houses].every((h) => KENDRAS.includes(h))) {
    const benH = new Set(seven.filter((p) => isBen(p.id)).map((p) => p.house));
    const malH = new Set(seven.filter((p) => !isBen(p.id)).map((p) => p.house));
    const inSet = (s: Set<number>, xs: number[]) => s.size > 0 && [...s].every((h) => xs.includes(h));
    // Vajra and Yava are the specific forms; a chart meeting either also
    // fills all four kendras, so Kamala is named only when neither applies.
    if (inSet(benH, [1, 7]) && inSet(malH, [4, 10])) add("vajra", "All seven planets in kendras: benefics in the 1st/7th and malefics in the 4th/10th");
    else if (inSet(malH, [1, 7]) && inSet(benH, [4, 10])) add("yava", "All seven planets in kendras: malefics in the 1st/7th and benefics in the 4th/10th");
    else if (exactly(KENDRAS)) add("kamala", "All seven planets in the four kendras, each occupied");
  }
  // Vapi: the four houses are not contiguous, so "all inside the set" cannot
  // be mistaken for a smaller shape — every house need not be held.
  for (const [set, label] of [[[2, 5, 8, 11], "panaphara (2nd, 5th, 8th, 11th)"], [[3, 6, 9, 12], "apoklima (3rd, 6th, 9th, 12th)"]] as [number[], string][]) {
    if ([...houses].every((h) => set.includes(h))) add("vapi", `All seven planets in the ${label} houses`);
  }
  const QUARTERS: [string, number][] = [["yupa", 1], ["shara", 4], ["shakti", 7], ["danda", 10]];
  for (const [key, from] of QUARTERS) {
    const set = [0, 1, 2, 3].map((i) => ((from - 1 + i) % 12) + 1);
    if (exactly(set)) add(key, `All seven planets in the four houses ${hl(set)}`);
  }
  // Seven consecutive houses.
  const SEVEN: [string, number][] = [["nauka", 1], ["kuta", 4], ["chhatra", 7], ["chapa", 10]];
  const runFrom = (from: number) => [0, 1, 2, 3, 4, 5, 6].map((i) => ((from - 1 + i) % 12) + 1);
  let sevenFound = false;
  for (const [key, from] of SEVEN) {
    const run = runFrom(from);
    if ([...houses].every((h) => run.includes(h)) && houses.has(run[0]) && houses.has(run[6])) {
      add(key, `All seven planets in seven consecutive houses from the ${ordinal(from)} to the ${ordinal(run[6])}`);
      sevenFound = true;
    }
  }
  if (!sevenFound) {
    for (const from of [2, 3, 5, 6, 8, 9, 11, 12]) {
      const run = runFrom(from);
      if ([...houses].every((h) => run.includes(h)) && houses.has(run[0]) && houses.has(run[6])) {
        add("ardhachandra", `All seven planets in seven consecutive houses from the ${ordinal(from)} (a non-kendra) to the ${ordinal(run[6])}`);
        break;
      }
    }
  }
  if (exactly([1, 3, 5, 7, 9, 11])) add("chakra", "All seven planets in the six odd houses from the Lagna (1st, 3rd, 5th, 7th, 9th, 11th)");
  if (exactly([2, 4, 6, 8, 10, 12])) add("samudra", "All seven planets in the six even houses (2nd, 4th, 6th, 8th, 10th, 12th)");

  // ---- Sankhya: only when nothing above formed (BPHS 35.16). Ashraya and
  // Dala do not suppress it in every text; the strict reading is used — any
  // other Nabhasa yoga takes precedence.
  if (!out.length) {
    const n = signs.size;
    const key = ["", "gola", "yuga", "shula", "kedara", "pasha", "damini", "vallaki"][n];
    if (key) add(key, `The seven planets occupy ${n} sign${n > 1 ? "s" : ""} (${[...signs].sort((a, b) => a - b).map((s) => SIGNS[s]).join(", ")})`);
  }
  return out;
}
