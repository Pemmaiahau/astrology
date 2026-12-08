import { aspectedSigns, naturalBenefics } from "./aspects";
import { OWN_SIGNS, PLANET_NAMES, SIGN_LORDS, SIGNS } from "./constants";
import { ordinal } from "./format";
import { rashiDrishti, type JaiminiInfo } from "./jaimini";
import { detectNabhasaYogas } from "./nabhasa";
import type { ChartData, PlanetId, PlanetPosition } from "./types";

/**
 * Classical combinations the expert export reports in addition to
 * `detectYogas`.
 *
 * Kept out of `detectYogas` on purpose: that list feeds the scored
 * Interpretation sections (career, wealth, life areas…), and adding a dozen
 * new keys there would silently move every score. These findings are listed
 * in the export and the Interpretation tab's yoga list; the chart reading
 * (Parts 7–11) weighs only a few of them by key (Pitru Dosha, Pravrajya,
 * Kalanidhi), each with a weight calibrated on the 400-chart sample.
 *
 * Every finding states the rule it tested. Where texts differ, the condition
 * used is the common one and is named in the description.
 */

export interface ExtendedFinding {
  key: string;
  name: string;
  kind: "yoga" | "dosha";
  planets: PlanetId[];
  description: string;
  /**
   * A yoga whose classical result is unfavourable (several Nabhasa yogas).
   * Marked ▼ in the yoga list, but never treated as a dosha: it does not feed
   * cautions, the health reading or the export's dosha table.
   */
  adverse?: boolean;
  /** A dosha present but cancelled by a classical exception (shown, not weighed). */
  cancelled?: boolean;
}

const NATURAL_MALEFICS: PlanetId[] = ["Su", "Ma", "Sa", "Ra", "Ke"];
const KENDRA_TRIKONA_2 = [1, 2, 4, 5, 7, 9, 10];
const SEVEN: PlanetId[] = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"];

const names = (ids: PlanetId[]): string => ids.map((id) => PLANET_NAMES[id]).join(", ");

/** Sign distance a → b is a kendra (1st, 4th, 7th or 10th), conjunction included. */
const mutualKendra = (a: number, b: number): boolean => ((b - a + 12) % 12) % 3 === 0;

/**
 * "The Lagna lord is strong" — the qualifier BPHS Ch. 36 attaches to Kahala
 * and Shankha. Without Shadbala in this layer, the test is the classical
 * dignity-and-placement one: not debilitated, not combust, not in an enemy's
 * sign, and either dignified (own, exalted, moolatrikona, a friend's sign) or
 * in a kendra or trikona.
 */
function strongLord(p: PlanetPosition | undefined): boolean {
  if (!p || p.combust || ["debilitated", "enemy", "greatEnemy"].includes(p.dignity)) return false;
  return ["exalted", "moolatrikona", "own", "greatFriend", "friend"].includes(p.dignity) || [1, 4, 5, 7, 9, 10].includes(p.house);
}

const DIGNITY_RANK: Record<string, number> = {
  exalted: 8, moolatrikona: 7, own: 6, greatFriend: 5, friend: 4, neutral: 3, enemy: 2, greatEnemy: 1, debilitated: 0,
};

export function detectExtendedYogas(chart: ChartData, jaimini: JaiminiInfo | null): ExtendedFinding[] {
  const out: ExtendedFinding[] = [];
  const at = (id: PlanetId) => chart.planets.find((p) => p.id === id);
  const inSign = (sign: number, exclude: PlanetId[] = []) =>
    chart.planets.filter((p) => p.sign === sign && !exclude.includes(p.id)).map((p) => p.id);
  const benefics = naturalBenefics(chart);
  const moon = at("Mo");
  const sun = at("Su");

  // --- Shubha / Papa Kartari on the Lagna and on the Moon: hemmed by
  // benefics (or malefics) occupying BOTH the 12th and the 2nd from it.
  const kartari = (label: string, sign: number, self: PlanetId[]) => {
    const before = inSign((sign + 11) % 12, self);
    const after = inSign((sign + 1) % 12, self);
    const mal = (ids: PlanetId[]) => ids.filter((id) => NATURAL_MALEFICS.includes(id) || (id === "Mo" && !benefics.includes("Mo")));
    const ben = (ids: PlanetId[]) => ids.filter((id) => benefics.includes(id));
    if (mal(before).length && mal(after).length) {
      out.push({
        key: `papa-kartari-${label}`, name: `Papa Kartari on the ${label === "lagna" ? "Lagna" : "Moon"}`, kind: "dosha",
        planets: [...mal(before), ...mal(after)],
        description: `Malefics on both sides — ${names(mal(before))} in the 12th and ${names(mal(after))} in the 2nd from the ${label === "lagna" ? "Lagna" : "Moon"} — hem it in (scissors of malefics): constriction of ${label === "lagna" ? "the self and vitality" : "the mind and peace"}.`,
      });
    }
    if (ben(before).length && ben(after).length) {
      out.push({
        key: `shubha-kartari-${label}`, name: `Shubha Kartari on the ${label === "lagna" ? "Lagna" : "Moon"}`, kind: "yoga",
        planets: [...ben(before), ...ben(after)],
        description: `Benefics on both sides — ${names(ben(before))} in the 12th and ${names(ben(after))} in the 2nd from the ${label === "lagna" ? "Lagna" : "Moon"} — protect it.`,
      });
    }
  };
  kartari("lagna", chart.ascendant.sign, []);
  if (moon) kartari("moon", moon.sign, ["Mo"]);

  // --- Adhi Yoga: natural benefics (Mercury, Jupiter, Venus) in the 6th, 7th
  // and 8th from the Moon. Condition used: at least two of the three there and
  // no natural malefic sharing those houses (full form when all three houses
  // are tenanted by benefics).
  if (moon) {
    const houses = [6, 7, 8].map((h) => (moon.sign + h - 1) % 12);
    const bens = (["Me", "Ju", "Ve"] as PlanetId[]).filter((id) => houses.includes(at(id)?.sign ?? -1));
    const mals = NATURAL_MALEFICS.filter((id) => houses.includes(at(id)?.sign ?? -1));
    if (bens.length >= 2 && mals.length === 0) {
      const full = houses.every((s) => bens.some((id) => at(id)?.sign === s));
      out.push({
        key: "adhi", name: full ? "Adhi Yoga (full)" : "Adhi Yoga (partial)", kind: "yoga", planets: bens,
        description: `${names(bens)} occupy the 6th/7th/8th from the Moon with no malefic there — leadership, protection from enemies and rise to authority${full ? "; all three houses are tenanted" : ""}.`,
      });
    }
  }

  // --- Solar yogas: planets other than the Moon and the nodes in the 2nd
  // (Vesi), 12th (Vasi) or both (Ubhayachari) from the Sun (BPHS).
  if (sun) {
    const excl: PlanetId[] = ["Su", "Mo", "Ra", "Ke"];
    const second = inSign((sun.sign + 1) % 12, excl);
    const twelfth = inSign((sun.sign + 11) % 12, excl);
    if (second.length && twelfth.length) {
      out.push({ key: "ubhayachari", name: "Ubhayachari Yoga", kind: "yoga", planets: [...twelfth, ...second],
        description: `${names(twelfth)} in the 12th and ${names(second)} in the 2nd from the Sun — eloquence, balance and standing.` });
    } else if (second.length) {
      out.push({ key: "vesi", name: "Vesi Yoga", kind: "yoga", planets: second,
        description: `${names(second)} in the 2nd from the Sun — steady effort and truthfulness; the planet's nature colours it.` });
    } else if (twelfth.length) {
      out.push({ key: "vasi", name: "Vasi Yoga", kind: "yoga", planets: twelfth,
        description: `${names(twelfth)} in the 12th from the Sun — skill and charity; the planet's nature colours it.` });
    }
  }

  // --- Saraswati (Phaladeepika 6): Jupiter, Venus and Mercury all in kendras,
  // trikonas or the 2nd, with Jupiter in its own, exaltation or a friend's sign.
  {
    const trio = (["Ju", "Ve", "Me"] as PlanetId[]).map(at);
    const ju = at("Ju");
    if (trio.every((p) => p && KENDRA_TRIKONA_2.includes(p.house)) && ju &&
        ["exalted", "moolatrikona", "own", "greatFriend", "friend"].includes(ju.dignity)) {
      out.push({ key: "saraswati", name: "Saraswati Yoga", kind: "yoga", planets: ["Ju", "Ve", "Me"],
        description: `Jupiter, Venus and Mercury all occupy kendras, trikonas or the 2nd (houses ${trio.map((p) => p!.house).join(", ")}), with Jupiter dignified — learning, eloquence and the arts.` });
    }
  }

  // --- Jaimini Raja Yoga: Atmakaraka and Amatyakaraka conjoined or in mutual
  // rashi drishti.
  if (jaimini) {
    const ak = at(jaimini.karakas.AK);
    const amk = at(jaimini.karakas.AmK);
    if (ak && amk) {
      const how = ak.sign === amk.sign ? "conjoin" : rashiDrishti(ak.sign).includes(amk.sign) ? "aspect each other by rashi drishti" : null;
      if (how) {
        out.push({ key: "jaimini-raja-ak-amk", name: "Jaimini Raja Yoga (AK–AmK)", kind: "yoga", planets: [ak.id, amk.id],
          description: `The Atmakaraka ${PLANET_NAMES[ak.id]} and Amatyakaraka ${PLANET_NAMES[amk.id]} ${how} — status through one's own work, active in their Chara dasha periods.` });
      }
    }
  }

  // --- Conjunction doshas (same sign).
  const pair = (a: PlanetId, b: PlanetId) => {
    const pa = at(a);
    const pb = at(b);
    return pa && pb && pa.sign === pb.sign ? pa : null;
  };
  const conj: [PlanetId, PlanetId, string, string, string][] = [
    ["Ju", "Ra", "guru-chandala-ra", "Guru-Chandala Dosha", "Jupiter with Rahu — judgment and teachers questioned; unorthodox beliefs"],
    ["Ju", "Ke", "guru-chandala-ke", "Guru-Chandala Dosha (Ketu variant)", "Jupiter with Ketu — counted by some schools; detachment from conventional guidance"],
    ["Su", "Ra", "grahan-surya-ra", "Surya Grahan Dosha", "Sun with Rahu — father, authority and vitality eclipsed"],
    ["Su", "Ke", "grahan-surya-ke", "Surya Grahan Dosha", "Sun with Ketu — father, authority and vitality eclipsed"],
    ["Mo", "Ra", "grahan-chandra-ra", "Chandra Grahan Dosha", "Moon with Rahu — mind and mother eclipsed; anxiety"],
    ["Mo", "Ke", "grahan-chandra-ke", "Chandra Grahan Dosha", "Moon with Ketu — mind and mother eclipsed; detachment"],
    ["Sa", "Ra", "shrapit", "Shrapit Dosha", "Saturn with Rahu — delays that feel inherited"],
    ["Ma", "Ra", "angarak", "Angarak Dosha", "Mars with Rahu — anger, accidents, impulsive risk"],
    ["Mo", "Sa", "vish", "Vish Dosha", "Moon with Saturn — melancholy and heaviness of mind"],
  ];
  for (const [a, b, key, name, gloss] of conj) {
    const p = pair(a, b);
    if (p) out.push({ key, name, kind: "dosha", planets: [a, b],
      description: `${gloss}. Both in ${SIGNS[p.sign]}, the ${ordinal(p.house)} house.` });
  }

  // --- Gandanta: the last 3°20' of a water sign or the first 3°20' of the
  // following fire sign (the nakshatra junctions Ashlesha/Magha,
  // Jyeshtha/Mula, Revati/Ashwini).
  const gandanta = (lon: number) => {
    const sign = Math.floor(lon / 30) % 12;
    const d = lon % 30;
    return ([3, 7, 11].includes(sign) && d >= 30 - 10 / 3) || ([0, 4, 8].includes(sign) && d < 10 / 3);
  };
  if (gandanta(chart.ascendant.longitude)) {
    out.push({ key: "gandanta-lagna", name: "Gandanta Lagna", kind: "dosha", planets: [],
      description: `The Lagna at ${chart.ascendant.degInSign.toFixed(2)}° ${SIGNS[chart.ascendant.sign]} sits in a water–fire junction — birth-time sensitive; rectification is advisable.` });
  }
  for (const p of chart.planets) {
    if (!gandanta(p.longitude)) continue;
    out.push({ key: `gandanta-${p.id}`, name: `${PLANET_NAMES[p.id]} in Gandanta`, kind: "dosha", planets: [p.id],
      description: `${PLANET_NAMES[p.id]} at ${p.degInSign.toFixed(2)}° ${SIGNS[p.sign]} sits in a water–fire junction — its significations pass through a knot${p.id === "Mo" ? "; for the Moon this is the classical Gandanta birth" : ""}.` });
  }

  out.push(...namedYogas(chart));
  const pitru = pitruDosha(chart);
  if (pitru) out.push(pitru);
  for (const n of detectNabhasaYogas(chart)) {
    out.push({ key: n.key, name: n.name, kind: "yoga", planets: n.planets, description: n.description, adverse: n.adverse });
  }

  return out;
}

// ---------------------------------------------------------------------------
// Named Parashari yogas (BPHS Ch. 36, Phaladeepika Ch. 6, Brihat Jataka Ch. 15)
// ---------------------------------------------------------------------------

function namedYogas(chart: ChartData): ExtendedFinding[] {
  const out: ExtendedFinding[] = [];
  const at = (id: PlanetId) => chart.planets.find((p) => p.id === id);
  const lagna = chart.ascendant.sign;
  const lordOf = (h: number) => SIGN_LORDS[(lagna + h - 1) % 12];
  const benefics = naturalBenefics(chart);
  const aspects = (a: PlanetPosition, b: PlanetPosition) => a.sign !== b.sign && aspectedSigns(a.id, a.sign).includes(b.sign);
  const exchange = (a: PlanetPosition, b: PlanetPosition) =>
    a.id !== b.id && OWN_SIGNS[a.id].includes(b.sign) && OWN_SIGNS[b.id].includes(a.sign);
  const lagnaLord = at(SIGN_LORDS[lagna]);
  const llStrong = strongLord(lagnaLord);
  const DIG: Record<string, string> = {
    exalted: "exalted", moolatrikona: "in moolatrikona", own: "in its own sign", greatFriend: "in a great friend's sign",
    friend: "in a friend's sign", neutral: "in a neutral sign",
  };
  const llNote = lagnaLord
    ? `the Lagna lord ${PLANET_NAMES[lagnaLord.id]} is strong (${DIG[lagnaLord.dignity] ?? lagnaLord.dignity}, in the ${ordinal(lagnaLord.house)})`
    : "the Lagna lord is strong";

  // --- Dharma-Karmadhipati: the 9th and 10th lords linked by conjunction,
  // mutual aspect or exchange. The strongest single Raja yoga (BPHS 41); it is
  // also counted among the kendra–trikona links in `detectYogas`, so this
  // finding names it rather than adding a second vote anywhere.
  {
    const a = at(lordOf(9));
    const b = at(lordOf(10));
    if (a && b && a.id !== b.id) {
      const how = exchange(a, b) ? "exchange signs" : a.sign === b.sign ? "conjoin" : aspects(a, b) && aspects(b, a) ? "aspect each other" : null;
      if (how) {
        out.push({ key: "dharma-karmadhipati", name: "Dharma-Karmadhipati Yoga", kind: "yoga", planets: [a.id, b.id],
          description: `The 9th lord ${PLANET_NAMES[a.id]} and the 10th lord ${PLANET_NAMES[b.id]} ${how} (in the ${ordinal(a.house)}${a.house !== b.house ? ` and ${ordinal(b.house)}` : ""}) — fortune and duty joined: work that carries principle and lasting standing, strongest in the two lords' dashas.` });
      }
    }
  }

  // --- Kalanidhi (Phaladeepika 6): Jupiter in the 2nd or 5th, joined or
  // aspected by both Mercury and Venus. The second reading (Jupiter there in a
  // sign of Mercury or Venus) is accepted too and named as such.
  {
    const ju = at("Ju");
    const me = at("Me");
    const ve = at("Ve");
    if (ju && me && ve && [2, 5].includes(ju.house)) {
      const touches = (p: PlanetPosition) => p.sign === ju.sign || aspects(p, ju);
      const bySign = [...OWN_SIGNS.Me, ...OWN_SIGNS.Ve].includes(ju.sign);
      if ((touches(me) && touches(ve)) || bySign) {
        out.push({ key: "kalanidhi", name: "Kalanidhi Yoga", kind: "yoga", planets: ["Ju", "Me", "Ve"],
          description: `Jupiter in the ${ordinal(ju.house)} ${touches(me) && touches(ve) ? "joined or aspected by both Mercury and Venus" : `in ${SIGNS[ju.sign]}, a sign of ${OWN_SIGNS.Me.includes(ju.sign) ? "Mercury" : "Venus"} (the second reading of the rule)`} — learning, refinement and wealth earned through knowledge; respected by those in power.` });
      }
    }
  }

  // --- Chatussagara (Phaladeepika 6): all four kendras occupied. The seven
  // planets are counted; the nodes are not.
  {
    const occ = [1, 4, 7, 10].map((h) => chart.planets.filter((p) => SEVEN.includes(p.id) && p.house === h).map((p) => p.id));
    if (occ.every((xs) => xs.length)) {
      out.push({ key: "chatussagara", name: "Chatussagara Yoga", kind: "yoga", planets: occ.flat(),
        description: `All four kendras are occupied (1st: ${names(occ[0])}; 4th: ${names(occ[1])}; 7th: ${names(occ[2])}; 10th: ${names(occ[3])}) — a name that travels far ("to the four oceans"), wealth and a long, eventful life.` });
    }
  }

  // --- Parvata (BPHS 36): benefics in the kendras with no malefic there, and
  // the 6th and 8th empty or held by benefics only. "Benefics in kendras" is
  // read as at least two kendras held by benefics.
  {
    const inH = (h: number) => chart.planets.filter((p) => p.house === h);
    const kendraPs = [1, 4, 7, 10].flatMap(inH);
    const benKendras = [1, 4, 7, 10].filter((h) => inH(h).some((p) => benefics.includes(p.id))).length;
    const clean = (h: number) => inH(h).every((p) => benefics.includes(p.id));
    if (benKendras >= 2 && kendraPs.every((p) => benefics.includes(p.id)) && clean(6) && clean(8)) {
      out.push({ key: "parvata", name: "Parvata Yoga", kind: "yoga", planets: kendraPs.map((p) => p.id),
        description: `Only benefics (${names(kendraPs.map((p) => p.id))}) hold the kendras, and the 6th and 8th are free of malefics — prosperity, eloquence, generosity and a leading place in one's community.` });
    }
  }

  // --- Kahala (BPHS 36): the 4th and 9th lords in mutual kendras, with a
  // strong Lagna lord. Shankha (BPHS 36): the 5th and 6th lords in mutual
  // kendras, with a strong Lagna lord.
  for (const [key, name, h1, h2, gloss] of [
    ["kahala", "Kahala Yoga", 4, 9, "courage, boldness and command — leadership of a group or an enterprise"],
    ["shankha", "Shankha Yoga", 5, 6, "a humane, righteous and long-lived life, comfort and a good family"],
  ] as [string, string, number, number, string][]) {
    const a = at(lordOf(h1));
    const b = at(lordOf(h2));
    if (!a || !b || a.id === b.id || !llStrong) continue;
    if (mutualKendra(a.sign, b.sign)) {
      out.push({ key, name, kind: "yoga", planets: [a.id, b.id],
        description: `The ${ordinal(h1)} lord ${PLANET_NAMES[a.id]} (${SIGNS[a.sign]}) and the ${ordinal(h2)} lord ${PLANET_NAMES[b.id]} (${SIGNS[b.sign]}) stand in mutual kendras, and ${llNote} — ${gloss}.` });
    }
  }

  // --- Pravrajya (Brihat Jataka 15.1; BPHS Ch. 79): four or more of the seven
  // planets in one sign. The strongest of them (dignity, then degree) colours
  // the path; if that planet is combust the yoga is obstructed — the
  // inclination is there but the renunciation is not taken up (BJ 15.2).
  {
    const bySign = new Map<number, PlanetPosition[]>();
    for (const p of chart.planets.filter((x) => SEVEN.includes(x.id))) bySign.set(p.sign, [...(bySign.get(p.sign) ?? []), p]);
    for (const [sign, ps] of bySign) {
      if (ps.length < 4) continue;
      const strongest = [...ps].sort((a, b) => (DIGNITY_RANK[b.dignity] - DIGNITY_RANK[a.dignity]) || b.degInSign - a.degInSign)[0];
      const PATH: Record<string, string> = {
        Su: "austerity and self-discipline", Mo: "devotion and service", Ma: "hard discipline and vows",
        Me: "study and a questioning, philosophical search", Ju: "learning, teaching and orthodox practice",
        Ve: "devotion through beauty, music or ritual", Sa: "detachment, solitude and simplicity",
      };
      const obstructed = strongest.combust && strongest.id !== "Su";
      out.push({ key: "pravrajya", name: obstructed ? "Pravrajya Yoga (obstructed)" : "Pravrajya (Sanyasa) Yoga", kind: "yoga", planets: ps.map((p) => p.id),
        description: `${names(ps.map((p) => p.id))} — ${ps.length} planets — gather in ${SIGNS[sign]} (the ${ordinal(ps[0].house)}). The classical renunciation pattern: a strong inner pull toward a spiritual or detached life. The strongest of them, ${PLANET_NAMES[strongest.id]}, colours the path toward ${PATH[strongest.id]}${obstructed ? `; ${PLANET_NAMES[strongest.id]} is combust, so the inclination stays inward rather than becoming formal renunciation` : ""}. Modern readers take this as a capacity for discipline and withdrawal, not a forecast of leaving family life.` });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pitru Dosha
// ---------------------------------------------------------------------------

/**
 * Pitru Dosha — affliction to the house of the father and ancestors.
 *
 * Classical root: BPHS Ch. 83 (Pitri-shapa, among the curses read for
 * progeny), which turns on the Sun and the 9th/5th under malefic influence.
 * The modern single-chart test, used here, is a composite; any of:
 *   - Rahu or Ketu in the 9th house;
 *   - the 9th lord conjoined with Rahu or Ketu;
 *   - the Sun conjoined with Saturn.
 * The Sun conjoined with Rahu or Ketu, which many authors also call Pitru
 * Dosha, is NOT repeated here: it is already reported as Surya Grahan Dosha.
 *
 * Cancelled (reported, not weighed) when Jupiter joins or aspects the 9th
 * house or the 9th lord, or when the 9th lord or the Sun is exalted, in
 * moolatrikona or in its own sign — the standard protective conditions.
 */
export function pitruDosha(chart: ChartData): ExtendedFinding | null {
  const at = (id: PlanetId) => chart.planets.find((p) => p.id === id);
  const lagna = chart.ascendant.sign;
  const s9 = (lagna + 8) % 12;
  const l9 = at(SIGN_LORDS[s9]);
  const su = at("Su");
  const sa = at("Sa");
  const ju = at("Ju");
  const triggers: string[] = [];
  const involved = new Set<PlanetId>();
  for (const nd of ["Ra", "Ke"] as PlanetId[]) {
    const n = at(nd);
    if (!n) continue;
    if (n.sign === s9) { triggers.push(`${PLANET_NAMES[nd]} in the 9th`); involved.add(nd); }
    if (l9 && l9.id !== nd && n.sign === l9.sign) { triggers.push(`the 9th lord ${PLANET_NAMES[l9.id]} with ${PLANET_NAMES[nd]}`); involved.add(nd).add(l9.id); }
  }
  if (su && sa && su.sign === sa.sign) { triggers.push("the Sun with Saturn"); involved.add("Su").add("Sa"); }
  if (!triggers.length) return null;

  const cancels: string[] = [];
  const dignified = (p?: PlanetPosition) => Boolean(p && ["exalted", "moolatrikona", "own"].includes(p.dignity));
  if (ju) {
    const onNinth = ju.sign === s9 || aspectedSigns("Ju", ju.sign).includes(s9);
    const onLord = l9 && l9.id !== "Ju" && (ju.sign === l9.sign || aspectedSigns("Ju", ju.sign).includes(l9.sign));
    if (onNinth) cancels.push("Jupiter joins or aspects the 9th");
    else if (onLord) cancels.push(`Jupiter joins or aspects the 9th lord ${PLANET_NAMES[l9!.id]}`);
  }
  if (l9 && dignified(l9)) cancels.push(`the 9th lord ${PLANET_NAMES[l9.id]} is ${l9.dignity === "own" ? "in its own sign" : l9.dignity}`);
  if (su && l9?.id !== "Su" && dignified(su)) cancels.push(`the Sun is ${su.dignity === "own" ? "in its own sign" : su.dignity}`);

  const cancelled = cancels.length > 0;
  return {
    key: "pitru",
    name: cancelled ? "Pitru Dosha (cancelled)" : "Pitru Dosha",
    kind: "dosha",
    planets: [...involved],
    cancelled,
    description: `${triggers.map((t, i) => (i === 0 ? t[0].toUpperCase() + t.slice(1) : t)).join("; ")} — affliction to the house of the father and ancestors (${SIGNS[s9]} is your 9th): the father's fortunes or health, ancestral obligations, and help from elders that comes late or with conditions.${cancelled ? ` Cancelled: ${cancels.join("; ")}.` : " Traditionally answered by honouring the ancestors (shraddha, tarpana) and by service to elders."}`,
  };
}
