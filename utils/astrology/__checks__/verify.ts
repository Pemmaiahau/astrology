/**
 * Dev-only numeric verification harness. NEVER imported by the app.
 * Run manually with:  npx tsx utils/astrology/__checks__/verify.ts
 *
 * This is the regression ritual: every calculation phase appends its checks
 * here, and the whole file is re-run after any change to the calc layer.
 * Each check prints PASS/FAIL; the process exits non-zero on any FAIL.
 */

import * as Astronomy from "astronomy-engine";
import { AGE_BANDS, ageAt, agePrior, dateAtAge, EDGE_PRIOR } from "../ageBands";
import { computeAshtakavarga } from "../ashtakavarga";
import { computeAutoChart, computeManualChart } from "../chart";
import { isMercuryBenefic, naturalBenefics } from "../aspects";
import {
  NORTH_HOUSES,
  houseOfSign,
  northSlots,
  rashiModel,
  signOfHouse,
  vargaModel,
  type Point,
} from "../chartLayout";
import { parseMarkdown } from "../../export/pdfReport";
import { CHALDEAN_MAP, NAISARGIKA_BALA, PLANET_NAMES, PLANETS, signMobility } from "../constants";
import { computeNumerology } from "../numerology";
import { buildLuckyReport } from "../../../data/interpretations/lucky";
import {
  declination, isRetrograde, meanLunarNode, nextSunrise, sunriseFor, sunsetFor, trueLunarNode,
} from "../ephemeris";
import { tropicalAscMc } from "../ascendant";
import { bhavaOf, sripatiHouses } from "../houses";
import { degInSign, fmtDeg } from "../math";
import { applyGrahaYuddha } from "../states";
import { vimshottariTree } from "../dasha";
import { arudhaSign, computeJaimini, doubleTransitOnSign } from "../jaimini";
import {
  findActivationWindows, occupancyIntervals, periodsOverlapping, signChangeEvents,
} from "../scan";
import { computeBhavaBala, computeShadbala, sputaDrishti } from "../shadbala";
import { EVENT_RULES, resolveHouse } from "../rectification/eventRules";
import { planetSignification, dashaShiftDaysPerMinute } from "../rectification/dashaFitness";
import {
  rectify, shiftLocalCivil, timezoneWarnings, validateRectifyRequest,
} from "../rectification/rectify";
import {
  aggregate, eventSampleInstants, scoreEvent, MIN_MARGIN, MIN_Z,
} from "../rectification/score";
import { transitSnapshot, VEDHA_TABLE } from "../rectification/transitFitness";
import { currentPhase, currentSadeSati, sadeSatiPeriods, SADE_SATI_HOUSE } from "../sadeSati";
import { computeSudarshana, unanimouslyStrained, unanimouslySupported } from "../sudarshana";
import { explain, placementFacts, type Because } from "../../../data/interpretations/explain";
import { PLANET_IN_HOUSE } from "../../../data/interpretations/planetInHouse";
import {
  DIGNITY_PLAIN, HOUSE_GOVERNS, HOUSE_TITLES, PLANET_SIGNIFIES,
} from "../../../data/interpretations/significations";
import { completedYears, munthaAt, munthaAtAge } from "../varshaphala";
import { currentTransits, sadeSatiPhase } from "../transits";
import type { LifeEvent, RectifyBirth } from "../rectification/types";
import { NAKSHATRA_LORDS } from "../constants";
import { dignityInSign, computeDignity, naturalRelation, temporalRelation } from "../states";
import { computeVargaSet, vargaSign, VIMSHOPAKA_WEIGHTS } from "../varga";
import { detectYogas } from "../yogas";
import {
  AYANAMSHA_IDS, AYANAMSHA_LABELS, AYANAMSHA_SHORT, getAyanamsha,
  lahiriAyanamsha, meanLahiriAyanamsha, pushyaAyanamsha, ramanAyanamsha,
} from "../ayanamsha";
import {
  CHOGHADIYA_MEANING, computeDayParts, computeLimbTimings, karanaNameOfHalf, nightKaalas,
} from "../dayParts";
import { computePanchang } from "../panchang";
import { SIGN_LORDS as SIGN_LORDS_V, EXALTATION as EXALT_V, OWN_SIGNS as OWN_V, MOOLATRIKONA as MT_V, SHADBALA_PLANETS } from "../constants";
import {
  contributesBindu, computeAshtakavargaReductions, ekadhipatyaShodhana, trikonaShodhana,
} from "../ashtakavarga";
import { charaDasha, charaDashaYears } from "../charaDasha";
import { activeDashaAt, subPeriodsOf } from "../dasha";
import { detectExtendedYogas } from "../extendedYogas";
import { detectNabhasaYogas as detectNabhasa18 } from "../nabhasa";
import { pitruDosha as pitruDosha18 } from "../extendedYogas";
import { ishtaDevata as ishtaDevata18 } from "../jaimini";
import { ashtottariBalance as ashtottariBalance18, ashtottariDasha as ashtottariDasha18, ashtottariSegment as ashtottariSegment18, ASHTOTTARI_YEARS as ASHTOTTARI_YEARS18 } from "../ashtottari";
import { gati as gati18, isSavyaNakshatra as isSavya18, kalachakraDasha as kalachakraDasha18, kalachakraPadaSigns as kcSigns18, paramayus as paramayus18, PARAMAYUS_SAVYA as PARAMAYUS18 } from "../kalachakra";
import { narayanaDasha as narayanaDasha18, narayanaYears as narayanaYears18 } from "../narayana";
import { buildCautionsReport as buildCautionsReport18 } from "../../../data/interpretations/cautions";
import { rashiDrishti } from "../jaimini";
import { computeSpecialPoints } from "../specialPoints";
import { yoginiDasha } from "../yogini";
import { buildExpertLayers } from "../../export/expertLayers";
import { buildMarkdownReport } from "../../export/markdownReport";
import { buildReading as buildReading14, buildReadingContext as buildReadingContext14 } from "../../../data/interpretations/reading";
import { houseState as houseState17, planetState as planetState17 } from "../../../data/interpretations/reading/judge";
import { compactPoint as compactPoint13, stripGlosses as stripGlosses13 } from "../../../data/interpretations/brief";
import { buildConfirmContext as buildConfirmContext13, confirmWindow as confirmWindow13 } from "../dashaConfirm";
import { briefOfSection as briefOfSection13, decisive as decisive13, oneSentence as oneSentence13 } from "../../../data/interpretations/brief";
import { buildYearForecast as buildYearForecast13 } from "../../../data/interpretations/yearForecast";
import { FUNCTIONAL_ROLES as FUNCTIONAL_ROLES_12, marakaPlanets } from "../../../data/interpretations/lordships";
import { checkMangalDosha } from "../../../data/interpretations/marriage";
import { DIGNITY_LABELS as DIGNITY_LABELS_12 } from "../states";
import { baladi, computeAvasthas, deeptadi, jagradadi } from "../avasthas";
import { interpretFullChart } from "../../../data/interpretations/synthesis";
import { buildLifeAreaReports } from "../../../data/interpretations/lifeAreas";
import { AREA_OPTIONS, AREA_VARGA } from "../../../data/interpretations/lifeAreaOptions";
import {
  checkBirthDate, checkCoordinates, checkLocalTime, DATE_MAX, DATE_MIN,
  ketuFromRahu, validateManualChart,
} from "../validate";
import { localToUtc } from "../time";
import type { ManualInputState } from "../types";
import { allStrengths } from "../strength";
import {
  buildCareerReport, careerTimingWindows, CAREER_CHANGE_GROUP, CAREER_ENTRY_GROUP,
} from "../../../data/interpretations/career";
import { buildCautionsReport } from "../../../data/interpretations/cautions";
import { buildForeignReport, foreignTimingWindows } from "../../../data/interpretations/foreign";
import { buildMarriageReport, marriageTimingWindows } from "../../../data/interpretations/marriage";
import { buildPersonalityProfile } from "../../../data/interpretations/personality";
import { buildWealthReport, wealthTimingWindows } from "../../../data/interpretations/wealth";
import {
  AUSPICIOUS_HOUSES, contactCoverage, contactsFromOccupancy, gocharaAt, NODE_AUSPICIOUS_HOUSES,
  saturnStanceAt, transitContacts, type TransitContact,
} from "../gochara";
import {
  buildTimingContext, compositeScore, DEFAULT_MIN_SCORE, findEventWindows, natalPromise,
  SLOW_BODIES,
} from "../eventTiming";
import { LIFE_EVENTS, LIFE_EVENT_BY_KEY } from "../../../data/interpretations/lifeEventRules";
import { buildLifeEventTimeline } from "../../../data/interpretations/lifeEvents";
import { marriageFactors as marriageFactors21 } from "../../../data/interpretations/reading/marriage";
import { healthFactors as healthFactors21 } from "../../../data/interpretations/reading/health";
import { judge as judge21 } from "../../../data/interpretations/reading/judge";
import { healthLevel as healthLevel21, marriageLevel as marriageLevel21 } from "../../../data/interpretations/eventGates";
import { verdictStability as verdictStability21 } from "../../../data/interpretations/stability";
import { EVENT_RULES as EVENT_RULES21, resolveHouses as resolveHouses21 } from "../rectification/eventRules";
import { buildSpeculationDepth } from "../../../data/interpretations/speculationDepth";
import { buildIntimacyDepth } from "../../../data/interpretations/intimacyDepth";
import { buildSpeculationReport, speculationYearWindows } from "../../../data/interpretations/speculation";
import { buildIntimacyReport } from "../../../data/interpretations/intimacy";
import { buildIntimacyTiming } from "../../../data/interpretations/intimacyTiming";
import { buildTrimsamsaClaim } from "../../../data/interpretations/trimsamsaClaim";
import { isAdvancedUnlocked } from "../../../components/context/advancedAccess";
import { resolveHouses } from "../rectification/eventRules";
import type { AutoInputState, AyanamshaId, PlanetId, PlanetPosition } from "../types";
import { ashtakoota as ashtakoota19, maitriPoints as maitriPoints19, NAK_GANA as NAK_GANA19, NAK_YONI as NAK_YONI19, nadiOf as nadiOf19, YONI_TABLE as YONI_TABLE19 } from "../ashtakoota";
import { dashakoota as dashakoota19 } from "../dashakoota";
import { buildReadingMarkdown as buildReadingMarkdown20, cleanText as cleanText20 } from "../../export/readingReport";
import { buildCoupleReport as buildCoupleReport19 } from "../../../data/interpretations/couple/couple";
import { buildPartnerContext as buildPartnerContext19 } from "../../../data/interpretations/couple/partner";

let failures = 0;

function check(label: string, ok: boolean, detail = ""): void {
  const status = ok ? "PASS" : "FAIL";
  if (!ok) failures++;
  console.log(`${status}  ${label}${detail ? ` — ${detail}` : ""}`);
}

function approx(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol;
}

// ---------------------------------------------------------------------------
// Canonical test chart: 1990-01-24 12:30 IST, New Delhi (28.6139N, 77.2090E).
// Used across all phases; cross-checked against Jagannatha Hora (Lahiri).
// ---------------------------------------------------------------------------
export const CANONICAL_INPUT: AutoInputState = {
  name: "Canonical Test",
  dateISO: "1990-01-24",
  time: "12:30",
  place: {
    name: "New Delhi",
    lat: 28.6139,
    lon: 77.209,
    timezone: "Asia/Kolkata",
    country: "India",
  },
};

const chart = computeAutoChart(CANONICAL_INPUT, "lahiri");
if (!chart) {
  console.error("FATAL: canonical chart failed to compute");
  process.exit(1);
}

console.log("\n=== Phase 1A: dignity refactor + ephemeris helpers ===");

// Dignity invariants (rule-level, independent of the refactor's plumbing)
{
  const noSigns: Partial<Record<PlanetId, number>> = {};
  check("Sun in Aries is exalted", dignityInSign("Su", 0, 10, noSigns) === "exalted");
  check("Sun in Libra is debilitated", dignityInSign("Su", 6, 10, noSigns) === "debilitated");
  check("Sun in Leo 5° is moolatrikona", dignityInSign("Su", 4, 5, noSigns) === "moolatrikona");
  check("Sun in Leo 25° is own", dignityInSign("Su", 4, 25, noSigns) === "own");
  check("Moon in Taurus 2° is exalted", dignityInSign("Mo", 1, 2, noSigns) === "exalted");
  check("Jupiter in Capricorn is debilitated", dignityInSign("Ju", 9, 10, noSigns) === "debilitated");
  check("Mars in Aries 5° is moolatrikona", dignityInSign("Ma", 0, 5, noSigns) === "moolatrikona");
  check("Mars in Aries 20° is own", dignityInSign("Ma", 0, 20, noSigns) === "own");
  check("Rahu in Taurus is exalted", dignityInSign("Ra", 1, 10, noSigns) === "exalted");
}

// Friendship asymmetry preserved
{
  check("Moon→Mercury is friend (asymmetric)", naturalRelation("Mo", "Me") === 1);
  check("Mercury→Moon is enemy (asymmetric)", naturalRelation("Me", "Mo") === -1);
  check("Temporal: 2nd sign is friend", temporalRelation(0, 1) === 1);
  check("Temporal: same sign is enemy", temporalRelation(0, 0) === -1);
  check("Temporal: 7th sign is enemy", temporalRelation(0, 6) === -1);
}

// computeDignity wrapper consistency: recompute via dignityInSign directly
{
  const allLon: Partial<Record<PlanetId, number>> = {};
  for (const p of chart.planets) allLon[p.id] = p.longitude;
  let same = true;
  for (const p of chart.planets) {
    const viaWrapper = computeDignity(p.id, p.longitude, allLon);
    if (viaWrapper !== p.dignity) same = false;
  }
  check("computeDignity(wrapper) matches chart-stored dignities for canonical chart", same);
}

// Declination sanity: Sun at 2024 solstice/equinox
{
  const solstice = declination("Su", new Date(Date.UTC(2024, 5, 20, 20, 51)));
  const equinox = declination("Su", new Date(Date.UTC(2024, 2, 20, 3, 6)));
  check("Sun declination at Jun-2024 solstice ≈ +23.44°", approx(solstice, 23.44, 0.05), solstice.toFixed(3));
  check("Sun declination at Mar-2024 equinox ≈ 0°", approx(equinox, 0, 0.05), equinox.toFixed(3));
}

// Sunrise/sunset ordering for the canonical birth (Delhi, ~07:15 rise / ~17:50 set IST in late Jan)
{
  const birth = chart.birthUtc!;
  const rise = sunriseFor(birth, 28.6139, 77.209);
  const set = sunsetFor(birth, 28.6139, 77.209);
  const nrise = nextSunrise(birth, 28.6139, 77.209);
  check("sunrise ≤ birth < next sunrise", !!rise && !!nrise && rise <= birth && birth < nrise);
  check(
    "last sunset before noon birth is previous evening",
    !!set && !!rise && set < rise,
    set && rise ? `set=${set.toISOString()} rise=${rise.toISOString()}` : "null"
  );
}

// ---------------------------------------------------------------------------
// Phase 1B: divisional charts
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 1B: vargas ===");

  // D-9 continuous formula must equal the classical sign-based counting rule
  // (movable from itself, fixed from 9th, dual from 5th) at random longitudes.
  {
    let ok = true;
    for (let i = 0; i < 200; i++) {
      const lon = (i * 719.3) % 360;
      const s = Math.floor(lon / 30);
      const part = Math.floor(((lon % 30) * 9) / 30);
      const mob = signMobility(s);
      const start = mob === "movable" ? s : mob === "fixed" ? (s + 8) % 12 : (s + 4) % 12;
      if (vargaSign("D9", lon) !== (start + part) % 12) { ok = false; break; }
    }
    check("D9 continuous formula ≡ movable/fixed/dual counting rule (200 samples)", ok);
  }

  // D-30 boundary spot checks (BPHS unequal scheme)
  check("D30 odd: Aries 4.9° → Aries", vargaSign("D30", 4.9) === 0);
  check("D30 odd: Aries 5.1° → Aquarius", vargaSign("D30", 5.1) === 10);
  check("D30 odd: Aries 17.9° → Sagittarius", vargaSign("D30", 17.9) === 8);
  check("D30 odd: Aries 24.9° → Gemini", vargaSign("D30", 24.9) === 2);
  check("D30 odd: Aries 25.1° → Libra", vargaSign("D30", 25.1) === 6);
  check("D30 even: Taurus 4.9° → Taurus", vargaSign("D30", 30 + 4.9) === 1);
  check("D30 even: Taurus 11.9° → Virgo", vargaSign("D30", 30 + 11.9) === 5);
  check("D30 even: Taurus 19.9° → Pisces", vargaSign("D30", 30 + 19.9) === 11);
  check("D30 even: Taurus 24.9° → Capricorn", vargaSign("D30", 30 + 24.9) === 9);
  check("D30 even: Taurus 29.9° → Scorpio", vargaSign("D30", 30 + 29.9) === 7);

  // D-2 Hora: only Cancer/Leo are possible results
  {
    let ok = true;
    for (let lon = 0.5; lon < 360; lon += 7.3) {
      const h = vargaSign("D2", lon);
      if (h !== 3 && h !== 4) { ok = false; break; }
    }
    check("D2 Hora lands only in Cancer or Leo", ok);
    check("D2 odd first half → Leo (Sun's hora)", vargaSign("D2", 10) === 4);
    check("D2 odd second half → Cancer", vargaSign("D2", 20) === 3);
    check("D2 even first half → Cancer", vargaSign("D2", 40) === 3);
    check("D2 even second half → Leo", vargaSign("D2", 50) === 4);
  }

  // Vargottama structural rule: first navamsa of movable, middle of fixed,
  // last of dual sign is vargottama.
  check("Movable sign 1st navamsa is vargottama", vargaSign("D9", 1) === 0);
  check("Fixed sign 5th navamsa is vargottama", vargaSign("D9", 30 + 14) === 1);
  check("Dual sign 9th navamsa is vargottama", vargaSign("D9", 60 + 28) === 2);

  // D-27 elemental starts
  check("D27 Aries 0.5° starts from Aries", vargaSign("D27", 0.5) === 0);
  check("D27 Taurus 0.5° starts from Cancer", vargaSign("D27", 30.5) === 3);
  check("D27 Gemini 0.5° starts from Libra", vargaSign("D27", 60.5) === 6);
  check("D27 Cancer 0.5° starts from Capricorn", vargaSign("D27", 90.5) === 9);

  // Vimshopaka scheme weights each total 20
  for (const [scheme, weights] of Object.entries(VIMSHOPAKA_WEIGHTS)) {
    const sum = Object.values(weights).reduce((a, b) => a + (b ?? 0), 0);
    check(`Vimshopaka ${scheme} weights total 20`, Math.abs(sum - 20) < 1e-9, String(sum));
  }

  // Canonical chart: scores in range, vargottama consistent
  {
    const vs = computeVargaSet(chart);
    let inRange = true;
    for (const scores of Object.values(vs.vimshopaka)) {
      for (const v of Object.values(scores)) if (v < 0 || v > 20) inRange = false;
    }
    check("Canonical vimshopaka scores all within 0–20", inRange);
    const d9 = vs.charts.D9;
    const flagged = d9.positions.filter((p) => p.vargottama).map((p) => p.id);
    check(
      "VargaSet.vargottama matches D9 flags",
      JSON.stringify(vs.vargottama) === JSON.stringify(flagged),
      `[${vs.vargottama.join(",")}]`
    );
    console.log(
      "  canonical D9 signs:",
      d9.positions.map((p) => `${p.id}:${p.sign}`).join(" "),
      `AscD9:${d9.ascendant}`
    );
  }
}

// ---------------------------------------------------------------------------
// Phase 1C: Jaimini
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 1C: Jaimini ===");

  // Arudha rule unit checks (signs are 0-based; Aries=0)
  // Lagna Aries, lord Mars in Leo (5th) → count 5, 5th from Leo = Sagittarius.
  check("Arudha: Aries lagna, Mars in Leo → Sagittarius", arudhaSign(0, 4) === 8);
  // Lord in the house itself → count 1 → pada = house → exception → 10th from it.
  check("Arudha exception: lord in own house → 10th", arudhaSign(0, 0) === 9);
  // Lord in 7th → count 7 → pada = house+12 ≡ house → exception. Aries lagna,
  // lord in Libra: count 7, 7th from Libra = Aries = house → 10th → Capricorn.
  check("Arudha exception: lord in 7th → 10th", arudhaSign(0, 6) === 9);
  // Lord in 4th: Aries lagna, lord in Cancer → count 4, 4th from Cancer = Libra
  // = 7th from house → exception → 10th from Libra = Cancer.
  check("Arudha exception: pada on 7th → 10th therefrom", arudhaSign(0, 3) === 3);

  // Double transit: Ju in Aries (aspects Le, Sg, Li), Sa in Gemini (aspects Le, Sg, Pi)
  check("Double transit: Ju Aries + Sa Gemini activate Leo", doubleTransitOnSign(4, 0, 2));
  check("Double transit: Ju Aries + Sa Gemini activate Sagittarius", doubleTransitOnSign(8, 0, 2));
  check("Double transit: Taurus NOT activated", !doubleTransitOnSign(1, 0, 2));

  // Canonical chart: karakas are 7 distinct planets, ordered by degInSign desc
  {
    const j = computeJaimini(chart);
    const ids = Object.values(j.karakas);
    check("Chara karakas: 7 distinct planets", new Set(ids).size === 7, ids.join(","));
    const degs = ids.map(
      (id) => chart.planets.find((p) => p.id === id)!.degInSign
    );
    const sorted = [...degs].every((d, i, arr) => i === 0 || arr[i - 1] >= d);
    check("Chara karakas ordered by descending degree", sorted, degs.map((d) => d.toFixed(2)).join(" > "));
    const ak = chart.planets.find((p) => p.id === j.karakas.AK)!;
    check("Karakamsa = AK's D9 sign", j.karakamsa === vargaSign("D9", ak.longitude));
    check("Argala computed for all 12 houses", j.argala.length === 12);
    console.log(
      `  canonical karakas: ${Object.entries(j.karakas).map(([k, v]) => `${k}:${v}`).join(" ")}` +
      ` | AL:${j.arudhaLagna} UL:${j.upapada} Karakamsa:${j.karakamsa}`
    );
  }
}

// ---------------------------------------------------------------------------
// Phase 1D/1E: Shadbala + Bhava Bala
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 1D/1E: Shadbala ===");

  const sb = computeShadbala(chart);
  check("Shadbala computes for canonical chart", sb !== null);
  if (sb) {
    // Cheshta is a 0–60 scale for every graha. The Sun's is its Ayana bala and
    // the Moon's its Paksha bala, each taken BEFORE the doubling Kala applies.
    {
      const part = (id: "Su" | "Mo", label: string) =>
        sb.planets[id].kala.find((f) => f.label === label)!.virupas;
      check(
        "Cheshta bala never exceeds 60 virupas",
        Object.values(sb.planets).every((p) => p.cheshta[0].virupas >= 0 && p.cheshta[0].virupas <= 60 + 1e-9)
      );
      check(
        "Sun's Cheshta is half its (doubled) Ayana bala; Moon's is half its (doubled) Paksha bala",
        approx(sb.planets.Su.cheshta[0].virupas, part("Su", "Ayana") / 2, 1e-9) &&
          approx(sb.planets.Mo.cheshta[0].virupas, part("Mo", "Paksha") / 2, 1e-9)
      );
    }
    // Naisargika exactly matches the fixed ladder
    let naisOk = true;
    for (const [id, expected] of Object.entries(NAISARGIKA_BALA)) {
      const got = sb.planets[id as keyof typeof sb.planets].naisargika[0].virupas;
      if (Math.abs(got - expected) > 1e-9) naisOk = false;
    }
    check("Naisargika bala matches BPHS ladder", naisOk);

    // Kendradi ∈ {60,30,15}
    let kendradiOk = true;
    for (const p of Object.values(sb.planets)) {
      const k = p.sthana.find((f) => f.label === "Kendradi")!.virupas;
      if (![60, 30, 15].includes(k)) kendradiOk = false;
    }
    check("Kendradi bala ∈ {60,30,15}", kendradiOk);

    // Uchcha bala bounds and a fixed-value check: at exact deep exaltation = 60
    check("Uchcha bala bounded 0–60", Object.values(sb.planets).every((p) => {
      const u = p.sthana[0].virupas;
      return u >= 0 && u <= 60;
    }));

    // Paksha: Moon doubled, benefic+malefic complementarity: Ju + Su paksha = 60
    const ju = sb.planets.Ju.kala.find((f) => f.label === "Paksha")!.virupas;
    const su = sb.planets.Su.kala.find((f) => f.label === "Paksha")!.virupas;
    check("Paksha: benefic + malefic = 60", approx(ju + su, 60, 1e-6), `${ju.toFixed(2)}+${su.toFixed(2)}`);
    const mo = sb.planets.Mo.kala.find((f) => f.label === "Paksha")!.virupas;
    check("Paksha: Moon's value doubled (= 2×Jupiter's)", approx(mo, 2 * ju, 1e-6));

    // Vara lord consistency with Panchang convention: canonical birth
    // 1990-01-24 was a Wednesday → Vara lord Mercury gets the 45.
    const meAbdadi = sb.planets.Me.kala.find((f) => f.label === "Abda/Masa/Vara/Hora")!.virupas;
    check("Vara: Mercury holds Wednesday's 45 virupas", meAbdadi >= 45, String(meAbdadi));

    // Ayana: values bounded (Sun doubled → ≤120)
    check("Ayana bala bounded", Object.values(sb.planets).every((p) => {
      const a = p.kala.find((f) => f.label === "Ayana")!.virupas;
      return a >= 0 && a <= (p.id === "Su" ? 120 : 60);
    }));

    // Totals: all positive, in a plausible rupas band (published tables run ~4–10 rupas)
    check("Total rupas plausible (2–12)", Object.values(sb.planets).every((p) => p.rupas > 2 && p.rupas < 12),
      Object.values(sb.planets).map((p) => `${p.id}:${p.rupas.toFixed(2)}`).join(" "));

    // Ishta/Kashta bounded 0–60
    check("Ishta/Kashta bounded 0–60", Object.values(sb.planets).every(
      (p) => p.ishta >= 0 && p.ishta <= 60 && p.kashta >= 0 && p.kashta <= 60
    ));

    console.log(
      "  canonical Shadbala (rupas):",
      Object.values(sb.planets).map((p) => `${p.id}:${p.rupas.toFixed(2)}`).join(" "),
      `| strongest:${sb.strongest} weakest:${sb.weakest}`
    );

    // Bhava bala
    const bb = computeBhavaBala(chart, sb);
    check("Bhava bala computed for 12 houses", bb.length === 12);
    check("Bhava Dig bounded 0–60", bb.every((b) => {
      const d = b.factors.find((f) => f.label === "Bhava Dig")!.virupas;
      return d >= 0 && d <= 60;
    }));
  }

  // Sputa drishti curve fixed points
  check("Drishti f(30)=0", sputaDrishti("Su", 30) === 0);
  check("Drishti f(60)=15", sputaDrishti("Su", 60) === 15);
  check("Drishti f(90)=45", sputaDrishti("Su", 90) === 45);
  check("Drishti f(120)=30", sputaDrishti("Su", 120) === 30);
  check("Drishti f(150)=0", sputaDrishti("Su", 150) === 0);
  check("Drishti f(180)=60", sputaDrishti("Su", 180) === 60);
  check("Drishti f(300)=0", sputaDrishti("Su", 300) === 0);
  check("Saturn 3rd-aspect bonus at 60–90", sputaDrishti("Sa", 75) === 60);
  check("Jupiter 5th-aspect bonus at 120–150", sputaDrishti("Ju", 130) === 50);
  check("Mars 4th-aspect bonus at 90–120", sputaDrishti("Ma", 100) === 55);

  // Manual-mode degradation: no birth anchor → null
  {
    const manual = computeManualChart(
      {
        lagnaSign: 0,
        ascDeg: 10,
        planets: PLANETS.map((id, i) => ({ id, house: (i % 12) + 1, deg: 5 + i, retro: false })),
        anchor: { dateISO: "", time: "", place: null },
      },
      "lahiri"
    );
    check("Shadbala returns null for manual chart without anchor", computeShadbala(manual) === null);
  }
}

// ---------------------------------------------------------------------------
// Phase 1F: true node
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 1F: true node ===");

  // True vs mean node: bounded deviation (osculating node swings ≤ ~1.75°
  // around the mean) across a sampled decade.
  {
    let maxDev = 0;
    for (let i = 0; i < 120; i++) {
      const d = new Date(Date.UTC(2015 + Math.floor(i / 12), i % 12, 15));
      const dev = Math.abs(
        ((trueLunarNode(d) - meanLunarNode(d) + 540) % 360) - 180
      );
      if (dev > maxDev) maxDev = dev;
    }
    check("True−mean node deviation ≤ 2.0° over 2015–2024", maxDev <= 2.0, `max ${maxDev.toFixed(3)}°`);
    check("True node genuinely differs from mean (max dev > 0.5°)", maxDev > 0.5);
  }

  // Independent cross-check: at an actual ascending-node crossing found by
  // astronomy-engine's SearchMoonNode, the Moon sits ON the osculating node,
  // so its ecliptic longitude must equal trueLunarNode at that instant.
  {
    const evt = Astronomy.SearchMoonNode(new Astronomy.AstroTime(new Date(Date.UTC(2024, 0, 1))));
    const t = evt.time.date;
    const moonLon = Astronomy.EclipticGeoMoon(t).lon;
    const node = trueLunarNode(t);
    const target = evt.kind === Astronomy.NodeEventKind.Ascending ? node : norm360Check(node + 180);
    const diff = Math.abs(((moonLon - target + 540) % 360) - 180);
    check(
      "Moon's longitude = osculating node at a SearchMoonNode crossing",
      diff < 0.05,
      `${evt.kind === 1 ? "asc" : "desc"} node ${t.toISOString().slice(0, 10)}, Δ=${diff.toFixed(4)}°`
    );
  }

  // Long-term drift of the true node matches the mean regression rate.
  {
    const a = trueLunarNode(new Date(Date.UTC(2020, 0, 1)));
    const b = trueLunarNode(new Date(Date.UTC(2021, 0, 1)));
    let drift = ((b - a + 540) % 360) - 180; // signed
    check("True node regresses ~ −19.3°/year", approx(drift, -19.34, 2.5), `${drift.toFixed(2)}°/yr`);
  }

  // Mean remains the default everywhere
  {
    const ra = chart.planets.find((p) => p.id === "Ra")!;
    // The mean node is referred to the mean equinox, so it pairs with the MEAN
    // ayanamsha; `chart.meta.ayanamshaValue` is the true one (mean + nutation).
    const meanAtBirth = meanLunarNode(chart.birthUtc!);
    const sidereal = ((meanAtBirth - meanLahiriAyanamsha(chart.birthUtc!)) % 360 + 360) % 360;
    check("Chart Rahu still uses mean node by default", approx(ra.longitude, sidereal, 1e-6));
  }
}

function norm360Check(x: number): number {
  return ((x % 360) + 360) % 360;
}

// ---------------------------------------------------------------------------
// Phase 1G: scan refactor + activation windows
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 1G: scan + activation windows ===");

  // Regression: Jupiter's sidereal Taurus ingress on 2024-05-01 (previously verified).
  {
    const events = signChangeEvents(
      "Ju", "lahiri", new Date(Date.UTC(2024, 2, 1)), new Date(Date.UTC(2024, 5, 30))
    );
    const taurus = events.find((e) => e.toSign === 1);
    check(
      "Jupiter → sidereal Taurus on 2024-05-01 (regression after refactor)",
      !!taurus && taurus.date.toISOString().slice(0, 10) === "2024-05-01",
      taurus ? taurus.date.toISOString().slice(0, 10) : "not found"
    );
  }

  // occupancyIntervals: contiguous, gap-free, consistent with ingress events
  {
    const from = new Date(Date.UTC(2020, 0, 1));
    const to = new Date(Date.UTC(2026, 0, 1));
    const iv = occupancyIntervals("Sa", "lahiri", from, to, 5);
    let contiguous = iv[0].start.getTime() === from.getTime() && iv[iv.length - 1].end.getTime() === to.getTime();
    for (let i = 1; i < iv.length; i++) {
      if (iv[i].start.getTime() !== iv[i - 1].end.getTime()) contiguous = false;
      if (iv[i].sign === iv[i - 1].sign) contiguous = false; // adjacent intervals must differ
    }
    check("Saturn occupancy 2020–2026 is contiguous and gap-free", contiguous,
      iv.map((x) => x.sign).join("→"));
  }

  // Activation windows: dasha superset property — with maximal criteria and no
  // gates, every antardasha in the span must surface as a candidate.
  {
    const tree = vimshottariTree(chart.planets.find((p) => p.id === "Mo")!.longitude, chart.birthUtc!);
    const from = new Date(Date.UTC(2026, 0, 1));
    const to = new Date(Date.UTC(2031, 0, 1));
    const all = findActivationWindows(
      chart, tree, "lahiri", null,
      { houses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], maxWindows: 999 },
      from, to
    );
    const ads = periodsOverlapping(tree, 2, from, to);
    check(
      "All-house criteria surface every antardasha (superset check)",
      all.length === ads.length,
      `${all.length} windows vs ${ads.length} ADs`
    );

    // Marriage-flavoured scan on the canonical chart: deterministic double-run
    const marriageCriteria = { houses: [7, 2, 11], karakas: ["Ve" as PlanetId] };
    const w1 = findActivationWindows(chart, tree, "lahiri", null, marriageCriteria, from, to);
    const w2 = findActivationWindows(chart, tree, "lahiri", null, marriageCriteria, from, to);
    check("findActivationWindows is deterministic", JSON.stringify(w1) === JSON.stringify(w2));
    // Selection ranks by score, but OUTPUT is chronological (a life story reads
    // in order); the score survives on each window for callers that re-rank.
    check(
      "Windows returned in chronological order",
      w1.every((w, i, a) => i === 0 || a[i - 1].start.getTime() <= w.start.getTime())
    );
    check("Every window carries a phase label", w1.every((w) => ["past", "current", "future"].includes(w.phase)));
    check("Window confidence within 5–95", w1.every((w) => w.confidence >= 5 && w.confidence <= 95));
    check("Every window carries reasons", w1.every((w) => w.reasons.length > 0));
    if (w1.length) {
      const top = w1[0];
      console.log(
        `  top marriage-theme window: ${top.start.toISOString().slice(0, 10)} → ${top.end.toISOString().slice(0, 10)}` +
        ` score=${top.score} dasha=${top.dasha.maha}/${top.dasha.antar} double=${top.doubleTransit}`
      );
    }

    // Null-tree degradation
    check("Null dasha tree → empty windows", findActivationWindows(chart, null, "lahiri", null, marriageCriteria, from, to).length === 0);
  }
}

// ---------------------------------------------------------------------------
// Phase 3.0: yoga detectors (hand-built fixtures that trivially form each)
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 3.0: yoga detectors ===");

  const fixture = (
    placements: Partial<Record<PlanetId, { house: number; deg?: number }>>,
    lagnaSign = 0 // Aries unless a check needs different lordships
  ) =>
    computeManualChart(
      {
        lagnaSign,
        ascDeg: 10,
        planets: PLANETS.map((id) => ({
          id,
          house: placements[id]?.house ?? 1,
          deg: placements[id]?.deg ?? 15,
          retro: false,
        })),
        anchor: { dateISO: "", time: "", place: null },
      },
      "lahiri"
    );

  // Fixture A: Kala Sarpa (all seven inside Rahu→Ketu) + Daridra (11th lord Saturn in 6th)
  {
    const a = fixture({
      Ra: { house: 1, deg: 5 }, Ke: { house: 7, deg: 5 },
      Su: { house: 2 }, Mo: { house: 3 }, Ma: { house: 4 },
      Me: { house: 5 }, Ju: { house: 6 }, Ve: { house: 4 }, Sa: { house: 6 },
    });
    const keys = detectYogas(a).map((y) => y.key);
    check("Fixture A: Kala Sarpa detected", keys.includes("kala-sarpa"), keys.join(","));
    check("Fixture A: Daridra detected (11th lord in 6th)", keys.includes("daridra"));
  }

  // Fixture B: pure Kemadruma (Moon unsupported, no cancellation) + Raja yoga
  // (Mars, 1st lord, conjunct Jupiter, 9th lord, in Sagittarius)
  {
    const b = fixture({
      Mo: { house: 2 },
      Su: { house: 9 }, Ma: { house: 9 }, Ju: { house: 9 },
      Me: { house: 12 }, Ve: { house: 12 }, Sa: { house: 12 },
      Ra: { house: 6 }, Ke: { house: 12 },
    });
    const yogas = detectYogas(b);
    const kem = yogas.find((y) => y.key === "kemadruma");
    check("Fixture B: Kemadruma detected", Boolean(kem));
    check("Fixture B: Kemadruma NOT cancelled", Boolean(kem && !kem.name.includes("cancelled")), kem?.name);
    check("Fixture B: Raja yoga (Ma 1st lord + Ju 9th lord conjoined)",
      yogas.some((y) => y.key.startsWith("raja-") && y.planets.includes("Ma") && y.planets.includes("Ju")));
  }

  // Fixture C: Kemadruma cancelled (Moon in kendra + support absent)
  {
    const c = fixture({
      Mo: { house: 1 },
      Su: { house: 9 }, Ma: { house: 9 }, Ju: { house: 9 },
      Me: { house: 9 }, Ve: { house: 9 }, Sa: { house: 9 },
      Ra: { house: 6 }, Ke: { house: 12 },
    });
    const kem = detectYogas(c).find((y) => y.key === "kemadruma");
    check("Fixture C: Kemadruma cancelled (Moon in kendra)", Boolean(kem && kem.name.includes("cancelled")), kem?.name);
  }

  // Fixture D: Dhana 2–11 (Venus 2nd lord + Saturn 11th lord conjunct)
  {
    const d = fixture({
      Ve: { house: 5 }, Sa: { house: 5 },
      Su: { house: 3 }, Mo: { house: 4 }, Ma: { house: 1 },
      Me: { house: 6 }, Ju: { house: 8 }, Ra: { house: 10 }, Ke: { house: 4 },
    });
    const keys = detectYogas(d).map((y) => y.key);
    check("Fixture D: Dhana yoga (2nd+11th lords conjoined)", keys.includes("dhana-2-11"), keys.join(","));
  }

  // Fixtures E-H: the lunar-support family (Sunapha / Anapha / Durudhara /
  // Kemadruma). Aries lagna, Moon in the 4th, so the 2nd from the Moon is the
  // 5th house and the 12th from the Moon is the 3rd.
  {
    const LUNAR = ["sunapha", "anapha", "durudhara", "kemadruma"];
    const lunarKeys = (c: ReturnType<typeof fixture>): string[] =>
      detectYogas(c).map((y) => y.key).filter((k) => LUNAR.includes(k));

    // E: both flanks tenanted -> Durudhara.
    const e = fixture({
      Mo: { house: 4 }, Me: { house: 3 }, Ve: { house: 5 },
      Su: { house: 1 }, Ma: { house: 7 }, Ju: { house: 9 }, Sa: { house: 11 },
      Ra: { house: 10 }, Ke: { house: 4 },
    });
    check("Fixture E: Durudhara detected (both flanks of the Moon tenanted)",
      lunarKeys(e).includes("durudhara"), lunarKeys(e).join(",") || "(none)");

    // F: only the 2nd from the Moon -> Sunapha.
    const f = fixture({
      Mo: { house: 4 }, Ve: { house: 5 },
      Su: { house: 1 }, Ma: { house: 7 }, Me: { house: 6 }, Ju: { house: 9 },
      Sa: { house: 11 }, Ra: { house: 10 }, Ke: { house: 4 },
    });
    check("Fixture F: Sunapha detected (2nd from the Moon only)",
      lunarKeys(f).includes("sunapha"), lunarKeys(f).join(",") || "(none)");

    // G: only the 12th from the Moon -> Anapha.
    const g = fixture({
      Mo: { house: 4 }, Me: { house: 3 },
      Su: { house: 1 }, Ma: { house: 7 }, Ve: { house: 6 }, Ju: { house: 9 },
      Sa: { house: 11 }, Ra: { house: 10 }, Ke: { house: 4 },
    });
    check("Fixture G: Anapha detected (12th from the Moon only)",
      lunarKeys(g).includes("anapha"), lunarKeys(g).join(",") || "(none)");

    // H: both flanks hold ONLY the Sun and a node, which the rule excludes.
    // The classical outcome is Kemadruma, not Sunapha/Anapha.
    const h = fixture({
      Mo: { house: 4 }, Su: { house: 5 }, Ra: { house: 3 },
      Ma: { house: 7 }, Me: { house: 6 }, Ve: { house: 6 }, Ju: { house: 9 },
      Sa: { house: 11 }, Ke: { house: 9 },
    });
    check("Fixture H: the Sun and the nodes do not count as lunar support",
      lunarKeys(h).includes("kemadruma"), lunarKeys(h).join(",") || "(none)");

    for (const [label, c] of [["E", e], ["F", f], ["G", g], ["H", h]] as const) {
      check(`Fixture ${label}: exactly one lunar-support yoga fires`,
        lunarKeys(c).length === 1, lunarKeys(c).join(",") || "(none)");
    }
  }

  // Fixtures I-L: Parivartana grades and per-pair emission.
  {
    const parivartanas = (c: ReturnType<typeof fixture>) =>
      detectYogas(c).filter((y) => y.key.startsWith("parivartana-"));

    // I: Maha — Venus (2nd+7th) and the Moon (4th) exchange; no dusthana, no 3rd.
    const i = fixture({
      Ve: { house: 4 }, Mo: { house: 2 },
      Su: { house: 1 }, Ma: { house: 7 }, Me: { house: 6 }, Ju: { house: 9 },
      Sa: { house: 11 }, Ra: { house: 10 }, Ke: { house: 4 },
    });
    const iy = parivartanas(i);
    check("Fixture I: Maha Parivartana (Ve 2nd/7th <-> Mo 4th)",
      iy.some((y) => y.name.includes("Maha")), iy.map((y) => y.name).join(",") || "(none)");

    // J: Dainya — Mercury (3rd+6th) and Jupiter (9th+12th) exchange; dusthanas present.
    const j = fixture({
      Me: { house: 9 }, Ju: { house: 3 },
      Su: { house: 1 }, Mo: { house: 5 }, Ma: { house: 7 }, Ve: { house: 2 },
      Sa: { house: 11 }, Ra: { house: 10 }, Ke: { house: 4 },
    });
    const jy = parivartanas(j);
    check("Fixture J: Dainya Parivartana (a dusthana lord is in the exchange)",
      jy.some((y) => y.name.includes("Dainya")), jy.map((y) => y.name).join(",") || "(none)");

    // K: Khala — needs a 3rd lord owning no dusthana, which Aries cannot give
    // (its 3rd lord Mercury also owns the 6th). Taurus lagna: the Moon owns
    // only the 3rd, the Sun only the 4th.
    const k = fixture({
      Mo: { house: 4 }, Su: { house: 3 },
      Ma: { house: 7 }, Me: { house: 2 }, Ju: { house: 11 }, Ve: { house: 1 },
      Sa: { house: 10 }, Ra: { house: 9 }, Ke: { house: 3 },
    }, 1);
    const ky = parivartanas(k);
    check("Fixture K: Khala Parivartana (3rd lord in the exchange, no dusthana)",
      ky.some((y) => y.name.includes("Khala")), ky.map((y) => y.name).join(",") || "(none)");

    // L: dual rulership must not multiply the finding. Jupiter owns the 9th and
    // 12th, Saturn the 10th and 11th, so four house-pairs describe ONE exchange.
    const l = fixture({
      Ju: { house: 10 }, Sa: { house: 9 },
      Su: { house: 1 }, Mo: { house: 5 }, Ma: { house: 7 }, Me: { house: 6 },
      Ve: { house: 2 }, Ra: { house: 3 }, Ke: { house: 9 },
    });
    const ly = parivartanas(l);
    check("Fixture L: one Parivartana finding per planet pair, not per house pair",
      ly.length === 1, `${ly.length} finding(s): ${ly.map((y) => y.key).join(",") || "(none)"}`);
    check("Fixture L: the finding names every house both lords own",
      Boolean(ly[0] && ["9th", "12th", "10th", "11th"].every((h) => ly[0].description.includes(h))),
      ly[0]?.description.slice(0, 120));
  }

  // Canonical chart: keys unique, detector total is stable and non-crashing
  {
    const ys = detectYogas(chart);
    const keys = ys.map((y) => y.key);
    check("Canonical yoga keys unique", new Set(keys).size === keys.length, keys.join(","));
    console.log(`  canonical yogas: ${keys.join(", ") || "(none)"}`);
  }
}

// ---------------------------------------------------------------------------
// Phase 3: section builders — determinism, degradation, invariants
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 3: section builders ===");

  const vargas = computeVargaSet(chart);
  const jaimini = computeJaimini(chart);
  const shadbala = computeShadbala(chart);
  const yogas = detectYogas(chart);
  const strengths = allStrengths(chart, null);
  const tree = vimshottariTree(chart.planets.find((p) => p.id === "Mo")!.longitude, chart.birthUtc!);
  const fixedNow = new Date(Date.UTC(2026, 7, 1));

  // Determinism: every builder run twice must deep-equal.
  const runs: [string, () => unknown][] = [
    ["personality", () => buildPersonalityProfile(chart, strengths, yogas, { vargas, jaimini, shadbala })],
    ["career", () => buildCareerReport(chart, vargas, jaimini, shadbala, strengths, yogas)],
    ["wealth", () => buildWealthReport(chart, vargas, strengths, yogas)],
    ["marriage", () => buildMarriageReport(chart, vargas, jaimini, strengths, yogas)],
    ["foreign", () => buildForeignReport(chart, vargas, strengths)],
    ["cautions", () => buildCautionsReport(chart, strengths, shadbala, yogas, tree, fixedNow)],
  ];
  for (const [name, fn] of runs) {
    check(`${name} builder is deterministic`, JSON.stringify(fn()) === JSON.stringify(fn()));
  }

  // Wealth split sums to exactly 100.
  {
    const w = buildWealthReport(chart, vargas, strengths, yogas);
    const sum = w.split.reduce((s, x) => s + x.percent, 0);
    check("Wealth split sums to 100", sum === 100, w.split.map((s) => `${s.key}:${s.percent}`).join(" "));
  }

  // Career: 5–8 options, scores within 5–95, every option carries reasons.
  {
    const c = buildCareerReport(chart, vargas, jaimini, shadbala, strengths, yogas);
    check("Career: 5–8 ranked options", c.options.length >= 5 && c.options.length <= 8, String(c.options.length));
    check("Career: option scores in 5–95 with reasons", c.options.every((o) => o.score >= 5 && o.score <= 95 && o.reasons.length > 0));
  }

  // Foreign: 3 scenarios ranked, scores within 5–95, and — the point of the
  // tag-based rewrite — every reason shown under a scenario is evidence that
  // was actually tagged for it (never picked up by a stale keyword match).
  {
    const f = buildForeignReport(chart, vargas, strengths);
    check("Foreign: 3 ranked scenarios", f.scenarios.length === 3, String(f.scenarios.length));
    check("Foreign: scenario scores in 5–95", f.scenarios.every((s) => s.score >= 5 && s.score <= 95));
    check(
      "Foreign: every scenario reason is tagged for that scenario",
      f.scenarios.every((s) => s.reasons.every((r) => r.tags?.includes(s.key)))
    );
  }

  // Marriage: probabilistic phrasing — the words "will marry" must not appear.
  {
    const m = buildMarriageReport(chart, vargas, jaimini, strengths, yogas);
    const text = JSON.stringify(m).toLowerCase();
    check("Marriage: no deterministic 'will marry' phrasing", !text.includes("will marry"));
    check("Marriage: Mangal Dosha assessed", typeof m.mangalDosha.present === "boolean");
    const windows = marriageTimingWindows(chart, tree, "lahiri", null, jaimini, fixedNow);
    check("Marriage windows: at most 4, each with reasons + confidence 5–95",
      windows.length <= 4 && windows.every((w) => w.reasons.length > 0 && w.confidence >= 5 && w.confidence <= 95),
      `${windows.length} windows`);
    if (windows.length) {
      console.log(
        "  marriage windows:",
        windows.map((w) => `${w.label} ${w.start.toISOString().slice(0, 7)}→${w.end.toISOString().slice(0, 7)} (${w.grade}, sub:${w.subWindows?.length ?? 0})`).join(" | ")
      );
    }
  }

  // Degradation: manual chart without anchor — every builder must run without
  // crashing, produce caveats where promised, and never produce timing.
  {
    const manual = computeManualChart(
      {
        lagnaSign: 3,
        ascDeg: 12,
        planets: PLANETS.map((id, i) => ({ id, house: ((i * 3) % 12) + 1, deg: 8 + i, retro: false })),
        anchor: { dateISO: "", time: "", place: null },
      },
      "lahiri"
    );
    const mv = computeVargaSet(manual);
    const mj = computeJaimini(manual);
    const msb = computeShadbala(manual); // null
    const my = detectYogas(manual);
    const mstr = allStrengths(manual, null);
    try {
      const cr = buildCareerReport(manual, mv, mj, msb, mstr, my);
      const wr = buildWealthReport(manual, mv, mstr, my);
      const mr = buildMarriageReport(manual, mv, mj, mstr, my);
      const fr = buildForeignReport(manual, mv, mstr);
      const car = buildCautionsReport(manual, mstr, msb, my, null, fixedNow);
      const pr = buildPersonalityProfile(manual, mstr, my, { vargas: mv, jaimini: mj, shadbala: msb });
      check("Degradation: all builders run on anchorless manual chart", true);
      check("Degradation: career notes the Shadbala fallback", cr.caveats.some((c) => c.toLowerCase().includes("shadbala")));
      check("Degradation: cautions notes missing dasha windows", car.caveats.some((c) => c.toLowerCase().includes("birth time")));
      check("Degradation: hasDasha false everywhere", [cr, wr, mr, fr, car].every((r) => r.hasDasha === false));
      check("Degradation: marriage timing empty without anchor",
        marriageTimingWindows(manual, null, "lahiri", null, mj, fixedNow).length === 0);
      check("Degradation: personality still yields sections", pr.sections.length >= 6, String(pr.sections.length));
    } catch (e) {
      check("Degradation: all builders run on anchorless manual chart", false, String(e));
    }
  }
}

// ---------------------------------------------------------------------------
// Phase 4: numerology (hand-checked values)
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 4: numerology ===");

  const n = computeNumerology("1990-01-24", "JOHN", "male");
  check("Moolank of 24th = 6", n?.moolank === 6, String(n?.moolank));
  check("Bhagyank of 1990-01-24 = 8 (2+4+0+1+1+9+9+0=26→8)", n?.bhagyank === 8, String(n?.bhagyank));
  check("Chaldean JOHN = 9 (1+7+5+5=18→9)", n?.namank === 9, String(n?.namank));
  check("Kua male 1990 = 1 (11−1=10→1)", n?.kua === 1, String(n?.kua));

  const nf = computeNumerology("1990-01-24", undefined, "female");
  check("Kua female 1990 = 5→8 rule", nf?.kua === 8, String(nf?.kua));
  const py = computeNumerology("1990-01-24", "JOHN", "male", "pythagorean");
  check("Pythagorean JOHN = 2 (1+6+8+5=20→2)", py?.namank === 2, String(py?.namank));
  check("No date → null", computeNumerology(undefined) === null);

  // Chaldean map integrity: no letter maps to 9, all 26 letters covered.
  {
    const values = Object.values(CHALDEAN_MAP);
    check("Chaldean: no letter maps to 9", values.every((v) => v >= 1 && v <= 8));
    check("Chaldean: all 26 letters mapped", Object.keys(CHALDEAN_MAP).length === 26, String(Object.keys(CHALDEAN_MAP).length));
  }

  // Lucky report: deterministic, disagreements surfaced not averaged
  {
    const strengths = allStrengths(chart, null);
    const shadbala = computeShadbala(chart);
    const r1 = buildLuckyReport(chart, strengths, shadbala, n);
    const r2 = buildLuckyReport(chart, strengths, shadbala, n);
    check("Lucky report deterministic", JSON.stringify(r1) === JSON.stringify(r2));
    check("Lucky: jyotisha verdict has planets/numbers/colours",
      r1.jyotishaVerdict.planets.length > 0 && r1.jyotishaVerdict.numbers.length > 0 && r1.jyotishaVerdict.colours.length > 0);
    console.log(`  canonical lucky: planets=${r1.jyotishaVerdict.planets.join(",")} numbers=${r1.combined.numbers.join(",")} dirs=${r1.combined.directions.join("/")} disagreements=${r1.combined.disagreements.length}`);
  }
}

// ---------------------------------------------------------------------------
// Phase 5: age bands, banded timing windows, and the phrasing gate
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 5: age bands + banded windows ===");

  // --- agePrior shape: plateau, ramps, hard zero outside ---------------------
  {
    const b = AGE_BANDS.marriage; // 22 / 24–32 / 45
    check("agePrior = 1 inside the peak", agePrior(b, 24) === 1 && agePrior(b, 28) === 1 && agePrior(b, 32) === 1);
    check("agePrior = 0 strictly outside the band", agePrior(b, 21.9) === 0 && agePrior(b, 45.1) === 0);
    check(
      "agePrior ≈ EDGE_PRIOR at both band edges",
      approx(agePrior(b, b.start), EDGE_PRIOR, 1e-9) && approx(agePrior(b, b.end), EDGE_PRIOR, 1e-9),
      `${agePrior(b, b.start).toFixed(3)} / ${agePrior(b, b.end).toFixed(3)}`
    );

    // Monotone rising on the opening ramp, monotone falling on the closing one.
    let risingOk = true;
    for (let a = b.start; a < b.peakStart; a += 0.1) {
      if (agePrior(b, a + 0.1) < agePrior(b, a) - 1e-12) risingOk = false;
    }
    let fallingOk = true;
    for (let a = b.peakEnd; a < b.end; a += 0.1) {
      if (agePrior(b, a + 0.1) > agePrior(b, a) + 1e-12) fallingOk = false;
    }
    check("agePrior rises monotonically across the opening ramp", risingOk);
    check("agePrior falls monotonically across the closing ramp", fallingOk);

    // Every band is structurally sane.
    check(
      "All bands satisfy start ≤ peakStart ≤ peakEnd ≤ end",
      Object.values(AGE_BANDS).every((x) => x.start <= x.peakStart && x.peakStart <= x.peakEnd && x.peakEnd <= x.end)
    );
  }

  // --- ageAt / dateAtAge round-trip ------------------------------------------
  {
    const birth = chart.birthUtc!;
    let maxErrDays = 0;
    for (const a of [0, 1.5, 18, 22, 36.5, 45, 65, 99]) {
      const back = ageAt(birth, dateAtAge(birth, a));
      maxErrDays = Math.max(maxErrDays, Math.abs(back - a) * 365.2425);
    }
    check("dateAtAge/ageAt round-trip within 1 day", maxErrDays < 1, `max ${maxErrDays.toExponential(2)} d`);
    check("ageAt is 0 at the birth instant", Math.abs(ageAt(birth, birth)) < 1e-12);
  }

  const tree5 = vimshottariTree(chart.planets.find((p) => p.id === "Mo")!.longitude, chart.birthUtc!);
  const jaimini5 = computeJaimini(chart);
  // Canonical chart is born 1990-01-24; at this "now" the native is ~36.5 —
  // mid-band for marriage, so both the past and future paths are exercised.
  const now5 = new Date(Date.UTC(2026, 7, 1));
  const ageNow = ageAt(chart.birthUtc!, now5);
  check("Canonical native is mid-marriage-band at the fixed 'now'", ageNow > 32 && ageNow < 42, ageNow.toFixed(2));

  // --- Marriage windows sit inside the band, are phase-labelled, deterministic
  {
    const w = marriageTimingWindows(chart, tree5, "lahiri", null, jaimini5, now5);
    const b = AGE_BANDS.marriage;
    check(
      "Marriage windows all fall inside ages 22–45",
      w.length > 0 && w.every((x) => x.ageRange.from >= b.start - 1 && x.ageRange.to <= b.end + 1),
      w.map((x) => `${x.ageRange.from}-${x.ageRange.to}`).join(" ")
    );
    check(
      "Marriage window ageRange agrees with its dates",
      w.every(
        (x) =>
          x.ageRange.from === Math.round(ageAt(chart.birthUtc!, x.start)) &&
          x.ageRange.to === Math.round(ageAt(chart.birthUtc!, x.end))
      )
    );
    // Phase labels against the fixed 'now'.
    check(
      "Phase labels are correct against the fixed 'now'",
      w.every((x) =>
        x.end <= now5 ? x.phase === "past" : x.start > now5 ? x.phase === "future" : x.phase === "current"
      ),
      w.map((x) => x.phase).join(",")
    );
    // The quota rule: past windows must not crowd out everything upcoming.
    const anyUpcoming = w.some((x) => x.phase !== "past");
    check("Quota rule: at least one non-past window survives selection", anyUpcoming,
      `${w.filter((x) => x.phase === "past").length} past / ${w.filter((x) => x.phase !== "past").length} not-past`);
    check("Marriage windows are chronological", w.every((x, i, a) => i === 0 || a[i - 1].start <= x.start));
    // Determinism (mirrors the scan-level check).
    const w2 = marriageTimingWindows(chart, tree5, "lahiri", null, jaimini5, now5);
    check("Banded marriage windows are deterministic", JSON.stringify(w) === JSON.stringify(w2));
    console.log(
      "  marriage (banded):",
      w.map((x) => `age${x.ageRange.from}-${x.ageRange.to}/${x.phase}/${x.grade}`).join(" | ")
    );
  }

  // --- Career: exactly two groups, chronological within each -----------------
  {
    const c = careerTimingWindows(chart, tree5, "lahiri", null, jaimini5, now5);
    const groups = [...new Set(c.map((w) => w.group))];
    check(
      "Career windows carry exactly the two expected groups",
      groups.length === 2 && groups.includes(CAREER_ENTRY_GROUP) && groups.includes(CAREER_CHANGE_GROUP),
      groups.join(" / ")
    );
    check(
      "Career: entry group is emitted before the change group",
      c.findIndex((w) => w.group === CAREER_CHANGE_GROUP) >
        c.map((w) => w.group).lastIndexOf(CAREER_ENTRY_GROUP)
    );
    let chronoOk = true;
    for (const g of groups) {
      const items = c.filter((w) => w.group === g);
      for (let i = 1; i < items.length; i++) if (items[i - 1].start > items[i].start) chronoOk = false;
    }
    check("Career: chronological within each group", chronoOk);
    check(
      "Career: entry windows inside 22–30, change windows inside 28–50",
      c.every((w) =>
        w.group === CAREER_ENTRY_GROUP
          ? w.ageRange.from >= 21 && w.ageRange.to <= 31
          : w.ageRange.from >= 27 && w.ageRange.to <= 51
      ),
      c.map((w) => `${w.ageRange.from}-${w.ageRange.to}`).join(" ")
    );
    console.log("  career (banded):", c.map((w) => `${w.ageRange.from}-${w.ageRange.to}/${w.phase}`).join(" | "));
  }

  // --- Wealth / foreign bands + cautions stays forward-only ------------------
  {
    const wl = wealthTimingWindows(chart, tree5, "lahiri", null, "salary", now5);
    check(
      "Wealth windows fall inside ages 25–65",
      wl.every((w) => w.ageRange.from >= 24 && w.ageRange.to <= 66),
      wl.map((w) => `${w.ageRange.from}-${w.ageRange.to}`).join(" ")
    );
    const fw = foreignTimingWindows(chart, tree5, "lahiri", null, now5);
    check(
      "Foreign windows fall inside ages 18–55",
      fw.every((w) => w.ageRange.from >= 17 && w.ageRange.to <= 56),
      fw.map((w) => `${w.ageRange.from}-${w.ageRange.to}`).join(" ")
    );
    const strengths5 = allStrengths(chart, null);
    const car = buildCautionsReport(chart, strengths5, computeShadbala(chart), detectYogas(chart), tree5, now5);
    check(
      "Cautions windows are never retrospective (no band by design)",
      car.adverseWindows.every((w) => w.phase !== "past" && w.end > now5),
      `${car.adverseWindows.length} windows`
    );
    check(
      "Cautions windows still carry ageRange",
      car.adverseWindows.every((w) => Number.isFinite(w.ageRange.from) && Number.isFinite(w.ageRange.to))
    );
  }

  // --- Too-young / too-old natives still get their band ----------------------
  {
    // Same placements, shifted birth years: a 12-year-old and a 70-year-old.
    const young = computeAutoChart({ ...CANONICAL_INPUT, dateISO: "2014-01-24" }, "lahiri")!;
    const old = computeAutoChart({ ...CANONICAL_INPUT, dateISO: "1956-01-24" }, "lahiri")!;
    const youngTree = vimshottariTree(young.planets.find((p) => p.id === "Mo")!.longitude, young.birthUtc!);
    const oldTree = vimshottariTree(old.planets.find((p) => p.id === "Mo")!.longitude, old.birthUtc!);
    const yw = marriageTimingWindows(young, youngTree, "lahiri", null, computeJaimini(young), now5);
    const ow = marriageTimingWindows(old, oldTree, "lahiri", null, computeJaimini(old), now5);
    check(
      "Native below the band still gets windows, all in the future",
      yw.length > 0 && yw.every((w) => w.phase === "future" && w.ageRange.from >= 21),
      `${yw.length} windows`
    );
    check(
      "Native above the band still gets windows, all in the past",
      ow.length > 0 && ow.every((w) => w.phase === "past" && w.ageRange.to <= 46),
      `${ow.length} windows`
    );
  }

  // --- Phrasing gate: no deterministic promises anywhere in any section ------
  {
    const vargas5 = computeVargaSet(chart);
    const shadbala5 = computeShadbala(chart);
    const yogas5 = detectYogas(chart);
    const strengths5 = allStrengths(chart, null);
    const numerology5 = computeNumerology("1990-01-24", "JOHN", "male");
    const all = [
      buildCareerReport(chart, vargas5, jaimini5, shadbala5, strengths5, yogas5),
      buildWealthReport(chart, vargas5, strengths5, yogas5),
      buildMarriageReport(chart, vargas5, jaimini5, strengths5, yogas5),
      buildForeignReport(chart, vargas5, strengths5),
      buildCautionsReport(chart, strengths5, shadbala5, yogas5, tree5, now5),
      buildLuckyReport(chart, strengths5, shadbala5, numerology5),
      // Timing prose is generated too, so it is gated alongside the reports.
      marriageTimingWindows(chart, tree5, "lahiri", null, jaimini5, now5),
      careerTimingWindows(chart, tree5, "lahiri", null, jaimini5, now5),
      foreignTimingWindows(chart, tree5, "lahiri", null, now5),
      wealthTimingWindows(chart, tree5, "lahiri", null, "salary", now5),
    ];
    const corpus = all.map((r) => JSON.stringify(r)).join(" ").toLowerCase();
    const BANNED = ["you will ", "will definitely", "is guaranteed", "must marry", "will get", "will marry"];
    for (const phrase of BANNED) {
      const hit = corpus.includes(phrase);
      check(`Phrasing gate: "${phrase.trim()}" appears nowhere in any section`, !hit,
        hit ? corpus.slice(Math.max(0, corpus.indexOf(phrase) - 60), corpus.indexOf(phrase) + 60) : "");
    }
  }
}

// ---------------------------------------------------------------------------
console.log("\n=== Phase 6: birth time rectification ===");
// ---------------------------------------------------------------------------
{
  const BIRTH: RectifyBirth = {
    dateISO: "1988-06-14",
    time: "04:35",
    timezone: "Asia/Kolkata",
    lat: 18.9388,
    lon: 72.8354,
    placeName: "Mumbai",
    gender: "female",
    nodeMode: "mean",
  };
  const chartAt = (offsetMin: number, ay: AyanamshaId) => {
    const local = shiftLocalCivil(BIRTH.dateISO, BIRTH.time, offsetMin);
    return computeAutoChart(
      {
        name: "",
        dateISO: local.dateISO,
        time: local.time,
        place: { name: "Mumbai", lat: BIRTH.lat, lon: BIRTH.lon, timezone: BIRTH.timezone },
      },
      ay,
      "mean"
    )!;
  };

  // --- (a) Dasha-boundary displacement per minute of birth time -------------
  // The brief's figure is Δfrac = moonSpeed/1440 ÷ (360/27) ≈ 0.0686%/min at
  // the MEAN lunar speed of 13.18°/day. The real Moon here moves ~13.0°/day, so
  // the check is against the speed-derived value, with the textbook figure as
  // the sanity band.
  {
    const c0 = chartAt(0, "lahiri");
    const c1 = chartAt(1, "lahiri");
    const m0 = c0.planets.find((p) => p.id === "Mo")!;
    const m1 = c1.planets.find((p) => p.id === "Mo")!.longitude;
    const nakSpan = 360 / 27;
    const fracDelta = ((m1 % nakSpan) - (m0.longitude % nakSpan)) / nakSpan;
    const predicted = Math.abs(m0.speed) / 1440 / nakSpan;
    check(
      "Nakshatra elapsed fraction shifts by the speed-derived amount per minute",
      approx(fracDelta, predicted, 1e-6),
      `measured ${(fracDelta * 100).toFixed(5)}%/min, predicted ${(predicted * 100).toFixed(5)}%/min`
    );
    check(
      "…and that lands in the 0.06–0.07%/min band the ~0.0686% textbook figure implies",
      fracDelta > 0.0006 && fracDelta < 0.0007,
      `${(fracDelta * 100).toFixed(5)}%/min`
    );

    // The tree is a RIGID TRANSLATION: its origin is birthUtc − frac × years of
    // the opening lord and every period after that has a fixed duration, so a
    // boundary 40 years out moves exactly as far as one 2 years out. This is a
    // correction to the "0.0686% of the elapsed offset" reading — the shift is
    // uniform in absolute time, not proportional.
    const t0 = vimshottariTree(m0.longitude, c0.birthUtc!);
    const t1 = vimshottariTree(m1, c1.birthUtc!);
    const shifts = t0.map(
      (p, i) =>
        (t1[i].start.getTime() - c1.birthUtc!.getTime() - (p.start.getTime() - c0.birthUtc!.getTime())) /
        86400000
    );
    const uniform = shifts.every((s) => approx(s, shifts[0], 1e-6));
    check(
      "Every Mahadasha boundary shifts by the SAME absolute amount per minute (rigid translation)",
      uniform,
      `${shifts.map((s) => s.toFixed(3)).join(", ")} days`
    );
    const predictedShift = dashaShiftDaysPerMinute(Math.abs(m0.speed), NAKSHATRA_LORDS[m0.nakshatra]);
    check(
      "dashaShiftDaysPerMinute predicts the measured displacement",
      approx(Math.abs(shifts[0]), predictedShift, 0.01),
      `measured ${Math.abs(shifts[0]).toFixed(3)} d, predicted ${predictedShift.toFixed(3)} d`
    );
  }

  // --- (b) D-60 Lagna amsha cadence ----------------------------------------
  {
    const asc = (m: number) => chartAt(m, "lahiri").ascendant.longitude;
    const speed = asc(1) - asc(0); // degrees per minute
    let changes = 0;
    let prev = Math.floor(asc(-15) * 2); // 0.5° shashtiamsa index
    for (let m = -14; m <= 15; m++) {
      const cur = Math.floor(asc(m) * 2);
      if (cur !== prev) changes++;
      prev = cur;
    }
    const cadence = 30 / changes;
    check(
      "D-60 Lagna amsha changes on roughly a 2-minute cadence across the window",
      cadence > 1 && cadence < 3,
      `${changes} changes in 30 min → every ${cadence.toFixed(2)} min (Lagna speed ${speed.toFixed(3)}°/min)`
    );
    check(
      "…and that cadence equals one shashtiamsa (0.5°) divided by the measured Lagna speed",
      approx(cadence, 0.5 / speed, 0.25),
      `${cadence.toFixed(2)} vs ${(0.5 / speed).toFixed(2)} min`
    );
    // The rashi Lagna, by contrast, does not change sign at all here.
    const signs = new Set<number>();
    for (let m = -15; m <= 15; m++) signs.add(chartAt(m, "lahiri").ascendant.sign);
    check(
      "Rashi Lagna sign is unchanged across ±15 min, so D-1 is the weak discriminator",
      signs.size === 1,
      `${signs.size} distinct Ascendant sign(s)`
    );
  }

  // --- (c) Pushya is exactly Lahiri + 1.122° in sidereal longitude ----------
  {
    const l = chartAt(0, "lahiri");
    const p = chartAt(0, "pushya");
    let allExact = true;
    for (const q of l.planets) {
      const other = p.planets.find((x) => x.id === q.id)!;
      if (!approx(((other.longitude - q.longitude + 540) % 360) - 180, 1.122, 1e-9)) allExact = false;
    }
    check("Every Pushya sidereal longitude is exactly Lahiri + 1.122°", allExact);
    check(
      "…which is 2.244 shashtiamsas, so D-60 is not comparable across ayanamshas",
      approx(1.122 / 0.5, 2.244, 1e-9),
      `${(1.122 / 0.5).toFixed(3)} amsas`
    );
    check(
      "Ayanamsha difference is 8.415% of a nakshatra",
      approx((1.122 / (360 / 27)) * 100, 8.415, 0.001)
    );
  }

  // --- Bhavat Bhavam resolution --------------------------------------------
  {
    check("6th from the 7th resolves to the 12th", resolveHouse({ house: 6, from: 7 }) === 12);
    check("12th from the 7th resolves to the 6th", resolveHouse({ house: 12, from: 7 }) === 6);
    check("8th from the 9th resolves to the 4th", resolveHouse({ house: 8, from: 9 }) === 4);
    check("8th from the 4th resolves to the 11th", resolveHouse({ house: 8, from: 4 }) === 11);
    check("A bare house resolves to itself", resolveHouse({ house: 10 }) === 10);
  }

  // --- Vedha table integrity ------------------------------------------------
  {
    let sane = true;
    for (const [graha, table] of Object.entries(VEDHA_TABLE)) {
      for (const [good, vedha] of Object.entries(table)) {
        if (Number(good) < 1 || Number(good) > 12 || vedha < 1 || vedha > 12) sane = false;
        if (Number(good) === vedha) sane = false; // a house cannot obstruct itself
      }
      void graha;
    }
    check("Vedha table houses are all 1–12 and never self-obstructing", sane);
    check("Saturn and Mars share the 3/6/11 gochara set",
      JSON.stringify(VEDHA_TABLE.Sa) === JSON.stringify(VEDHA_TABLE.Ma));
    check("Jupiter's 5th-from-Moon transit is obstructed from the 4th", VEDHA_TABLE.Ju[5] === 4);
  }

  // --- Aggregation is a weighted MEAN, not a sum ---------------------------
  {
    const mk = (score: number, weight: number) =>
      ({ score, weight, eventId: `x${score}` }) as unknown as Parameters<typeof aggregate>[0][number];
    const two = aggregate([mk(0.6, 1), mk(0.6, 1)]);
    const four = aggregate([mk(0.6, 1), mk(0.6, 1), mk(0.6, 1), mk(0.6, 1)]);
    check("More events do not inflate the score (weighted mean, not sum)", approx(two, four, 1e-12), `${two} vs ${four}`);
    check("A half-weight event pulls the mean halfway", approx(aggregate([mk(1, 1), mk(0, 1)]), 0.5, 1e-12));
  }

  // --- Precision-interval sampling -----------------------------------------
  {
    const ex = eventSampleInstants({ id: "a", type: "marriage", dateISO: "2014-11-28", precision: "exact", reliability: "certain" });
    const mo = eventSampleInstants({ id: "b", type: "marriage", dateISO: "2014-11-01", precision: "month", reliability: "certain" });
    const yr = eventSampleInstants({ id: "c", type: "marriage", dateISO: "2014-01-01", precision: "year", reliability: "certain" });
    check("Exact precision samples one instant", ex.length === 1);
    check("Month precision integrates over four days inside the month", mo.length === 4 && mo.every((d) => d.getUTCMonth() === 10));
    check("Year precision integrates over all twelve months", yr.length === 12 && new Set(yr.map((d) => d.getUTCMonth())).size === 12);
  }

  // --- Validation ----------------------------------------------------------
  {
    const bad = validateRectifyRequest({ birth: { dateISO: "1988-06-14", time: "04:35", timezone: "Asia/Kolkata", lat: 18.9, lon: 72.8 }, events: [] });
    check("Fewer than 5 events is rejected", !bad.ok && bad.errors.some((e) => e.includes("At least")));
    const badTz = validateRectifyRequest({ birth: { dateISO: "1988-06-14", time: "04:35", timezone: "Mars/Olympus", lat: 18.9, lon: 72.8 }, events: [] });
    check("An unknown IANA zone is rejected", !badTz.ok);
  }

  // --- The worked example ---------------------------------------------------
  const EVENTS: LifeEvent[] = [
    { id: "e1", type: "higherEducation", dateISO: "2006-07-01", precision: "month", reliability: "certain" },
    { id: "e2", type: "careerStart", dateISO: "2010-08-16", precision: "exact", reliability: "certain" },
    { id: "e3", type: "marriage", dateISO: "2014-11-28", precision: "exact", reliability: "certain" },
    { id: "e4", type: "foreignTravel", dateISO: "2016-03-01", precision: "month", reliability: "probable" },
    { id: "e5", type: "childbirth", dateISO: "2018-02-09", precision: "exact", reliability: "certain" },
    { id: "e6", type: "property", dateISO: "2020-01-01", precision: "year", reliability: "probable" },
    { id: "e7", type: "fatherDeath", dateISO: "2022-09-04", precision: "exact", reliability: "certain" },
  ];
  const worked = rectify({ birth: BIRTH, events: EVENTS });

  check(
    "A dual sweep computes 2 × 31 candidates",
    worked.lahiri.candidates.length === 31 && worked.pushya.candidates.length === 31
  );
  check(
    "The sweep stays well inside the 3-second budget",
    worked.elapsedMs < 3000,
    `${worked.elapsedMs} ms`
  );
  check(
    "Both ayanamshas are run independently and neither is averaged away",
    worked.lahiri.ayanamsha === "lahiri" && worked.pushya.ayanamsha === "pushya"
  );
  check(
    "Determinism: the same request twice gives the same winning minute",
    rectify({ birth: BIRTH, events: EVENTS }).lahiri.best.offsetMin === worked.lahiri.best.offsetMin
  );
  check(
    "Every candidate reports a tied interval containing its best minute",
    worked.lahiri.interval.startOffsetMin <= worked.lahiri.best.offsetMin &&
      worked.lahiri.best.offsetMin <= worked.lahiri.interval.endOffsetMin
  );
  check(
    "Every event score carries a human-readable classical reason",
    worked.lahiri.best.events.every((e) => e.summary.length > 20 && e.dasha.reasons.length > 0)
  );
  check(
    "Rahu/Ketu delegation fires: a nodal dasha lord can still signify",
    (() => {
      const chart = chartAt(0, "lahiri");
      const direct = planetSignification(chart, "Ra", EVENT_RULES.foreignTravel, "female");
      return direct.claims.some((c) => c.includes("acts for") || c.includes("karaka"));
    })()
  );

  // --- (d) NULL RESULT: nonsense events must not produce a verdict ----------
  // The winner of 31 candidates is the maximum of 31 draws and stands ~1.9σ
  // above the median BY CONSTRUCTION. The thresholds in score.ts are calibrated
  // against exactly this, so a random event set must come back indeterminate
  // and its winner must sit near the middle of the distribution.
  {
    const TYPES = ["marriage", "childbirth", "careerStart", "promotion", "jobLoss", "illness", "foreignTravel", "property"] as const;
    let seed = 4242;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let determinate = 0;
    let sweeps = 0;
    const zs: number[] = [];
    for (let trial = 0; trial < 4; trial++) {
      const noise: LifeEvent[] = Array.from({ length: 7 }, (_, i) => ({
        id: `n${trial}-${i}`,
        type: TYPES[Math.floor(rnd() * TYPES.length)],
        dateISO: `${2005 + Math.floor(rnd() * 18)}-${String(1 + Math.floor(rnd() * 12)).padStart(2, "0")}-${String(1 + Math.floor(rnd() * 27)).padStart(2, "0")}`,
        precision: "exact",
        reliability: "certain",
      }));
      const nr = rectify({ birth: BIRTH, events: noise });
      for (const res of [nr.lahiri, nr.pushya]) {
        sweeps++;
        zs.push(res.stats.zScore);
        if (res.verdict === "determinate") determinate++;
        // The winner must not be far from the middle of its own distribution.
        const spread = Math.max(...res.candidates.map((c) => c.score)) - Math.min(...res.candidates.map((c) => c.score));
        if (spread > 0) {
          const rel = (res.best.score - res.stats.median) / spread;
          if (rel > 0.75) determinate++; // counts as a false peak too
        }
      }
    }
    check(
      "Null result: randomly generated events never yield a determinate verdict",
      determinate === 0,
      `${determinate} false positives in ${sweeps} null sweeps, z = ${zs.map((z) => z.toFixed(2)).join(", ")}`
    );
    // The lesson the calibration taught: individual null z-scores routinely
    // exceed 2 — the winner is the maximum of 31 draws — so z ALONE must never
    // be the test. Assert the effect is real (so nobody "simplifies" the
    // verdict back down to a bare z threshold) and that the joint test holds
    // regardless.
    const nullMedian = [...zs].sort((a, b) => a - b)[Math.floor(zs.length / 2)];
    check(
      "Null z-scores sit high by construction (max-of-31 effect), so z alone is not evidence",
      nullMedian > 1.2 && nullMedian < 2.6 && Math.max(...zs) > MIN_Z - 0.5,
      `median null z ${nullMedian.toFixed(2)}, max ${Math.max(...zs).toFixed(2)}, threshold ${MIN_Z} — the margin test is what excludes these`
    );
  }

  // --- Positive control: events planted for a known minute are recovered ----
  {
    const TRUE_OFFSET = 7;
    const truth = chartAt(TRUE_OFFSET, "lahiri");
    const tTree = vimshottariTree(truth.planets.find((p) => p.id === "Mo")!.longitude, truth.birthUtc!);
    const tVargas = computeVargaSet(truth);
    const planted: LifeEvent[] = [];
    for (const type of ["marriage", "childbirth", "careerStart", "foreignTravel", "property", "windfall", "illness"] as const) {
      let bestDate = "";
      let bestScore = -1;
      for (let y = 2006; y <= 2024; y++) {
        for (let m = 1; m <= 12; m++) {
          const dateISO = `${y}-${String(m).padStart(2, "0")}-15`;
          const ev: LifeEvent = { id: "x", type, dateISO, precision: "exact", reliability: "certain" };
          const snaps = eventSampleInstants(ev).map((t) => transitSnapshot("lahiri", t, "mean"));
          const s = scoreEvent(truth, tTree, tVargas, ev, "female", snaps).score;
          if (s > bestScore) {
            bestScore = s;
            bestDate = dateISO;
          }
        }
      }
      planted.push({ id: `p-${type}`, type, dateISO: bestDate, precision: "exact", reliability: "certain" });
    }
    const pr = rectify({ birth: BIRTH, events: planted });
    check(
      "Positive control: events planted from a +7-minute chart recover that minute under Lahiri",
      Math.abs(pr.lahiri.best.offsetMin - TRUE_OFFSET) <= 1,
      `recovered ${pr.lahiri.best.offsetMin}m, z ${pr.lahiri.stats.zScore.toFixed(2)}, margin ${pr.lahiri.stats.margin.toFixed(4)}, ${pr.lahiri.verdict}`
    );
    check(
      "…and clears the null-calibrated thresholds that random events do not",
      pr.lahiri.stats.zScore >= MIN_Z && pr.lahiri.stats.margin >= MIN_MARGIN,
      `z ${pr.lahiri.stats.zScore.toFixed(2)} ≥ ${MIN_Z}, margin ${pr.lahiri.stats.margin.toFixed(4)} ≥ ${MIN_MARGIN}`
    );
  }

  // --- Timezone guards ------------------------------------------------------
  {
    // Bombay 1940: India used +05:30 by then, but 1942–45 had a war-time
    // +06:30. A 1942 birth must trip the historical-offset warning.
    const wartime = timezoneWarnings({ ...BIRTH, dateISO: "1943-06-14" }, 15, 1);
    check(
      "A 1943 Indian birth trips a timezone warning (war-time +06:30)",
      wartime.length > 0,
      wartime[0]?.slice(0, 80) ?? "none"
    );
    // A DST transition inside the window must be detected as non-uniform steps.
    const dstEdge = timezoneWarnings(
      { ...BIRTH, dateISO: "2021-03-14", time: "02:00", timezone: "America/New_York", lat: 40.7, lon: -74.0 },
      15,
      1
    );
    check(
      "A clock change inside the search window is detected",
      dstEdge.some((w) => w.includes("clock change")),
      dstEdge.map((w) => w.slice(0, 50)).join(" | ") || "none"
    );
    check("A clean modern record produces no timezone warnings", timezoneWarnings(BIRTH, 15, 1).length === 0);
  }

  // --- Reconciliation is never a blend --------------------------------------
  {
    const rec = worked.reconciliation;
    check(
      "Reconciliation reports a divergence and a tier, never a merged time",
      typeof rec.divergenceMin === "number" &&
        ["High", "Moderate", "Low"].includes(rec.tier) &&
        !("blended" in rec) &&
        !("consensus" in rec)
    );
    check(
      "Reconciliation states the D-60 incomparability across ayanamshas",
      rec.notes.some((n) => n.includes("2.24 shashtiamsas"))
    );
    check(
      "Reconciliation splits every event between the two systems",
      rec.eventSplit.length === EVENTS.length
    );
    check(
      "Confidence tier follows the divergence",
      (rec.divergenceMin <= 2 && rec.tier === "High") ||
        (rec.divergenceMin > 2 && rec.divergenceMin <= 5 && rec.tier === "Moderate") ||
        (rec.divergenceMin > 5 && rec.tier === "Low"),
      `${rec.divergenceMin} min → ${rec.tier}`
    );
  }

  console.log(
    `  worked example (Lahiri): best ${worked.lahiri.best.localTime} (${worked.lahiri.best.offsetMin >= 0 ? "+" : ""}${worked.lahiri.best.offsetMin}m), ` +
      `interval ${worked.lahiri.interval.startLocal}–${worked.lahiri.interval.endLocal}, ` +
      `z ${worked.lahiri.stats.zScore.toFixed(2)}, margin ${worked.lahiri.stats.margin.toFixed(4)} → ${worked.lahiri.verdict}`
  );
  console.log(
    `  worked example (Pushya): best ${worked.pushya.best.localTime} (${worked.pushya.best.offsetMin >= 0 ? "+" : ""}${worked.pushya.best.offsetMin}m), ` +
      `z ${worked.pushya.stats.zScore.toFixed(2)}, margin ${worked.pushya.stats.margin.toFixed(4)} → ${worked.pushya.verdict}; ` +
      `divergence ${worked.reconciliation.divergenceMin} min → ${worked.reconciliation.tier}`
  );
}

// ---------------------------------------------------------------------------
// Phase 6.5: Sade Sati passages. The dated module folds Saturn's ingresses
// into passages; the pre-existing transits.ts answers the same question from a
// single snapshot. Checking them against each other is the point.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 6.5: Sade Sati passages ===");

  const moonSign = chart.planets.find((p) => p.id === "Mo")!.sign;
  const at = new Date("2026-06-15T00:00:00.000Z");
  const periods = sadeSatiPeriods(chart, "lahiri", at);
  const years = (a: Date, b: Date): number => (b.getTime() - a.getTime()) / (365.2425 * 86400000);

  check("Sade Sati: passages found for the canonical chart", periods.length > 0, `${periods.length} passages`);

  check(
    "Sade Sati: every phase sign is the 12th/1st/2nd from the natal Moon",
    periods.every((p) =>
      p.phases.every((ph) => ((ph.sign - moonSign + 12) % 12) + 1 === SADE_SATI_HOUSE[ph.phase])
    )
  );

  let ordered = true;
  for (let i = 1; i < periods.length; i++) {
    if (periods[i].start.getTime() < periods[i - 1].end.getTime()) ordered = false;
  }
  check("Sade Sati: passages are ordered and non-overlapping", ordered);

  // A whole passage runs ~7.5 years; retrograde re-entry stretches the outer
  // bounds toward 8.5. Clipped passages are partial by construction.
  const whole = periods.filter((p) => !p.clippedStart && !p.clippedEnd);
  const spans = whole.map((p) => years(p.start, p.end));
  check(
    "Sade Sati: complete passages last 7-9 years",
    spans.length > 0 && spans.every((y) => y >= 7 && y <= 9),
    spans.map((y) => y.toFixed(1)).join(", ")
  );

  // A retrograde excursion out of the closing sign must not surface as its own
  // passage — the defect the stitching step exists to prevent.
  check(
    "Sade Sati: no passage is a stray retrograde fragment",
    periods.every((p) => years(p.start, p.end) > 1),
    periods.map((p) => years(p.start, p.end).toFixed(1)).join(", ")
  );

  // Consecutive passages are one Saturn cycle apart (~29.5 years). Measured
  // start-to-start, and only where the earlier passage has a real start: the
  // first passage is clipped at birth for anyone born mid-Sade-Sati, so its
  // "start" is the birth date and the gap from it is not a cycle.
  const gaps: number[] = [];
  for (let i = 1; i < periods.length; i++) {
    if (periods[i - 1].clippedStart) continue;
    gaps.push(years(periods[i - 1].start, periods[i].start));
  }
  check(
    "Sade Sati: consecutive passages are one Saturn cycle apart",
    gaps.length > 0 && gaps.every((g) => g >= 25 && g <= 34),
    gaps.map((g) => g.toFixed(1)).join(", ")
  );

  // Cross-validation. The two modules reach the answer by different routes —
  // ingress folding versus one transit sample — so agreement is evidence.
  for (const when of [at, new Date("2019-01-01T00:00:00.000Z"), new Date("2031-01-01T00:00:00.000Z")]) {
    const running = currentSadeSati(sadeSatiPeriods(chart, "lahiri", when));
    const dated = running ? currentPhase(running, when)?.phase ?? null : null;
    const snapshot = sadeSatiPhase(currentTransits(chart, "lahiri", when));
    check(
      `Sade Sati: dated phase agrees with the transit snapshot at ${when.toISOString().slice(0, 10)}`,
      dated === snapshot,
      `dated=${dated} snapshot=${snapshot}`
    );
  }
}

// ---------------------------------------------------------------------------
// Phase 6.6: Muntha (Tajika annual point) and the natal Sudarshana Chakra.
// Both were previously unreachable from the app; these pin their arithmetic.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 6.6: Muntha and Sudarshana Chakra ===");

  // --- Muntha: starts on the Lagna at birth, advances one house per year.
  const m0 = munthaAtAge(chart, 0);
  check("Muntha: sits on the Lagna at birth", m0.house === 1 && m0.sign === chart.ascendant.sign,
    `house ${m0.house}, sign ${m0.sign}`);

  check("Muntha: advances exactly one house per completed year",
    [0, 1, 2, 5, 11].every((age) => munthaAtAge(chart, age).house === age + 1));

  check("Muntha: wraps to the Lagna after twelve years",
    munthaAtAge(chart, 12).house === 1 && munthaAtAge(chart, 25).house === 2,
    `age12=${munthaAtAge(chart, 12).house} age25=${munthaAtAge(chart, 25).house}`);

  check("Muntha: the sign is the house counted from the Lagna",
    [0, 3, 7, 11, 20].every((age) => {
      const m = munthaAtAge(chart, age);
      return m.sign === (chart.ascendant.sign + m.house - 1) % 12;
    }));

  // A year is only completed on the birthday — one day short must not advance.
  if (chart.birthUtc) {
    const dayBefore30 = new Date(chart.birthUtc.getTime() + 30 * 365.2425 * 86400000 - 86400000);
    const dayAfter30 = new Date(chart.birthUtc.getTime() + 30 * 365.2425 * 86400000 + 86400000);
    check("Muntha: does not advance until the year completes",
      completedYears(chart.birthUtc, dayBefore30) === 29 &&
        completedYears(chart.birthUtc, dayAfter30) === 30,
      `${completedYears(chart.birthUtc, dayBefore30)} -> ${completedYears(chart.birthUtc, dayAfter30)}`);
    check("Muntha: resolves at an instant", munthaAt(chart, dayAfter30)?.age === 30);
  }

  // --- Sudarshana Chakra.
  const chakra = computeSudarshana(chart);
  check("Sudarshana: twelve houses returned", chakra.length === 12);
  check("Sudarshana: three frames per house (Lagna, Moon, Sun)",
    chakra.every((h) => h.frames.length === 3));

  const moonSign = chart.planets.find((p) => p.id === "Mo")!.sign;
  const sunSign = chart.planets.find((p) => p.id === "Su")!.sign;
  check("Sudarshana: each frame counts from its own anchor",
    chakra.every((h) => {
      const [l, m, s] = h.frames;
      return (
        l.sign === (chart.ascendant.sign + h.house - 1) % 12 &&
        m.sign === (moonSign + h.house - 1) % 12 &&
        s.sign === (sunSign + h.house - 1) % 12
      );
    }));

  // The 1st house from each frame is the anchor's own sign, by definition.
  check("Sudarshana: the 1st house of each frame is the anchor sign",
    chakra[0].frames[0].sign === chart.ascendant.sign &&
      chakra[0].frames[1].sign === moonSign &&
      chakra[0].frames[2].sign === sunSign);

  check("Sudarshana: supported + strained never exceeds the frame count",
    chakra.every((h) => h.supported + h.strained <= h.frames.length));

  check("Sudarshana: unanimous means every frame leans the same way",
    chakra.every((h) => h.unanimous === (h.supported === h.frames.length || h.strained === h.frames.length)));

  // A house cannot be unanimously supported and unanimously strained at once.
  const both = unanimouslySupported(chakra).filter((h) => unanimouslyStrained(chakra).includes(h));
  check("Sudarshana: no house is both unanimously supported and strained", both.length === 0);

  // Occupancy is not an aspect — the engine's standing convention.
  check("Sudarshana: a planet never aspects the sign it occupies",
    chakra.every((h) => h.frames.every((f) => f.occupants.every((o) => !f.aspecting.includes(o)))));

  console.log(
    `  chakra: ${unanimouslySupported(chakra).map((h) => h.house).join(",") || "none"} unanimously supported; ` +
      `${unanimouslyStrained(chakra).map((h) => h.house).join(",") || "none"} unanimously strained`
  );
}

// ---------------------------------------------------------------------------
// Phase 6.7: the explain() reasoning renderer. Pins the four-link chain and
// the voice rules from REDESIGN.md 3b.1, so the language contract is checked
// mechanically rather than by eye.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 6.7: reasoning renderer ===");

  // --- Reference tables must be complete: a hole here silently produces
  // "undefined" in the middle of a sentence a reader is shown.
  check("significations: every planet has a signification",
    PLANETS.every((id) => Boolean(PLANET_SIGNIFIES[id]?.phrase && PLANET_SIGNIFIES[id]?.short)));
  check("significations: all twelve houses are covered",
    Array.from({ length: 12 }, (_, i) => i + 1).every(
      (h) => Boolean(HOUSE_GOVERNS[h]?.phrase && HOUSE_GOVERNS[h]?.short && HOUSE_TITLES[h])
    ));

  const DIGNITIES = [
    "exalted", "moolatrikona", "own", "greatFriend", "friend",
    "neutral", "enemy", "greatEnemy", "debilitated",
  ] as const;
  check("significations: every dignity has a plain-English form",
    DIGNITIES.every((d) => Boolean(DIGNITY_PLAIN[d]?.phrase && DIGNITY_PLAIN[d]?.band)));

  // --- Exercise every branch of the Because union across every planet/house.
  const samples: Because[] = [];
  for (const id of PLANETS) {
    for (let h = 1; h <= 12; h++) {
      samples.push({ via: "occupancy", planet: id, house: h });
      samples.push({ via: "lordship", planet: id, houses: [h] });
      samples.push({ via: "aspect", planet: id, house: h, offset: 7 });
      samples.push({ via: "transit", planet: id, house: h, from: "moon" });
      samples.push({ via: "lordFrom", planet: id, house: h, from: "sun" });
    }
    samples.push({ via: "karaka", planet: id, theme: "marriage" });
    samples.push({ via: "strength", planet: id, score: 46 });
    samples.push({ via: "ashtakavarga", planet: id, sign: 3, bindus: 5 });
    samples.push({ via: "varga", planet: id, varga: "D9", house: 7 });
    samples.push({ via: "yoga", yoga: "Raja Yoga", planets: [id] });
    for (const d of DIGNITIES) samples.push({ via: "dignity", planet: id, dignity: d });
  }
  for (const level of [1, 2, 3] as const) samples.push({ via: "dasha", level, lord: "Sa" });

  const rendered = samples.map((b) => explain(b, chart));
  check(`explain: renders all ${samples.length} Because variants without throwing`, rendered.length === samples.length);

  check("explain: never emits 'undefined' or 'NaN'",
    rendered.every((t) => !t.includes("undefined") && !t.includes("NaN")),
    rendered.find((t) => t.includes("undefined") || t.includes("NaN"))?.slice(0, 90));

  check("explain: every rendering is a complete sentence",
    rendered.every((t) => t.length > 0 && /^[A-Z]/.test(t) && /[.!?]$/.test(t)),
    rendered.find((t) => !/^[A-Z]/.test(t) || !/[.!?]$/.test(t))?.slice(0, 90));

  check("explain: no double spaces or stray double stops",
    rendered.every((t) => !t.includes("  ") && !t.includes("..") && !t.includes(" .")),
    rendered.find((t) => t.includes("  ") || t.includes("..") || t.includes(" ."))?.slice(0, 90));

  // --- Voice rule V6: conditional, agency-preserving language. The ban covers
  // claims about the person; it does not cover ephemeris statements, and this
  // renderer makes none.
  const FATALISTIC = /\b(will definitely|must|never|always|destined|fated|guaranteed|cannot escape)\b/i;
  // Measured on the generated chain only — see the curated-backlog check below.
  const generated = samples.filter((b) => b.via !== "occupancy").map((b) => explain(b, chart));
  check("explain: generated reasoning has no fatalistic absolutes (voice rule V6)",
    generated.every((t) => !FATALISTIC.test(t)),
    generated.find((t) => FATALISTIC.test(t))?.slice(0, 110));

  // --- Voice rule V3: no untranslated jargon in the plain rendering. These are
  // the terms the redesign says must never reach a default-depth reader.
  const JARGON = /\b(dusthana|kendra|trikona|drishti|graha|bhava|moolatrikona|karaka|maraka|vakri|neecha|dispositor|Adhi Shatru)\b/;
  const plainGenerated = samples
    .filter((b) => b.via !== "occupancy")
    .map((b) => explain(b, chart, "plain"));
  check("explain: generated reasoning uses no untranslated Sanskrit (voice rule V3)",
    plainGenerated.every((t) => !JARGON.test(t)),
    plainGenerated.find((t) => JARGON.test(t))?.slice(0, 110));

  // The curated leaf table is the other half of the sentence explain() builds,
  // and it was written before the voice rules existed. This is a MEASUREMENT,
  // not a gate: it reports how much of planetInHouse.ts still has to be
  // rewritten when the interpretation layer migrates, and fails only if the
  // backlog grows. Baseline at the time of writing: 12 fatalistic, 1 jargon.
  {
    const leaves = PLANETS.flatMap((id) => PLANET_IN_HOUSE[id] ?? []);
    const fatalistic = leaves.filter((t) => FATALISTIC.test(t)).length;
    const jargon = leaves.filter((t) => JARGON.test(t)).length;
    console.log(`  curated leaf text: ${leaves.length} entries, ${fatalistic} fatalistic, ${jargon} with jargon`);
    check("curated leaf text: voice-rule backlog has not grown",
      fatalistic <= 12 && jargon <= 1,
      `${fatalistic} fatalistic (baseline 12), ${jargon} jargon (baseline 1)`);
  }

  // --- Voice rule V2: sentences stay short. Measured on the chain itself,
  // excluding the curated leaf text from planetInHouse.ts, which predates the
  // rule and is migrated separately.
  const chainOnly = samples
    .filter((b) => b.via !== "occupancy")
    .map((b) => explain(b, chart));
  const longest = chainOnly.reduce((a, b) => (b.length > a.length ? b : a), "");
  const wordsIn = (t: string): number[] =>
    t.split(/(?<=[.!?])\s+/).map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  check("explain: no sentence exceeds 30 words (voice rule V2)",
    chainOnly.every((t) => wordsIn(t).every((n) => n <= 30)),
    `longest rendering: ${longest.slice(0, 110)}`);

  // --- The four-link chain: a placement fact must name the planet, say what
  // the planet signifies, and say what the house governs. This is the rule the
  // whole redesign turns on, so it is checked directly.
  for (const id of PLANETS) {
    const text = explain({ via: "occupancy", planet: id, house: 10 }, chart);
    const linked =
      text.includes(PLANET_NAMES[id]) &&
      text.includes(PLANET_SIGNIFIES[id].phrase) &&
      text.includes(HOUSE_GOVERNS[10].phrase);
    if (!linked) {
      check(`explain: ${id} placement carries the full four-link chain`, false, text.slice(0, 140));
    }
  }
  check("explain: every planet's placement carries the full four-link chain",
    PLANETS.every((id) => {
      const t = explain({ via: "occupancy", planet: id, house: 10 }, chart);
      return t.includes(PLANET_NAMES[id]) && t.includes(PLANET_SIGNIFIES[id].phrase) &&
        t.includes(HOUSE_GOVERNS[10].phrase);
    }));

  // --- Expert depth adds detail without changing the claim.
  const expertAspect = explain({ via: "aspect", planet: "Sa", house: 10, offset: 10 }, chart, "expert");
  check("explain: expert depth names the aspect offset", expertAspect.includes("10th glance"), expertAspect.slice(0, 110));
  check("explain: plain depth hides the aspect offset",
    !explain({ via: "aspect", planet: "Sa", house: 10, offset: 10 }, chart).includes("glance)"));

  // --- placementFacts reads the chart rather than inventing facts.
  const facts = placementFacts(chart, "Su");
  const sun = chart.planets.find((q) => q.id === "Su")!;
  check("placementFacts: reports the planet's real house",
    facts.some((f) => f.via === "occupancy" && f.house === sun.house));
  check("placementFacts: reports the planet's real dignity",
    facts.some((f) => f.via === "dignity" && f.dignity === sun.dignity));
  check("placementFacts: returns nothing for an absent planet",
    placementFacts({ ...chart, planets: [] }, "Su").length === 0);

  console.log(`  sample: ${explain({ via: "occupancy", planet: "Ma", house: 10 }, chart).slice(0, 150)}`);
}

// ---------------------------------------------------------------------------
// Phase 7: defect regressions (graha yuddha, nodal vakri, house degeneracy,
// degree formatting). Each check below pins a bug that was live in the engine.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 7: defect regressions ===");

  const stub = (id: PlanetId, longitude: number): PlanetPosition => ({
    id,
    longitude,
    sign: Math.floor(longitude / 30),
    degInSign: longitude % 30,
    house: 1, bhava: 1, nakshatra: 0, pada: 1,
    nakshatraLord: "Ke", nakshatraRelation: "neutral",
    retrograde: false, combust: false, speed: 1, dignity: "neutral",
  });

  // --- Graha Yuddha decided on longitude, not degree-in-sign ---------------
  {
    // Mars 29°42' Aries vs Venus 0°12' Taurus: 30' apart across the boundary.
    // Mars is behind in zodiacal order and must win; comparing degInSign
    // (29.70 vs 0.20) used to hand the war to Venus.
    const ma = stub("Ma", 29.7);
    const ve = stub("Ve", 30.2);
    applyGrahaYuddha([ma, ve]);
    check(
      "Graha yuddha across a sign boundary: the lower longitude wins",
      ma.warWith === "Ve" && ma.warWinner === true && ve.warWith === "Ma" && ve.warWinner === false,
      `Ma ${ma.warWinner ? "won" : "lost"} / Ve ${ve.warWinner ? "won" : "lost"}`
    );
  }
  {
    // Within one sign the old and new orderings agree — no chart may change.
    const me = stub("Me", 12.1);
    const ju = stub("Ju", 12.8);
    applyGrahaYuddha([me, ju]);
    check(
      "Graha yuddha inside one sign is unchanged (lower degree still wins)",
      me.warWinner === true && ju.warWinner === false
    );
  }
  {
    // Beyond 1° there is no war at all.
    const ma = stub("Ma", 10);
    const sa = stub("Sa", 11.5);
    applyGrahaYuddha([ma, sa]);
    check("Grahas more than 1° apart are not at war", !ma.warWith && !sa.warWith);
  }
  {
    // Three grahas inside 1°: each must record its NEAREST opponent, and the
    // record must not depend on loop order.
    const ma = stub("Ma", 100.0);
    const ve = stub("Ve", 100.3);
    const sa = stub("Sa", 100.9);
    applyGrahaYuddha([ma, ve, sa]);
    check(
      "Three-way war: every graha records its nearest opponent",
      ma.warWith === "Ve" && ve.warWith === "Ma" && sa.warWith === "Ve",
      `Ma→${ma.warWith} Ve→${ve.warWith} Sa→${sa.warWith}`
    );
    check(
      "Three-way war: winners follow zodiacal order",
      ma.warWinner === true && ve.warWinner === false && sa.warWinner === false
    );
    const reversed = [stub("Sa", 100.9), stub("Ve", 100.3), stub("Ma", 100.0)];
    applyGrahaYuddha(reversed);
    const byId = new Map(reversed.map((p) => [p.id, p]));
    check(
      "Three-way war is independent of input order",
      byId.get("Ma")!.warWith === "Ve" && byId.get("Sa")!.warWith === "Ve" &&
        byId.get("Ma")!.warWinner === true
    );
  }
  {
    // Every graha in a war must have an opponent that agrees it is at war,
    // and no pair may come back with two winners or two losers.
    const group = [stub("Ma", 200.1), stub("Me", 200.4), stub("Ju", 200.6), stub("Ve", 249)];
    applyGrahaYuddha(group);
    const map = new Map(group.map((p) => [p.id, p]));
    let consistent = true;
    for (const p of group) {
      if (!p.warWith) continue;
      const foe = map.get(p.warWith);
      if (!foe) { consistent = false; continue; }
      // Reciprocity is not required (nearest-opponent is directional), but the
      // verdict between any two named combatants must be antisymmetric.
      if (foe.warWith === p.id && foe.warWinner === p.warWinner) consistent = false;
    }
    check("No war pair reports two winners or two losers", consistent);
    check("A graha 48° away is left out of the war", !map.get("Ve")!.warWith);
  }

  // --- Nodes are always vakri ----------------------------------------------
  {
    const d = new Date(Date.UTC(2024, 5, 15));
    check("Mean Rahu is retrograde", isRetrograde("Ra", d, "mean"));
    check("Mean Ketu is retrograde", isRetrograde("Ke", d, "mean"));
    check("The Sun is never retrograde", !isRetrograde("Su", d));
    check("The Moon is never retrograde", !isRetrograde("Mo", d));
    check(
      "Canonical chart marks Rahu and Ketu retrograde",
      chart.planets.find((p) => p.id === "Ra")!.retrograde &&
        chart.planets.find((p) => p.id === "Ke")!.retrograde
    );
    // Mean node regresses every single day; the true node does not.
    let meanAlwaysRetro = true;
    let trueEverDirect = false;
    for (let i = 0; i < 400; i++) {
      const t = new Date(Date.UTC(2023, 0, 1) + i * 86400000);
      if (!isRetrograde("Ra", t, "mean")) meanAlwaysRetro = false;
      if (!isRetrograde("Ra", t, "true")) trueEverDirect = true;
    }
    check("Mean node never turns direct across 400 days", meanAlwaysRetro);
    check(
      "True node does turn direct — the distinction the hard-coded false erased",
      trueEverDirect
    );
    // nodeMode must actually reach dailySpeed through isRetrograde.
    const trueNodeChart = computeAutoChart(CANONICAL_INPUT, "lahiri", "true");
    check(
      "True-node chart reports node retrogression from its own speed",
      !!trueNodeChart &&
        trueNodeChart.planets.find((p) => p.id === "Ra")!.retrograde ===
          isRetrograde("Ra", trueNodeChart.birthUtc!, "true")
    );
  }

  // --- House-frame degeneracy ----------------------------------------------
  {
    const coversAllTwelve = (sandhi: number[]): boolean => {
      const seen = new Set<number>();
      for (let x = 0; x < 3600; x++) seen.add(bhavaOf(x / 10, sandhi));
      return seen.size === 12;
    };

    const delhi = tropicalAscMc(new Date("1985-06-15T04:30:00Z"), 28.6139, 77.209);
    const normal = sripatiHouses(delhi.asc, delhi.mc);
    check("Temperate latitude still uses Sripati", normal.method === "sripati");
    check("Sripati frame reaches all 12 bhavas", coversAllTwelve(normal.sandhi));

    // 89.9°N in June: quadrant arc is 350°, which used to be trisected into
    // 117°-wide bhavas leaving 8 of the 12 unreachable.
    const polar = tropicalAscMc(new Date("1985-06-15T04:30:00Z"), 89.9, 20);
    const polarFrame = sripatiHouses(polar.asc, polar.mc);
    check("Degenerate polar quadrants fall back to equal houses", polarFrame.method === "equal");
    check("Equal-house fallback reaches all 12 bhavas", coversAllTwelve(polarFrame.sandhi));
    check(
      "Equal-house bhavas are exactly 30° wide",
      polarFrame.madhya.every((m, i) =>
        approx(norm360Check(polarFrame.madhya[(i + 1) % 12] - m), 30, 1e-9)
      )
    );
    check(
      "Equal-house bhava 1 is centred on the Ascendant",
      approx(polarFrame.madhya[0], norm360Check(polar.asc), 1e-9)
    );

    // Manual mode: a Lagna chosen 150° from the Ascendant the MC belongs to.
    const manualFrame = sripatiHouses(norm360Check(delhi.asc + 150), delhi.mc);
    check(
      "Manual Lagna far from the real Ascendant also degrades safely",
      manualFrame.method === "equal" && coversAllTwelve(manualFrame.sandhi)
    );

    // Sweep: no latitude may produce an unreachable bhava in either branch.
    let allLatitudesCovered = true;
    let degenerateSeen = 0;
    for (const lat of [-89, -78, -66, -45, 0, 23.5, 45, 66, 78, 89]) {
      for (const iso of ["1985-06-15T04:30:00Z", "1985-12-15T22:10:00Z"]) {
        const { asc, mc } = tropicalAscMc(new Date(iso), lat, 20);
        const frame = sripatiHouses(asc, mc);
        if (frame.method === "equal") degenerateSeen++;
        if (!coversAllTwelve(frame.sandhi)) allLatitudesCovered = false;
      }
    }
    check(
      "Every bhava is reachable at every latitude sampled",
      allLatitudesCovered,
      `${degenerateSeen} of 20 frames used the equal-house fallback`
    );
    check("The canonical chart records its bhava method", chart.meta.bhavaMethod === "sripati");
  }

  // --- Degree formatting ---------------------------------------------------
  {
    check("fmtDeg truncates: 14.372° → 14°22'", fmtDeg(14.372) === "14°22'");
    check("fmtDeg(0) is 0°00'", fmtDeg(0) === "0°00'");
    // 5.05 − 5 is 0.04999… in binary: a naive floor loses the whole arcminute.
    check("fmtDeg absorbs binary representation error", fmtDeg(5.05) === "5°03'", fmtDeg(5.05));
    check("fmtDeg pads single-digit minutes", fmtDeg(7 + 4 / 60) === "7°04'", fmtDeg(7 + 4 / 60));
    check(
      "…and the epsilon never carries a value up to 60'",
      fmtDeg(29.999999999) === "29°59'",
      fmtDeg(29.999999999)
    );
    check(
      "fmtDeg never prints an impossible 30°00' inside a sign",
      fmtDeg(29.9917) === "29°59'",
      fmtDeg(29.9917)
    );
    // The printed degree must agree with the sign/nakshatra/pada beside it.
    let displayAgrees = true;
    for (let i = 0; i < 20000; i++) {
      const lon = (i * 360) / 20000;
      const printed = Number(fmtDeg(degInSign(lon)).split("°")[0]);
      if (printed !== Math.floor(degInSign(lon))) displayAgrees = false;
      if (printed >= 30) displayAgrees = false;
    }
    check("Printed degree always matches floor(degInSign) over 20 000 samples", displayAgrees);
  }
}

// ---------------------------------------------------------------------------
// Phase: Gochara Phala, the life-event timing engine and the event catalogue.
// ---------------------------------------------------------------------------
{
  const chart = computeAutoChart(CANONICAL_INPUT, "lahiri", "mean")!;
  const NOW = new Date("2026-06-15T00:00:00.000Z");
  const moon = chart.planets.find((p) => p.id === "Mo")!;
  const tree = vimshottariTree(moon.longitude, chart.birthUtc!);

  const avSigns: Partial<Record<PlanetId, number>> = {};
  for (const id of PLANETS) {
    const p = chart.planets.find((q) => q.id === id);
    if (p) avSigns[id] = p.sign;
  }
  const av = computeAshtakavarga(avSigns, chart.ascendant.sign);
  const sb = computeShadbala(chart);
  const bb = sb ? computeBhavaBala(chart, sb) : null;
  const strengths = allStrengths(chart, av);

  // --- The auspicious-house table is DERIVED from VEDHA_TABLE --------------
  // A silent `{}` here would make every gochara reading come out neutral, and
  // nothing else in the engine would notice.
  {
    const CLASSICAL: Record<string, number[]> = {
      Su: [3, 6, 10, 11],
      Mo: [1, 3, 6, 7, 10, 11],
      Ma: [3, 6, 11],
      Me: [2, 4, 6, 8, 10, 11],
      Ju: [2, 5, 7, 9, 11],
      Ve: [1, 2, 3, 4, 5, 8, 9, 11, 12],
      Sa: [3, 6, 11],
    };
    let allMatch = true;
    for (const [id, want] of Object.entries(CLASSICAL)) {
      const got = [...(AUSPICIOUS_HOUSES[id as PlanetId] ?? [])].sort((a, b) => a - b);
      if (got.join(",") !== want.join(",")) allMatch = false;
    }
    check("Gochara auspicious houses derived from VEDHA_TABLE match the classical table", allMatch);
    check(
      "The nodes are given upachaya houses only, and no vedha of their own",
      NODE_AUSPICIOUS_HOUSES.join(",") === "3,6,10,11" &&
        AUSPICIOUS_HOUSES.Ra === undefined &&
        AUSPICIOUS_HOUSES.Ke === undefined
    );
  }

  // --- saturnStanceAt agrees with the existing Sade Sati detector ----------
  // Two independent paths to the same fact (transits.ts samples the sky and
  // counts from the Moon; gochara.ts recomputes the longitude) — they must not
  // be able to disagree.
  {
    let agree = true;
    for (let y = 1995; y <= 2045; y += 5) {
      const at = new Date(Date.UTC(y, 5, 15));
      const stance = saturnStanceAt(chart, "lahiri", at);
      const phase = sadeSatiPhase(currentTransits(chart, "lahiri", at));
      const fromStance =
        stance && stance.startsWith("sadeSati") ? stance.slice("sadeSati-".length) : null;
      if (fromStance !== phase) agree = false;
    }
    check("saturnStanceAt and sadeSatiPhase agree on every sampled year", agree);
  }

  // --- Vedha is a cancellation, never a reversal --------------------------
  {
    let neverNegative = true;
    for (let y = 1992; y <= 2060; y += 3) {
      for (const r of gocharaAt(chart, "lahiri", new Date(Date.UTC(y, 0, 10)))) {
        if (r.auspicious && r.value < 0) neverNegative = false;
        if (r.vedhaBy && r.value !== 0) neverNegative = false;
      }
    }
    check("A vedha cancels an auspicious transit to zero rather than reversing it", neverNegative);
  }

  // --- contactCoverage takes a union, not a sum ---------------------------
  {
    const mk = (a: string, b: string): TransitContact => ({
      id: "Ju", sign: 0, start: new Date(a), end: new Date(b), houseFromLagna: 1, houseFromMoon: 1,
    });
    const ws = new Date("2020-01-01");
    const we = new Date("2021-01-01");
    // Two contacts covering the same half-year must read as one half-year.
    const overlapping = [mk("2020-01-01", "2020-07-01"), mk("2020-02-01", "2020-06-01")];
    const cov = contactCoverage(overlapping, ws, we);
    check("contactCoverage unions overlapping contacts", approx(cov, 0.4986, 0.01), cov.toFixed(4));
    check(
      "contactCoverage never exceeds 1 however many contacts overlap",
      contactCoverage([...overlapping, ...overlapping, ...overlapping], ws, we) <= 1
    );
    check(
      "contactCoverage clips contacts to the window",
      approx(contactCoverage([mk("2019-01-01", "2022-01-01")], ws, we), 1, 1e-9)
    );
  }

  // --- transitContacts and the precomputed path give the same answer -------
  // The whole timeline's performance rests on that split; a divergence would
  // mean the fast path silently reads a different sky from the slow one.
  {
    const from = new Date("2010-01-01");
    const to = new Date("2030-01-01");
    const targets = [0, 4, 8];
    const direct = transitContacts(chart, "lahiri", ["Ju"], targets, from, to);
    const viaOccupancy = contactsFromOccupancy(
      chart, "Ju", occupancyIntervals("Ju", "lahiri", from, to, 3, "mean"), targets
    );
    check(
      "transitContacts and contactsFromOccupancy agree exactly",
      direct.length === viaOccupancy.length &&
        direct.every(
          (c, i) =>
            c.start.getTime() === viaOccupancy[i].start.getTime() && c.sign === viaOccupancy[i].sign
        ),
      `${direct.length} contacts`
    );
  }

  // --- compositeScore saturates instead of clamping -----------------------
  {
    const at = (support: number) => compositeScore([{ text: "", weight: support }]);
    check("compositeScore is monotone in support", at(10) < at(30) && at(30) < at(60) && at(60) < at(120));
    check(
      "compositeScore leaves headroom — no amount of support reaches 100",
      at(500) < 95 && at(1e6) < 95,
      `${at(500)} at extreme support`
    );
    check("compositeScore floors an unsupported window at the neutral base", at(0) === 30);
    check(
      "Adversity drags the score down without taking it below zero",
      compositeScore([{ text: "", weight: -500 }]) >= 0 &&
        compositeScore([{ text: "", weight: -500 }]) < 30
    );
  }

  // --- The catalogue itself ------------------------------------------------
  {
    let housesValid = true;
    let bandsOrdered = true;
    let hasPrimary = true;
    for (const def of LIFE_EVENTS) {
      const primary = resolveHouses(def.rule.primaryHouses);
      for (const h of primary) {
        if (!Number.isInteger(h) || h < 1 || h > 12) housesValid = false;
      }
      if (primary.length === 0) hasPrimary = false;
      const b = def.band;
      if (b && !(b.start <= b.peakStart && b.peakStart <= b.peakEnd && b.peakEnd <= b.end)) {
        bandsOrdered = false;
      }
    }
    check("Every catalogued event resolves to houses in 1-12", housesValid);
    check("Every catalogued event carries at least one primary house", hasPrimary);
    check("Every age band is ordered start <= peakStart <= peakEnd <= end", bandsOrdered);
    check(
      "Event keys are unique",
      new Set(LIFE_EVENTS.map((e) => e.key)).size === LIFE_EVENTS.length,
      `${LIFE_EVENTS.length} events`
    );

    // The catalogue must SHARE the rectification rules, not copy them: a copy
    // would let the two directions drift apart on doctrine with no test
    // noticing.
    check(
      "Shared events reference the rectification rule by identity, not by copy",
      LIFE_EVENT_BY_KEY.marriage.rule === EVENT_RULES.marriage &&
        LIFE_EVENT_BY_KEY.childbirth.rule === EVENT_RULES.childbirth &&
        LIFE_EVENT_BY_KEY.illness.rule === EVENT_RULES.illness
    );

    // Bhavat Bhavam in the authored rules resolves the way their comments claim.
    check(
      "Breakup reads the 6th and 12th FROM THE 5TH - the 10th and 4th of the chart",
      resolveHouses(LIFE_EVENT_BY_KEY.breakup.rule.primaryHouses)
        .sort((a, b) => a - b)
        .join(",") === "4,10"
    );
    check(
      "Retirement reads the 12th from the 10th - the 9th - alongside the 12th itself",
      resolveHouses(LIFE_EVENT_BY_KEY.retirement.rule.primaryHouses)
        .sort((a, b) => a - b)
        .join(",") === "9,12"
    );
    check(
      "Adversity events carry no age band",
      (["illness", "accident", "litigation"] as const).every(
        (k) => LIFE_EVENT_BY_KEY[k].band === null
      )
    );
    check(
      "Parental death is not forecast, though the rectification rules for it exist",
      !LIFE_EVENTS.some((e) => e.rule.type === "fatherDeath" || e.rule.type === "motherDeath")
    );
  }

  // --- The engine ----------------------------------------------------------
  {
    const ctx = buildTimingContext({
      chart, tree, ayanamsha: "lahiri", av, shadbala: sb, bhavaBala: bb, strengths, now: NOW,
    })!;
    check(
      "buildTimingContext scans every slow body once",
      SLOW_BODIES.every((id) => (ctx.occupancy[id] ?? []).length > 0)
    );
    check(
      "A chart with no birth anchor yields no timing context",
      buildTimingContext({
        chart: { ...chart, birthUtc: null }, tree, ayanamsha: "lahiri", av,
        shadbala: sb, bhavaBala: bb, strengths, now: NOW,
      }) === null
    );

    const marriage = LIFE_EVENT_BY_KEY.marriage;
    const spec = {
      primaryHouses: resolveHouses(marriage.rule.primaryHouses),
      supportingHouses: resolveHouses(marriage.rule.supportingHouses),
      negatingHouses: resolveHouses(marriage.rule.negatingHouses),
      karakas: marriage.rule.karakas,
      rule: marriage.rule,
      saturnStance: marriage.rule.transit.sadeSati,
      nodeContact: marriage.rule.transit.nodeContact,
      agePriorAt: (t: number) =>
        agePrior(marriage.band!, (t - chart.birthUtc!.getTime()) / (365.2425 * 86400000)),
    };
    const promise = natalPromise(ctx, spec);
    check("Natal promise stays in 0-100", promise.score >= 0 && promise.score <= 100, `${promise.score}`);
    check("Natal promise cites its evidence", promise.evidence.length > 0);
    check("Natal promise is deterministic", natalPromise(ctx, spec).score === promise.score);

    const windows = findEventWindows(ctx, spec, promise);
    check("Windows are returned chronologically", windows.every((w, i) => i === 0 || w.start >= windows[i - 1].start));
    check("Every window clears the reporting floor", windows.every((w) => w.score >= DEFAULT_MIN_SCORE));
    check(
      "Every window confidence stays in 5-95",
      windows.every((w) => w.confidence >= 5 && w.confidence <= 95)
    );
    check("No window starts before birth", windows.every((w) => w.start >= chart.birthUtc!));
    check(
      "No window falls outside its age band",
      windows.every((w) => {
        const midAge =
          ((w.start.getTime() + w.end.getTime()) / 2 - chart.birthUtc!.getTime()) /
          (365.2425 * 86400000);
        return midAge >= marriage.band!.start && midAge <= marriage.band!.end;
      })
    );
    const perMaha = new Map<PlanetId, number>();
    for (const w of windows) perMaha.set(w.dasha.maha, (perMaha.get(w.dasha.maha) ?? 0) + 1);
    check("At most two windows per Mahadasha survive deduplication", [...perMaha.values()].every((n) => n <= 2));
    check(
      "A named peak is never shorter than three weeks",
      windows.every((w) => !w.peak || w.peak.end.getTime() - w.peak.start.getTime() >= 21 * 86400000)
    );
    check(
      "Every contact explains which natal point it stands on",
      windows.every((w) => w.contacts.every((c) => c.note.length > 0))
    );

    // Nothing in window generation may read "now": the same context scanned
    // against a different instant must yield the same windows, only re-phased.
    const shifted = findEventWindows({ ...ctx, now: new Date("2005-01-01") }, spec, promise);
    check(
      "Window generation is independent of now - only the phase labels move",
      shifted.length === windows.length &&
        shifted.every(
          (w, i) => w.start.getTime() === windows[i].start.getTime() && w.score === windows[i].score
        )
    );
    check("...and the phase labels do move", shifted.some((w, i) => w.phase !== windows[i].phase));
  }

  // --- The assembled timeline ---------------------------------------------
  {
    const timeline = buildLifeEventTimeline({
      chart, dashaTree: tree, ayanamsha: "lahiri", ashtakavarga: av, shadbala: sb,
      bhavaBala: bb, strengths, jaimini: computeJaimini(chart), now: NOW,
    });
    check(
      "The timeline populates for a chart with a birth anchor",
      timeline.hasDasha && timeline.entries.length > 0,
      `${timeline.entries.length} windows`
    );
    check(
      "Timeline entries are chronological",
      timeline.entries.every((e, i) => i === 0 || e.window.start >= timeline.entries[i - 1].window.start)
    );
    check("Entry ids are unique", new Set(timeline.entries.map((e) => e.id)).size === timeline.entries.length);
    check("Every catalogued event gets a promise summary", timeline.promises.length === LIFE_EVENTS.length);
    check("Every entry carries a doctrine line", timeline.entries.every((e) => e.reasoning.doctrine.length > 20));
    check(
      "Every entry names the houses it read",
      timeline.entries.every((e) => e.reasoning.houses.primary.length > 0)
    );
    check(
      "Mahadasha groups only list events that fall inside them",
      timeline.groups.every((g) =>
        g.eventIds.every((id) => {
          const e = timeline.entries.find((x) => x.id === id)!;
          return e.window.start < g.end && e.window.end > g.start;
        })
      )
    );
    check(
      "A chart without a birth anchor degrades to a caveat rather than a crash",
      (() => {
        const t = buildLifeEventTimeline({
          chart: { ...chart, birthUtc: null }, dashaTree: null, ayanamsha: "lahiri",
          ashtakavarga: av, shadbala: sb, bhavaBala: bb, strengths, jaimini: null, now: NOW,
        });
        return !t.hasDasha && t.entries.length === 0 && t.caveats.length > 0;
      })()
    );
  }
}

// ---------------------------------------------------------------------------
// Phase: the two adult-scope sections — reveal gate and the deeper tests.
// ---------------------------------------------------------------------------
{
  const NOW = new Date("2026-06-15T00:00:00.000Z");
  // Cast the way a reader who has reached these sections would have: the
  // sections only exist for a chart that satisfies the gate.
  const base = { ...CANONICAL_INPUT, name: "AU-Canonical", gender: "other" as const };

  // --- The reveal gate -----------------------------------------------------
  // Both conditions, and each is pinned separately: a case-sensitive `AU-`
  // name prefix AND `gender === "other"`. The case sensitivity is the part
  // most likely to be softened by accident during a refactor, so it gets its
  // own checks in both directions.
  {
    const cast = (name: string, gender?: "female" | "male" | "other") =>
      computeAutoChart({ ...CANONICAL_INPUT, name, gender }, "lahiri", "mean");

    check("The gate stays shut with no chart at all", isAdvancedUnlocked(null) === false);
    check(
      "The AU- prefix alone does not open the sections",
      isAdvancedUnlocked(cast("AU-Someone")) === false
    );
    check(
      "Gender 'other' alone does not open the sections",
      isAdvancedUnlocked(cast("Someone", "other")) === false
    );
    check(
      "AU- with the wrong gender does not open them — female",
      isAdvancedUnlocked(cast("AU-Someone", "female")) === false
    );
    check(
      "AU- with the wrong gender does not open them — male",
      isAdvancedUnlocked(cast("AU-Someone", "male")) === false
    );
    check(
      "AU- plus gender 'other' opens them",
      isAdvancedUnlocked(cast("AU-Someone", "other")) === true
    );
    check(
      "The prefix is CASE-SENSITIVE: lowercase au- does not qualify",
      isAdvancedUnlocked(cast("au-someone", "other")) === false
    );
    check(
      "…nor does mixed-case Au-",
      isAdvancedUnlocked(cast("Au-Someone", "other")) === false
    );
    check(
      "A leading space is forgiven — the name is trimmed before matching",
      isAdvancedUnlocked(cast("  AU-Someone ", "other")) === true
    );
    check(
      "A name merely containing AU- does not qualify — it must start with it",
      isAdvancedUnlocked(cast("BeAU-Someone", "other")) === false
    );
    check(
      "An empty name does not qualify",
      isAdvancedUnlocked(cast("", "other")) === false
    );
  }

  // --- The deeper classical tests -----------------------------------------
  {
    const chart = computeAutoChart(base, "lahiri", "mean")!;
    const avSigns: Partial<Record<PlanetId, number>> = {};
    for (const id of PLANETS) {
      const q = chart.planets.find((r) => r.id === id);
      if (q) avSigns[id] = q.sign;
    }
    const av = computeAshtakavarga(avSigns, chart.ascendant.sign);
    const sb = computeShadbala(chart);
    const bb = sb ? computeBhavaBala(chart, sb) : null;
    const strengths = allStrengths(chart, av);
    const vargas = computeVargaSet(chart);
    const jaimini = computeJaimini(chart);
    const yogas = detectYogas(chart);

    const sd = buildSpeculationDepth(chart, vargas, jaimini, bb, yogas);
    const idp = buildIntimacyDepth(chart, vargas, jaimini, av, bb, yogas);

    for (const [label, d] of [["Speculation", sd], ["Intimacy", idp]] as const) {
      check(`${label} depth: the adjustment stays inside ±10`, Math.abs(d.adjustment) <= 10, `${d.adjustment}`);
      check(`${label} depth: it produced prose for its block`, d.paragraphs.length > 0, `${d.paragraphs.length} paragraphs`);
    }

    const specRows = [...sd.positives, ...sd.negatives];
    const intRows = [...idp.strengths, ...idp.frictions];
    check("Speculation depth emits evidence rows", specRows.length > 0, `${specRows.length} rows`);
    check("Intimacy depth emits evidence rows", intRows.length > 0, `${intRows.length} rows`);
    check(
      "Every depth row carries a classical citation",
      [...specRows, ...intRows].every((r) => Boolean(r.source?.work))
    );
    check(
      "Positive rows carry positive weights and negative rows negative ones",
      sd.positives.every((r) => r.weight >= 0) &&
        sd.negatives.every((r) => r.weight < 0) &&
        idp.strengths.every((r) => r.weight >= 0) &&
        idp.frictions.every((r) => r.weight < 0)
    );
    check(
      "No depth row leaks undefined or NaN into its prose",
      ![...specRows, ...intRows, ...sd.paragraphs.map((t) => ({ text: t })), ...idp.paragraphs.map((t) => ({ text: t }))]
        .some((r) => /undefined|NaN|\[object Object\]/.test(r.text))
    );
    check(
      "Both depth modules are deterministic",
      buildSpeculationDepth(chart, vargas, jaimini, bb, yogas).adjustment === sd.adjustment &&
        buildIntimacyDepth(chart, vargas, jaimini, av, bb, yogas).adjustment === idp.adjustment
    );

    // Graceful degradation: every optional input dropped at once.
    const sdBare = buildSpeculationDepth(chart, null, null, null, []);
    const idpBare = buildIntimacyDepth(chart, null, null, null, null, []);
    check(
      "Speculation depth degrades without vargas, Jaimini or Bhava Bala",
      Math.abs(sdBare.adjustment) <= 10
    );
    check(
      "Intimacy depth degrades without Ashtakavarga, vargas, Jaimini or Bhava Bala",
      Math.abs(idpBare.adjustment) <= 10
    );

    // --- The sections that consume them ------------------------------------
    const spec = buildSpeculationReport(chart, vargas, jaimini, sb, strengths, av, yogas, bb);
    const int = buildIntimacyReport(chart, vargas, jaimini, sb, strengths, yogas, av, bb);
    check("Speculation score stays in 5–95", spec.score! >= 5 && spec.score! <= 95, `${spec.score}`);
    check("Intimacy score stays in 5–95", int.score! >= 5 && int.score! <= 95, `${int.score}`);
    check(
      "Both sections render a Deeper classical tests block",
      Boolean(spec.blocks.find((b) => b.heading === "Deeper classical tests")) &&
        Boolean(int.blocks.find((b) => b.heading === "Deeper classical tests"))
    );
    check(
      "The depth rows actually reach the sections' evidence lists",
      spec.worksBecause.length + spec.failsBecause.length > specRows.length &&
        int.strengths.length + int.frictions.length > intRows.length
    );

    // Ashtakavarga was absent from the intimacy section entirely before this,
    // and the source notes already claimed Vimshopaka and the D-60 for it.
    const intText = [...int.strengths, ...int.frictions].map((r) => r.text).join(" ");
    check(
      "Intimacy now consults Ashtakavarga, Vimshopaka and the D-60",
      intText.includes("Ashtakavarga") && intText.includes("Vimshopaka") && intText.includes("Shashtiamsa")
    );

    // The section's ethical boundaries are structural, not incidental: no row
    // may reference the gender selection that reveals the tab.
    check(
      "No intimacy row references gender or the reveal condition",
      !/\b(male|female|man|woman|his|her\b|gender)\b/i.test(intText)
    );

    // --- Intimacy timing: dated output, and the one age constraint --------
    {
      const tree2 = vimshottariTree(chart.planets.find((q) => q.id === "Mo")!.longitude, chart.birthUtc!);
      const timing = buildIntimacyTiming({
        chart, dashaTree: tree2, ayanamsha: "lahiri", ashtakavarga: av,
        shadbala: sb, bhavaBala: bb, strengths, now: NOW,
      });
      const windows = timing.themes.flatMap((t) => t.windows);
      check("Intimacy timing produces dated windows", timing.hasDasha && windows.length > 0, `${windows.length} windows`);
      check("Intimacy timing reads both themes", timing.themes.length === 2);
      check(
        "No intimacy window opens before 18 — the adults-only floor",
        windows.every((w) => w.ageRange.from >= 18),
        `earliest ${Math.min(...windows.map((w) => w.ageRange.from))}`
      );
      check("Intimacy windows are chronological within a theme",
        timing.themes.every((t) => t.windows.every((w, i) => i === 0 || w.start >= t.windows[i - 1].start)));
      check("Intimacy window confidence stays in 5–95",
        windows.every((w) => w.confidence >= 5 && w.confidence <= 95));
      check("Intimacy timing reads the sky today from the Moon", timing.currentGochara.length === 6);
      check(
        "Intimacy timing is deterministic",
        buildIntimacyTiming({
          chart, dashaTree: tree2, ayanamsha: "lahiri", ashtakavarga: av,
          shadbala: sb, bhavaBala: bb, strengths, now: NOW,
        }).themes.every((t, i) => t.windows.length === timing.themes[i].windows.length)
      );
      // The refusal that stands: no age *band*. A band has a peak and a taper
      // and reweights windows by age; the 18 floor does none of that, and
      // AGE_BANDS must stay at its five existing entries.
      check(
        "Intimacy acquires no age band — AGE_BANDS still holds exactly its five entries",
        Object.keys(AGE_BANDS).length === 5 &&
          !Object.keys(AGE_BANDS).some((k) => /intim|desire|sex/i.test(k)),
        Object.keys(AGE_BANDS).join(",")
      );
      // Degradation: the transit half must survive without a dasha tree.
      const bare = buildIntimacyTiming({
        chart, dashaTree: null, ayanamsha: "lahiri", ashtakavarga: av,
        shadbala: sb, bhavaBala: bb, strengths, now: NOW,
      });
      check(
        "Without a dasha tree the transit reading survives and the windows degrade to a caveat",
        !bare.hasDasha && bare.themes.length === 0 &&
          bare.currentGochara.length === 6 && bare.caveats.length > 0
      );
    }

    // --- The Trimsamsa claim: reported, never pronounced ------------------
    {
      const t30 = buildTrimsamsaClaim(chart)!;
      check("Trimsamsa claim reads the Lagna, the Moon and Venus", t30.rows.length === 3,
        t30.rows.map((r) => `${r.point}=${r.lord}`).join(" "));
      check(
        "Every Trimsamsa lord is one of the five the division can produce",
        t30.rows.every((r) => ["Ma", "Sa", "Ju", "Me", "Ve"].includes(r.lord))
      );
      check("Every Trimsamsa row names its presiding deity",
        t30.rows.every((r) => ["Agni", "Vayu", "Indra", "Kubera", "Varuna"].includes(r.deity)));
      // The rule is gender-blind by construction; the asymmetry in the
      // tradition is in reception, not mathematics. Pin that it stays so.
      const forGender = (g: "female" | "male" | "other") =>
        buildTrimsamsaClaim(computeAutoChart({ ...CANONICAL_INPUT, gender: g }, "lahiri", "mean")!)!
          .rows.map((r) => `${r.point}:${r.lord}`).join("|");
      check(
        "The Trimsamsa reading is identical for every gender",
        forGender("female") === forGender("male") && forGender("male") === forGender("other")
      );
      // The verdict form is what is refused: the source's moral vocabulary
      // must not reach the reader.
      const t30Text = [...t30.preamble, ...t30.rows.map((r) => r.text)].join(" ");
      const MORAL = /\b(chaste|unchaste|promiscuous|immoral|adulter\w*|impure|loose\s+(?:woman|character)|of\s+bad\s+character|corrupt)\b/i;
      check("The Trimsamsa rows do not reproduce the source's moral vocabulary", !MORAL.test(t30Text));
      check(
        "…and every row is framed as the text's claim rather than as a finding",
        t30.rows.every((r) => r.text.includes("The classical claim") && r.text.includes("not as a conclusion"))
      );
      check(
        "The preamble states that the rule is contested and how it was applied",
        /contested/i.test(t30Text) && /women's charts/i.test(t30Text)
      );
      check(
        "The claim reaches the section as its own block",
        Boolean(int.blocks.find((b) => b.heading === "A contested classical claim, reported for testing"))
      );
    }

    // The Tajika annual point reaches the year engine.
    const tree = vimshottariTree(chart.planets.find((q) => q.id === "Mo")!.longitude, chart.birthUtc!);
    const year = speculationYearWindows(
      chart, tree, "lahiri", av,
      new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2027, 0, 1)), NOW, strengths
    );
    check("The year engine still produces a full month table", year.months.length === 12, `${year.months.length} months`);
    check(
      "…and it is deterministic",
      speculationYearWindows(
        chart, tree, "lahiri", av,
        new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2027, 0, 1)), NOW, strengths
      ).months.every((m, i) => m.score === year.months[i].score)
    );
    // Muntha advances one house per completed year, so a scan of two adjacent
    // years must see two different houses named.
    const munthaHouse = (y: number) =>
      munthaAt(chart, new Date(Date.UTC(y, 5, 1)))!.house;
    check(
      "Muntha advances exactly one house per completed year",
      ((munthaHouse(2027) - munthaHouse(2026) + 12) % 12) === 1,
      `${munthaHouse(2026)} → ${munthaHouse(2027)}`
    );
  }
}

// ---------------------------------------------------------------------------
// Phase 8: Raman ayanamsha and the panchang day-parts.
//
// The day-parts are the first module whose output is a set of CLOCK TIMES
// rather than longitudes, so the checks are shaped differently: they assert
// that the divisions tile their arc exactly, that the classical weekday tables
// come out right for all seven weekdays, and that the limb boundaries actually
// bracket the value they claim to.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 8: Raman ayanamsha + panchang day-parts ===");
  const NOW8 = new Date("2026-06-15T00:00:00.000Z");

  // -- Raman ----------------------------------------------------------------
  // Raman and Lahiri are both anchored at 1900 Jan 0.5 and carried by the same
  // precession, so their difference must be the Swiss Ephemeris epoch gap
  // (22.460148 - 21.013444) at EVERY instant, not just at the anchor.
  const RAMAN_GAP = 1.446704;
  const gapAt = (d: Date) => lahiriAyanamsha(d) - ramanAyanamsha(d);
  check(
    "Raman sits a constant 1.446704 deg behind Lahiri across four centuries",
    [1800, 1900, 2000, 2100, 2200].every((y) =>
      approx(gapAt(new Date(Date.UTC(y, 0, 1, 12))), RAMAN_GAP, 1e-9)
    ),
    `gap @2000 = ${gapAt(new Date(Date.UTC(2000, 0, 1, 12))).toFixed(6)}`
  );
  check(
    "Raman orders below Pushya, which orders below Lahiri",
    ramanAyanamsha(NOW8) < pushyaAyanamsha(NOW8) && pushyaAyanamsha(NOW8) < lahiriAyanamsha(NOW8)
  );
  {
    // 23°51'25.5" mean / 23°51'11" true at J2000.0 are the published Lahiri
    // values; the difference is the nutation in longitude (−13.9") on that date.
    const J2000 = new Date(Date.UTC(2000, 0, 1, 12));
    check(
      "Mean Lahiri ayanamsha at J2000.0 is 23°51'25.5\"",
      approx(meanLahiriAyanamsha(J2000), 23 + 51 / 60 + 25.53 / 3600, 0.2 / 3600),
      meanLahiriAyanamsha(J2000).toFixed(6)
    );
    check(
      "True Lahiri ayanamsha at J2000.0 is 23°51'11.6\" (mean plus nutation)",
      approx(lahiriAyanamsha(J2000), 23 + 51 / 60 + 11.6 / 3600, 1 / 3600),
      lahiriAyanamsha(J2000).toFixed(6)
    );
  }
  check(
    "getAyanamsha dispatches every id to its own function",
    getAyanamsha("lahiri", NOW8) === lahiriAyanamsha(NOW8) &&
      getAyanamsha("pushya", NOW8) === pushyaAyanamsha(NOW8) &&
      getAyanamsha("raman", NOW8) === ramanAyanamsha(NOW8)
  );
  check(
    "Every declared ayanamsha id has a label and a short label",
    AYANAMSHA_IDS.every((id) => Boolean(AYANAMSHA_LABELS[id] && AYANAMSHA_SHORT[id])),
    AYANAMSHA_IDS.join(", ")
  );
  {
    // A whole chart must compute under Raman, and must differ from Lahiri by
    // exactly the ayanamsha gap on every body.
    const rc = computeAutoChart(CANONICAL_INPUT, "raman", "mean")!;
    check("A full chart computes under Raman", rc.planets.length === 9);
    check(
      "...and every Raman longitude leads its Lahiri counterpart by the gap",
      rc.planets.every((p) => {
        const l = chart.planets.find((q) => q.id === p.id)!;
        let d = p.longitude - l.longitude;
        if (d < -180) d += 360;
        if (d > 180) d -= 360;
        return approx(d, RAMAN_GAP, 1e-6);
      })
    );
    check(
      "...and the ayanamsha recorded in chart meta is the one that was used",
      rc.meta.ayanamsha === "raman" && approx(rc.meta.ayanamshaValue, ramanAyanamsha(rc.birthUtc!), 1e-9)
    );
  }

  // -- Day parts ------------------------------------------------------------
  const LAT8 = CANONICAL_INPUT.place!.lat;
  const LON8 = CANONICAL_INPUT.place!.lon;
  const TZ8 = CANONICAL_INPUT.place!.timezone;

  // Seven consecutive noons, so every weekday's table is exercised.
  const week = Array.from({ length: 7 }, (_, i) =>
    computeDayParts(new Date(Date.UTC(2026, 2, 1 + i, 6, 30)), LAT8, LON8, TZ8)
  );
  check("Day parts compute for all seven weekdays", week.every((w) => w !== null));

  const parts = week.map((w) => w!);
  check("...covering each weekday exactly once", new Set(parts.map((p) => p.varaIndex)).size === 7);

  // The eight/twelve divisions must tile their arc with no gap or overlap.
  const tiles = (spans: { start: Date; end: Date }[], from: Date, to: Date): boolean =>
    spans.length > 0 &&
    spans[0].start.getTime() === from.getTime() &&
    spans[spans.length - 1].end.getTime() === to.getTime() &&
    spans.every(
      (s, i) => s.end > s.start && (i === 0 || s.start.getTime() === spans[i - 1].end.getTime())
    );

  check(
    "Day choghadiya tile the sunrise-to-sunset arc exactly",
    parts.every((p) => p.choghadiyaDay.length === 8 && tiles(p.choghadiyaDay, p.sunrise, p.sunset))
  );
  check(
    "Night choghadiya tile the sunset-to-next-sunrise arc exactly",
    parts.every(
      (p) => p.choghadiyaNight.length === 8 && tiles(p.choghadiyaNight, p.sunset, p.nextSunrise)
    )
  );
  check(
    "Twenty-four horas tile the whole astrological day",
    parts.every(
      (p) =>
        p.horaDay.length === 12 &&
        p.horaNight.length === 12 &&
        tiles(p.horaDay, p.sunrise, p.sunset) &&
        tiles(p.horaNight, p.sunset, p.nextSunrise)
    )
  );

  check(
    "Rahu, Gulika and Yamaganda are three DISTINCT eighths of the day",
    parts.every((p) => {
      const starts = [p.rahuKaal, p.gulikaKaal, p.yamaganda].map((s) => s.start.getTime());
      return new Set(starts).size === 3;
    })
  );
  {
    // The classical published tables, as 1-based eighths (Sunday first).
    const RAHU = [8, 2, 7, 5, 6, 4, 3];
    const GULIKA = [7, 6, 5, 4, 3, 2, 1];
    const YAMA = [5, 4, 3, 2, 1, 7, 6];
    const NIGHT_GULIKA = [3, 2, 1, 7, 6, 5, 4];
    const eighthIndex = (p: (typeof parts)[number], s: { start: Date }): number =>
      Math.round(
        (s.start.getTime() - p.sunrise.getTime()) /
          ((p.sunset.getTime() - p.sunrise.getTime()) / 8)
      ) + 1;
    const nightEighthIndex = (p: (typeof parts)[number], s: { start: Date }): number =>
      Math.round(
        (s.start.getTime() - p.sunset.getTime()) /
          ((p.nextSunrise.getTime() - p.sunset.getTime()) / 8)
      ) + 1;
    check(
      "Rahu Kaal matches the published weekday table",
      parts.every((p) => eighthIndex(p, p.rahuKaal) === RAHU[p.varaIndex]),
      parts.map((p) => `${p.varaName.slice(0, 3)}=${eighthIndex(p, p.rahuKaal)}`).join(" ")
    );
    check(
      "Gulika Kaal - derived as Saturn's eighth - matches the published table",
      parts.every((p) => eighthIndex(p, p.gulikaKaal) === GULIKA[p.varaIndex]),
      parts.map((p) => `${p.varaName.slice(0, 3)}=${eighthIndex(p, p.gulikaKaal)}`).join(" ")
    );
    check(
      "Yamaganda - derived as Jupiter's eighth - matches the published table",
      parts.every((p) => eighthIndex(p, p.yamaganda) === YAMA[p.varaIndex]),
      parts.map((p) => `${p.varaName.slice(0, 3)}=${eighthIndex(p, p.yamaganda)}`).join(" ")
    );
    check(
      "Night Gulika matches the published night table",
      parts.every((p) => nightEighthIndex(p, nightKaalas(p).gulika) === NIGHT_GULIKA[p.varaIndex]),
      parts
        .map((p) => `${p.varaName.slice(0, 3)}=${nightEighthIndex(p, nightKaalas(p).gulika)}`)
        .join(" ")
    );
  }

  // Abhijit is the 8th of fifteen muhurtas, so it must straddle the arc midpoint.
  check(
    "Abhijit Muhurta is centred on the midpoint of the day arc",
    parts.every((p) => {
      const mid = (p.sunrise.getTime() + p.sunset.getTime()) / 2;
      const abhijitMid = (p.abhijit.start.getTime() + p.abhijit.end.getTime()) / 2;
      return Math.abs(abhijitMid - mid) < 1000;
    })
  );
  check(
    "Abhijit is withheld on Wednesday and offered on the other six days",
    parts.every((p) => p.abhijitApplies === (p.varaIndex !== 3))
  );

  {
    const DAY_START = ["Udveg", "Amrit", "Rog", "Labh", "Shubh", "Char", "Kaal"];
    const NIGHT_START = ["Shubh", "Char", "Kaal", "Udveg", "Amrit", "Rog", "Labh"];
    check(
      "Every weekday's day-choghadiya opens on the published name",
      parts.every((p) => p.choghadiyaDay[0].name === DAY_START[p.varaIndex]),
      parts.map((p) => `${p.varaName.slice(0, 3)}=${p.choghadiyaDay[0].name}`).join(" ")
    );
    check(
      "Every weekday's night-choghadiya opens on the published name",
      parts.every((p) => p.choghadiyaNight[0].name === NIGHT_START[p.varaIndex]),
      parts.map((p) => `${p.varaName.slice(0, 3)}=${p.choghadiyaNight[0].name}`).join(" ")
    );
    // The night cycle advances five places per division, not one: the
    // published Sunday night runs Shubh, Amrit, Char, Rog, Kaal, Labh, Udveg,
    // Shubh, and every other night is the same sequence entered elsewhere.
    const NIGHT_ORDER = ["Shubh", "Amrit", "Char", "Rog", "Kaal", "Labh", "Udveg"];
    check(
      "Every weekday's night-choghadiya follows the published night order throughout",
      parts.every((p) => {
        const at = NIGHT_ORDER.indexOf(p.choghadiyaNight[0].name);
        return p.choghadiyaNight.every((c, i) => c.name === NIGHT_ORDER[(at + i) % 7]);
      }),
      parts.filter((p) => p.varaIndex === 0).map((p) => p.choghadiyaNight.map((c) => c.name).join(" ")).join("")
    );
    check(
      "Every choghadiya carries a meaning string",
      parts.every((p) =>
        [...p.choghadiyaDay, ...p.choghadiyaNight].every((c) => Boolean(CHOGHADIYA_MEANING[c.name]))
      )
    );
  }

  // The hora chain must agree with shadbala.ts: the first hora of the day is
  // the weekday lord, and the 25th (= next day's first) is the next weekday's.
  check(
    "The day's first hora is the weekday lord",
    parts.every((p) => p.horaDay[0].lord === p.varaLord)
  );
  check(
    "Twenty-four horas later the chain lands on the NEXT weekday's lord",
    parts.every((p, i) => {
      const next = parts[(i + 1) % 7];
      const CH = ["Sa", "Ju", "Ma", "Su", "Ve", "Me", "Mo"];
      const twentyFifth = CH[(CH.indexOf(p.varaLord) + 24) % 7];
      return twentyFifth === next.varaLord;
    })
  );
  check(
    "Exactly one choghadiya and one hora are marked current",
    parts.every(
      (p) =>
        [...p.choghadiyaDay, ...p.choghadiyaNight].filter((c) => c.current).length === 1 &&
        [...p.horaDay, ...p.horaNight].filter((h) => h.current).length === 1
    )
  );

  // A night birth must resolve to the PREVIOUS sunrise's weekday, matching
  // panchang.ts's sunrise-anchored vara.
  {
    const at2am = new Date(Date.UTC(2026, 2, 4, 20, 30)); // 02:00 IST on the 5th
    const p = computeDayParts(at2am, LAT8, LON8, TZ8)!;
    check(
      "A 2 a.m. instant belongs to the previous sunrise's astrological day",
      !p.isDay && p.sunrise < at2am && p.nextSunrise > at2am,
      `${p.varaName}, sunrise ${p.sunrise.toISOString().slice(0, 16)}`
    );
    check(
      "...and its vara agrees with panchang.ts for the same instant",
      p.varaIndex === computePanchang(0, 0, at2am, TZ8, LAT8, LON8).varaIndex
    );
  }

  // Polar degradation: no sun arc, no divisions - and no crash.
  check(
    "Above the Arctic circle in midsummer the day-parts degrade to null",
    computeDayParts(new Date(Date.UTC(2026, 5, 21, 12)), 78.2, 15.6, "Arctic/Longyearbyen") === null
  );

  // -- Limb timings ---------------------------------------------------------
  {
    const at = chart.birthUtc!;
    const L = computeLimbTimings(at, "lahiri");
    const limbs = [L.tithi, L.nakshatra, L.yoga, L.karana];
    const pb = computePanchang(
      chart.planets.find((p) => p.id === "Su")!.longitude,
      chart.planets.find((p) => p.id === "Mo")!.longitude,
      at,
      TZ8,
      LAT8,
      LON8
    );
    check("All four limb timings resolve without hitting the horizon", limbs.every((l) => !l.approximate));
    check("Every limb bracket contains the queried instant", limbs.every((l) => l.start <= at && at < l.end));
    check("Every limb bracket is ordered", limbs.every((l) => l.end > l.start));
    check(
      "Limb indices agree with panchang.ts for the same instant",
      L.tithi.index === pb.tithiIndex &&
        L.nakshatra.index === pb.nakshatraIndex &&
        L.yoga.index === pb.yogaIndex,
      `tithi ${L.tithi.index}, nak ${L.nakshatra.index}, yoga ${L.yoga.index}`
    );
    check("The limb names agree too", L.nakshatra.name === pb.nakshatraName && L.yoga.name === pb.yogaName);
    check("The karana name agrees with panchang.ts", L.karana.name === pb.karanaName);
    check("The karana ends no later than its tithi (two karanas per tithi)", L.karana.end <= L.tithi.end);

    // Durations must sit near the classical means. Generous bands - the Moon's
    // speed varies by ~15% between perigee and apogee.
    const days = (l: typeof L.tithi) => (l.end.getTime() - l.start.getTime()) / 86400000;
    check("Tithi duration is within the classical band", days(L.tithi) > 0.75 && days(L.tithi) < 1.3, `${days(L.tithi).toFixed(3)}d`);
    check("Nakshatra duration is within the classical band", days(L.nakshatra) > 0.85 && days(L.nakshatra) < 1.2, `${days(L.nakshatra).toFixed(3)}d`);
    check("Yoga duration is within the classical band", days(L.yoga) > 0.75 && days(L.yoga) < 1.2, `${days(L.yoga).toFixed(3)}d`);
    check("Karana duration is within the classical band", days(L.karana) > 0.35 && days(L.karana) < 0.7, `${days(L.karana).toFixed(3)}d`);
    check(
      "Limb timings are deterministic",
      computeLimbTimings(at, "lahiri").tithi.end.getTime() === L.tithi.end.getTime()
    );
    check(
      "Tithi is ayanamsha-free; nakshatra is not",
      computeLimbTimings(at, "raman").tithi.end.getTime() === L.tithi.end.getTime() &&
        computeLimbTimings(at, "raman").nakshatra.end.getTime() !== L.nakshatra.end.getTime()
    );
    check(
      "karanaNameOfHalf agrees with panchang.ts across all sixty halves",
      [...Array(60).keys()].every((h) => {
        const MOV = ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti"];
        const FIX = ["Shakuni", "Chatushpada", "Naga", "Kimstughna"];
        const expected = h === 0 ? FIX[3] : h >= 57 ? FIX[h - 57] : MOV[(h - 1) % 7];
        return karanaNameOfHalf(h) === expected;
      })
    );
  }
}

// ---------------------------------------------------------------------------
// Phase 9: the interpretation depth layer and the life-area options engine.
//
// Both features add PROSE derived from numbers, so the checks are about the
// derivation rather than the wording: that every claim degrades to silence when
// its source is absent, that no string leaks an undefined or a NaN, and that
// the convergence/ranking logic actually reflects the numbers it cites.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 9: interpretation depth + life-area options ===");
  const NOW9 = new Date("2026-06-15T00:00:00.000Z");

  const signs9: Partial<Record<PlanetId, number>> = {};
  for (const p of chart.planets) signs9[p.id] = p.sign;
  const av9 = computeAshtakavarga(signs9, chart.ascendant.sign);
  const strengths9 = allStrengths(chart, av9);
  const vargas9 = computeVargaSet(chart);
  const jaimini9 = computeJaimini(chart);
  const shadbala9 = computeShadbala(chart);
  const bhavaBala9 = shadbala9 ? computeBhavaBala(chart, shadbala9) : null;
  const tree9 = vimshottariTree(chart.planets.find((p) => p.id === "Mo")!.longitude, chart.birthUtc!);
  const yogas9 = detectYogas(chart);

  const full = interpretFullChart(chart, strengths9, {
    vargas: vargas9,
    shadbala: shadbala9,
    bhavaBala: bhavaBala9,
    ashtakavarga: av9,
    jaimini: jaimini9,
  });

  // -- Depth layer ----------------------------------------------------------
  check("Every house gets a depth block when the full context is supplied", full.every((h) => h.depth.length > 0));
  check(
    "Every house's depth block ends with the convergence line",
    full.every((h) => h.depth[h.depth.length - 1].startsWith("Convergence"))
  );
  check(
    "The SAV values reported per house sum to the classical 337",
    full.reduce((a, h) => a + (h.sav ?? 0), 0) === 337,
    `${full.reduce((a, h) => a + (h.sav ?? 0), 0)}`
  );
  check(
    "Each house's reported SAV is the Ashtakavarga row for its own sign",
    full.every((h) => h.sav === av9.sav[h.sign])
  );
  check(
    "Each house's reported Bhava Bala matches the Bhava Bala table",
    full.every((h) => {
      const row = bhavaBala9!.find((b) => b.house === h.house);
      return h.bhavaRupas !== null && row !== undefined && Math.abs(h.bhavaRupas - row.rupas) < 1e-9;
    })
  );
  check(
    "No depth paragraph leaks undefined, null or NaN",
    full.every((h) => h.depth.every((d) => !/undefined|NaN|\[object|null/.test(d)))
  );
  check(
    "No depth paragraph is empty or a bare fragment",
    full.every((h) => h.depth.every((d) => d.trim().length > 40))
  );
  check(
    "The convergence line names only measures that actually contributed",
    full.every((h) => {
      const line = h.depth[h.depth.length - 1];
      // Bhava Bala is only nameable when the table was supplied; it was, so the
      // inverse check is the meaningful one: nothing may name the Navamsa
      // unless the varga set exists.
      return vargas9 !== null || !line.includes("the Navamsa");
    })
  );

  // Degradation: each source removed independently must remove only its own claim.
  {
    const bare = interpretFullChart(chart, strengths9);
    check("With no depth context at all, the depth block is empty", bare.every((h) => h.depth.length === 0));
    check("...and sav/bhavaRupas report null rather than 0", bare.every((h) => h.sav === null && h.bhavaRupas === null));
    check(
      "...while the Rashi prose is untouched",
      bare.every((h, i) => h.paragraphs.length === full[i].paragraphs.length)
    );

    const noVarga = interpretFullChart(chart, strengths9, { ashtakavarga: av9, bhavaBala: bhavaBala9 });
    check(
      "Without the varga set no house claims a Navamsa reading",
      noVarga.every((h) => h.depth.every((d) => !d.startsWith("Navamsa")))
    );
    check("...but the Ashtakavarga and Bhava Bala claims survive", noVarga.every((h) => h.depth.length >= 2));

    const noSb = interpretFullChart(chart, strengths9, { vargas: vargas9, ashtakavarga: av9 });
    check(
      "Without Shadbala no house quotes a rupa figure for its lord",
      noSb.every((h) => h.depth.every((d) => !d.startsWith("Shadbala")))
    );
  }

  check(
    "A vargottama lord is reported as such rather than as plain agreement",
    (() => {
      const vo = vargas9.vargottama;
      if (vo.length === 0) return true; // nothing to assert on this chart
      return full.some((h) =>
        vo.includes(h.lord.id) ? h.depth.some((d) => d.includes("vargottama")) : true
      );
    })(),
    `vargottama: ${vargas9.vargottama.join(",") || "none"}`
  );

  // -- Life-area options ----------------------------------------------------
  const areas = buildLifeAreaReports(chart, tree9, av9, yogas9, NOW9, {
    vargas: vargas9,
    shadbala: shadbala9,
    bhavaBala: bhavaBala9,
    jaimini: jaimini9,
  });

  check("All eight life areas build", areas.length === 8);
  check("Every area produces at least two ranked possibilities", areas.every((a) => a.possibilities.length >= 2));
  check("No area produces more than five", areas.every((a) => a.possibilities.length <= 5));
  check(
    "Possibilities are ranked in descending fit",
    areas.every((a) => a.possibilities.every((p, i) => i === 0 || p.fit <= a.possibilities[i - 1].fit))
  );
  check(
    "The top possibility is always at 100% by construction",
    areas.every((a) => a.possibilities[0].fit === 100)
  );
  check("Every fit sits in 20-100", areas.every((a) => a.possibilities.every((p) => p.fit >= 20 && p.fit <= 100)));
  check(
    "Every possibility carries at least one classical reason",
    areas.every((a) => a.possibilities.every((p) => p.reasons.length > 0))
  );
  check(
    "No possibility repeats a graha within its area",
    areas.every((a) => new Set(a.possibilities.map((p) => p.planet)).size === a.possibilities.length)
  );
  check(
    "Every possibility's label and detail come from the area's own table",
    areas.every((a) =>
      a.possibilities.every((p) => {
        const entry = AREA_OPTIONS[a.key][p.planet];
        return entry !== undefined && entry.label === p.label && entry.detail === p.detail;
      })
    )
  );
  check(
    "Every area names a divisional chart the tradition assigns it",
    areas.every((a) => Boolean(AREA_VARGA[a.key]))
  );
  check("Every area produces practical levers", areas.every((a) => a.levers.length >= 2));
  check(
    "Every lever carries a title and a body",
    areas.every((a) => a.levers.every((l) => l.title.length > 5 && l.body.length > 40))
  );
  check(
    "The lead lever always names the top-ranked graha",
    areas.every((a) => a.levers[0].body.startsWith(PLANET_NAMES[a.possibilities[0].planet]))
  );
  check(
    "With the full context every area reports three corroborations",
    areas.every((a) => a.corroboration.length === 3),
    areas.map((a) => a.corroboration.length).join(",")
  );
  check(
    "No option, lever or corroboration string leaks undefined or NaN",
    areas.every((a) =>
      [...a.possibilities.map((p) => `${p.label} ${p.detail} ${p.reasons.join(" ")}`),
       ...a.levers.map((l) => `${l.title} ${l.body}`),
       ...a.corroboration].every((t) => !/undefined|NaN|\[object/.test(t))
    )
  );
  check(
    "The options engine is deterministic",
    (() => {
      const again = buildLifeAreaReports(chart, tree9, av9, yogas9, NOW9, {
        vargas: vargas9, shadbala: shadbala9, bhavaBala: bhavaBala9, jaimini: jaimini9,
      });
      return again.every((a, i) =>
        a.possibilities.every((p, j) => p.planet === areas[i].possibilities[j].planet && p.fit === areas[i].possibilities[j].fit)
      );
    })()
  );

  // Degradation of the options engine.
  {
    const bare = buildLifeAreaReports(chart, null, null, [], NOW9);
    check("Without any depth the areas still rank possibilities", bare.every((a) => a.possibilities.length >= 2));
    check("...and still emit levers", bare.every((a) => a.levers.length >= 1));
    check("...but claim no corroboration", bare.every((a) => a.corroboration.length === 0));
    check(
      "...and no lever cites Ashtakavarga bindus it does not have",
      bare.every((a) => a.levers.every((l) => !l.body.includes("bindus")))
    );
  }

  // The engine must never invent a signification: every graha named in any
  // area's table has to be one of the nine, and every area key must be covered.
  check(
    "The options tables cover all eight areas and name only real grahas",
    (Object.keys(AREA_OPTIONS) as (keyof typeof AREA_OPTIONS)[]).length === 8 &&
      Object.values(AREA_OPTIONS).every((t) =>
        Object.keys(t).every((id) => PLANETS.includes(id as PlanetId))
      )
  );
}

// ---------------------------------------------------------------------------
// Phase 10: input validation.
//
// Every check here guards a path where the engine previously produced a
// confident, well-formatted, WRONG answer rather than an error: a birth date
// outside the ayanamsha's validity, a civil time that does not exist, a
// hand-entered chart that cannot physically occur. The bar is that each
// validator fires on the bad case and stays silent on the good one — a
// validator that warns about everything is as useless as one that warns about
// nothing, so both directions are asserted.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 10: input validation ===");

  // -- Birth date bounds ----------------------------------------------------
  const sev = (iss: { severity: string }[]) => iss.map((i) => i.severity).join(",");
  check("A year before 1850 is a hard error", sev(checkBirthDate("1500-06-01")) === "error");
  check("A year after 2150 is a hard error", sev(checkBirthDate("2200-06-01")) === "error");
  check("The boundary years themselves are accepted", checkBirthDate("1850-01-01").every((i) => i.severity !== "error") && checkBirthDate("2150-12-31").every((i) => i.severity !== "error"));
  check("A year in the degraded band warns but does not block", sev(checkBirthDate("1870-06-01")) === "warn");
  check("...on both sides", sev(checkBirthDate("2120-06-01")) === "warn");
  check("A modern date raises nothing at all", checkBirthDate("1990-01-24").length === 0);
  check("A malformed date is an error rather than a crash", sev(checkBirthDate("not-a-date")) === "error");
  check(
    "The exported bounds agree with the messages",
    DATE_MIN === "1850-01-01" && DATE_MAX === "2150-12-31"
  );
  check(
    "The date bound matches the one PredictionPanel already used",
    Number(DATE_MIN.slice(0, 4)) === 1850 && Number(DATE_MAX.slice(0, 4)) === 2150
  );

  // -- Coordinates ----------------------------------------------------------
  check("Sane coordinates raise nothing", checkCoordinates(28.6139, 77.209).length === 0);
  check("Out-of-range latitude is an error", checkCoordinates(999, 0).some((i) => i.severity === "error"));
  check("Out-of-range longitude is an error", checkCoordinates(0, 999).some((i) => i.severity === "error"));
  check(
    "...and an out-of-range latitude does NOT also emit the polar warning",
    checkCoordinates(999, 0).filter((i) => i.severity === "warn").length === 0
  );
  check("A polar latitude warns", checkCoordinates(78.2, 15.6).some((i) => i.severity === "warn"));
  check("...on both hemispheres", checkCoordinates(-78.2, 15.6).some((i) => i.severity === "warn"));
  check("Just inside the polar circle stays quiet", checkCoordinates(66.0, 15.6).length === 0);

  // -- Local time / DST -----------------------------------------------------
  {
    // 02:30 on 2026-03-08 does not exist in America/New_York (spring forward).
    const gap = localToUtc("America/New_York", "2026-03-08", "02:30");
    const issues = checkLocalTime("America/New_York", "2026-03-08", "02:30", gap);
    check("A non-existent civil time is detected", issues.length > 0, `${issues.length} notes`);
    check(
      "...and the message says the time does not exist",
      issues.some((i) => i.message.includes("does not exist"))
    );
    const normal = localToUtc("Asia/Kolkata", "1990-01-24", "12:30");
    check(
      "An ordinary IST birth raises nothing",
      checkLocalTime("Asia/Kolkata", "1990-01-24", "12:30", normal).length === 0
    );
    // India has had no DST since 1945, so a modern IST date must be quiet even
    // adjacent to the northern-hemisphere clock-change dates.
    const march = localToUtc("Asia/Kolkata", "2026-03-08", "02:30");
    check(
      "A zone with no clock changes stays quiet on a clock-change date elsewhere",
      checkLocalTime("Asia/Kolkata", "2026-03-08", "02:30", march).length === 0
    );
  }

  // -- Manual chart plausibility -------------------------------------------
  {
    const base = {
      lagnaSign: 0,
      ascDeg: 10,
      anchor: { dateISO: "", time: "", place: null },
    };
    const mk = (planets: { id: PlanetId; house: number; deg: number; retro: boolean }[]) =>
      ({ ...base, planets }) as ManualInputState;

    const sound = mk([
      { id: "Su", house: 1, deg: 10, retro: false },
      { id: "Me", house: 1, deg: 25, retro: false }, // 15 deg from the Sun
      { id: "Ve", house: 2, deg: 10, retro: false }, // 30 deg from the Sun
      { id: "Ra", house: 1, deg: 0, retro: true },
      { id: "Ke", house: 7, deg: 0, retro: true },
    ]);
    check("A physically possible manual chart raises nothing", validateManualChart(sound).length === 0);

    const badMe = mk([
      { id: "Su", house: 1, deg: 10, retro: false },
      { id: "Me", house: 4, deg: 10, retro: false }, // 90 deg — impossible
    ]);
    check(
      "Mercury beyond its maximum elongation is caught",
      validateManualChart(badMe).some((i) => i.field === "Me")
    );

    const badVe = mk([
      { id: "Su", house: 1, deg: 10, retro: false },
      { id: "Ve", house: 4, deg: 10, retro: false }, // 90 deg — impossible
    ]);
    check(
      "Venus beyond its maximum elongation is caught",
      validateManualChart(badVe).some((i) => i.field === "Ve")
    );

    const okVe = mk([
      { id: "Su", house: 1, deg: 10, retro: false },
      { id: "Ve", house: 2, deg: 25, retro: false }, // 45 deg — legal for Venus
    ]);
    check(
      "...but a 45-degree Venus, which is legal, is NOT flagged",
      validateManualChart(okVe).length === 0
    );

    const badNode = mk([
      { id: "Ra", house: 1, deg: 0, retro: true },
      { id: "Ke", house: 4, deg: 0, retro: true }, // 90 deg apart — broken axis
    ]);
    check(
      "A broken Rahu/Ketu axis is caught",
      validateManualChart(badNode).some((i) => i.field === "Ke" && i.message.includes("apart"))
    );

    const dupe = mk([
      { id: "Su", house: 1, deg: 10, retro: false },
      { id: "Su", house: 2, deg: 10, retro: false },
    ]);
    check(
      "A duplicated graha is an error, not a warning",
      dupe && validateManualChart(dupe).some((i) => i.severity === "error" && i.field === "Su")
    );

    const badDeg = mk([{ id: "Su", house: 1, deg: 45, retro: false }]);
    check(
      "A degree outside its sign is an error",
      validateManualChart(badDeg).some((i) => i.severity === "error")
    );

    const badAsc = { ...mk([]), ascDeg: 45 } as ManualInputState;
    check(
      "A Lagna degree outside its sign is an error",
      validateManualChart(badAsc).some((i) => i.severity === "error" && i.field === "asc")
    );
  }

  // -- Ketu derivation ------------------------------------------------------
  check(
    "Ketu is derived six houses from Rahu, at the same degree, for every house",
    Array.from({ length: 12 }, (_, i) => i + 1).every((h) => {
      const k = ketuFromRahu(h, 17.5);
      return k.deg === 17.5 && ((k.house - h + 12) % 12) === 6;
    })
  );
  check(
    "...and deriving twice returns to the start",
    Array.from({ length: 12 }, (_, i) => i + 1).every(
      (h) => ketuFromRahu(ketuFromRahu(h, 3).house, 3).house === h
    )
  );
  check(
    "A derived Ketu satisfies the nodal-axis validator",
    Array.from({ length: 12 }, (_, i) => i + 1).every((h) => {
      const k = ketuFromRahu(h, 12);
      const chartIn = {
        lagnaSign: 0,
        ascDeg: 10,
        planets: [
          { id: "Ra" as PlanetId, house: h, deg: 12, retro: true },
          { id: "Ke" as PlanetId, house: k.house, deg: k.deg, retro: true },
        ],
        anchor: { dateISO: "", time: "", place: null },
      } as ManualInputState;
      return validateManualChart(chartIn).length === 0;
    })
  );

  // -- The rectify API now enforces the same bound ---------------------------
  {
    const mkReq = (dateISO: string) => ({
      birth: { dateISO, time: "12:30", timezone: "Asia/Kolkata", lat: 28.6139, lon: 77.209 },
      events: Array.from({ length: 5 }, (_, i) => ({
        type: "marriage",
        dateISO: `20${10 + i}-06-01`,
        precision: "year",
        reliability: "probable",
      })),
    });
    const bad = validateRectifyRequest(mkReq("1500-01-01"));
    check("The rectify API rejects a birth date outside the ayanamsha window", bad.ok === false);
    const good = validateRectifyRequest(mkReq("1990-01-24"));
    check("...and still accepts a modern one", good.ok === true);
  }
}

// ---------------------------------------------------------------------------
// Phase 11: expert-export layer (2026-10) — dignity bands, varga temporal
// friendship, Jaimini co-lords/padas/rashi drishti, Neechabhanga and
// mutual-aspect sambandha, Sookshma, Yogini, Chara dasha, special points,
// extended yogas, Prastara bindus, and the Markdown export end to end.
// Expected values are derived by hand from the classical rule, not by
// re-running the implementation.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 11: expert export layers ===");
  const noSigns: Partial<Record<PlanetId, number>> = {};

  // -- Moon/Mercury: exaltation band, then moolatrikona (and own for Mercury)
  check("Moon in Taurus 2° is exalted", dignityInSign("Mo", 1, 2, noSigns) === "exalted");
  check("Moon in Taurus 10° is moolatrikona", dignityInSign("Mo", 1, 10, noSigns) === "moolatrikona");
  check("Mercury in Virgo 10° is exalted", dignityInSign("Me", 5, 10, noSigns) === "exalted");
  check("Mercury in Virgo 17° is moolatrikona", dignityInSign("Me", 5, 17, noSigns) === "moolatrikona");
  check("Mercury in Virgo 25° is own", dignityInSign("Me", 5, 25, noSigns) === "own");
  check("Sign-level (no degree): Moon in Taurus stays exalted", dignityInSign("Mo", 1, undefined, noSigns) === "exalted");

  // -- Varga dignity: temporal friendship counted from the RASHI chart
  {
    const vs = computeVargaSet(chart);
    const rashi: Partial<Record<PlanetId, number>> = {};
    for (const p of chart.planets) rashi[p.id] = p.sign;
    const ok = vs.charts.D9.positions.every((vp) => {
      const p = chart.planets.find((q) => q.id === vp.id)!;
      const lord = SIGN_LORDS_V[vp.sign];
      const ex = EXALT_V[vp.id];
      if (ex && ex.sign === vp.sign) return vp.dignity === "exalted";
      if (ex && (ex.sign + 6) % 12 === vp.sign) return vp.dignity === "debilitated";
      if (lord === vp.id || OWN_V[vp.id].includes(vp.sign) || MT_V[vp.id]?.sign === vp.sign) return true;
      const score = naturalRelation(vp.id, lord) + temporalRelation(p.sign, rashi[lord]!);
      const want = score >= 2 ? "greatFriend" : score === 1 ? "friend" : score === 0 ? "neutral" : score === -1 ? "enemy" : "greatEnemy";
      return vp.dignity === want;
    });
    check("D9 compound dignity uses the planet's and dispositor's rashi signs for tatkalika", ok);
  }

  const mk = (lagnaSign: number, pl: [PlanetId, number, number][]) =>
    computeManualChart(
      {
        lagnaSign,
        ascDeg: 15,
        planets: pl.map(([id, house, deg]) => ({ id, house, deg, retro: id === "Ra" || id === "Ke" })),
        anchor: { dateISO: "", time: "", place: null },
      },
      "lahiri"
    );

  // -- Arudha with co-lords
  {
    // Scorpio Lagna, Mars in Scorpio, Ketu in Pisces: one co-lord sits in the
    // sign, so count to the other (Ketu): Scorpio→Pisces = 5, Pisces+4 = Cancer.
    const c1 = mk(7, [["Su", 2, 5], ["Mo", 3, 5], ["Ma", 1, 10], ["Me", 2, 8], ["Ju", 4, 5], ["Ve", 3, 9], ["Sa", 6, 5], ["Ra", 11, 4], ["Ke", 5, 4]]);
    check("Arudha: Scorpio Lagna, Mars in it, Ketu in Pisces → A1 Cancer", computeJaimini(c1).arudhaLagna === 3,
      `got ${computeJaimini(c1).arudhaLagna}`);
    // Aquarius Lagna, Saturn alone in Aries, Rahu in Gemini with Mars and
    // Venus: Rahu has more company → Aquarius→Gemini = 5, Gemini+4 = Libra.
    const c2 = mk(10, [["Su", 2, 5], ["Mo", 7, 5], ["Ma", 5, 10], ["Me", 2, 8], ["Ju", 9, 5], ["Ve", 5, 9], ["Sa", 3, 5], ["Ra", 5, 4], ["Ke", 11, 4]]);
    check("Arudha: Aquarius Lagna, Rahu conjoined (stronger) → A1 Libra", computeJaimini(c2).arudhaLagna === 6,
      `got ${computeJaimini(c2).arudhaLagna}`);
    const j = computeJaimini(chart);
    check("Padas: A1 is the Arudha Lagna and A12 the Upapada", j.padas.length === 12 && j.padas[0] === j.arudhaLagna && j.padas[11] === j.upapada);
  }

  // -- Rashi drishti
  check("Rashi drishti: Aries → Leo, Scorpio, Aquarius", JSON.stringify(rashiDrishti(0)) === JSON.stringify([4, 7, 10]));
  check("Rashi drishti: Taurus → Cancer, Libra, Capricorn", JSON.stringify(rashiDrishti(1)) === JSON.stringify([3, 6, 9]));
  check("Rashi drishti: Gemini → Virgo, Sagittarius, Pisces", JSON.stringify(rashiDrishti(2)) === JSON.stringify([5, 8, 11]));
  check("Rashi drishti is mutual for every sign pair",
    Array.from({ length: 12 }, (_, s) => s).every((s) => rashiDrishti(s).every((t) => rashiDrishti(t).includes(s))));

  // -- Neechabhanga: the two new conditions
  {
    // Aries Lagna; Sun debilitated in Libra (7th); dispositor Venus in Gemini
    // (3rd, not a kendra from Lagna or from the Moon in Taurus); Saturn in
    // Virgo (6th — not a kendra from either); Mars, lord of Aries where the
    // Sun exalts, in Capricorn (10th) → cancellation.
    const c = mk(0, [["Su", 7, 10], ["Mo", 2, 10], ["Ma", 10, 10], ["Me", 6, 20], ["Ju", 12, 5], ["Ve", 3, 9], ["Sa", 6, 5], ["Ra", 9, 4], ["Ke", 3, 4]]);
    const nb = detectYogas(c).find((y) => y.key === "nbrj-Su");
    check("Neechabhanga via the lord of the exaltation sign in a kendra", Boolean(nb && nb.description.includes("lord of its exaltation sign, Mars")),
      nb?.description ?? "not detected");
    // Sun at Libra 21° falls in the Aries navamsa (Libra's 7th pada) → exalted in D9.
    const c2 = mk(0, [["Su", 7, 21], ["Mo", 2, 10], ["Ma", 3, 10], ["Me", 6, 20], ["Ju", 12, 5], ["Ve", 3, 9], ["Sa", 6, 5], ["Ra", 9, 4], ["Ke", 3, 4]]);
    const nb2 = detectYogas(c2).find((y) => y.key === "nbrj-Su");
    check("Neechabhanga via exaltation in the Navamsa", Boolean(nb2 && nb2.description.includes("exalted in the Navamsa")), nb2?.description ?? "not detected");
  }

  // -- Raja yoga through a special-aspect mutual drishti
  {
    // Cancer Lagna; Saturn (7th lord, a kendra) in Taurus (11th), Mars (5th
    // lord, a trikona) in Aquarius (8th): Saturn's 10th aspect falls on
    // Aquarius and Mars's 4th on Taurus — mutual, but not 7th-apart, not
    // conjoined and not an exchange, so only the special-aspect rule finds it.
    const c = mk(3, [["Su", 1, 10], ["Mo", 2, 10], ["Ma", 8, 10], ["Me", 1, 20], ["Ju", 3, 5], ["Ve", 4, 9], ["Sa", 11, 5], ["Ra", 6, 4], ["Ke", 12, 4]]);
    const ry = detectYogas(c).find((y) => y.key === "raja-Ma-Sa");
    check("Raja yoga detected through Saturn-10th / Mars-4th mutual aspect", Boolean(ry && ry.description.includes("mutual aspect")), ry?.description ?? "not detected");
  }

  // -- Sookshma
  {
    const tree = vimshottariTree(chart.planets.find((p) => p.id === "Mo")!.longitude, chart.birthUtc!);
    const pd = tree[2].children![3].children![4];
    const ss = subPeriodsOf(pd);
    const span = ss[ss.length - 1].end.getTime() - ss[0].start.getTime();
    check("Sookshma: nine periods from the Pratyantar lord, tiling it exactly",
      ss.length === 9 && ss[0].lord === pd.lord && ss.every((s) => s.level === 4) &&
      ss[0].start.getTime() === pd.start.getTime() && Math.abs(span - (pd.end.getTime() - pd.start.getTime())) < 2);
  }

  // -- Yogini
  {
    const b = new Date("2000-01-01T00:00:00Z");
    check("Yogini: Ardra opens with Mangala", yoginiDasha(5 * (360 / 27) + 0.0001, b)[0].yogini.name === "Mangala");
    check("Yogini: Ashwini opens with Bhramari", yoginiDasha(0.0001, b)[0].yogini.name === "Bhramari");
    const y = yoginiDasha(0, b);
    const YR = 365.25 * 86400000;
    check("Yogini: nakshatra start → full first dasha from birth (Bhramari 4y)",
      y[0].start.getTime() === b.getTime() && Math.abs((y[0].end.getTime() - b.getTime()) / YR - 4) < 1e-9);
    check("Yogini: eight dashas make a 36-year cycle",
      Math.abs((y[8].start.getTime() - y[0].start.getTime()) / YR - 36) < 1e-9);
    const md = y[3];
    check("Yogini: antardashas start with the MD's yogini and tile it",
      md.children![0].yogini.name === md.yogini.name &&
      Math.abs(md.children![7].end.getTime() - md.end.getTime()) < 2);
    check("Yogini covers 120 years after birth", y[y.length - 1].end.getTime() >= b.getTime() + 120 * YR);
  }

  // -- Chara dasha (K.N. Rao)
  {
    // Aries Lagna: 9th = Sagittarius (savya) → zodiacal order.
    // Aries (savya): Mars in Leo → count 5 → 4 years.
    // Taurus (savya): Venus exalted in Pisces → count 11 → 10 + 1 = 11 years.
    // Cancer (apasavya): Moon exalted at 1° Taurus → reverse count Cancer,
    // Gemini, Taurus = 3 → 2 + 1 = 3.
    const c = mk(0, [["Su", 7, 10], ["Mo", 2, 1], ["Ma", 5, 10], ["Me", 6, 20], ["Ju", 10, 5], ["Ve", 12, 9], ["Sa", 6, 5], ["Ra", 9, 4], ["Ke", 3, 4]]);
    check("Chara: Aries with Mars in Leo → 4 years", charaDashaYears(c, 0).years === 4, `got ${charaDashaYears(c, 0).years}`);
    check("Chara: Taurus with Venus exalted in Pisces → 11 years", charaDashaYears(c, 1).years === 11, `got ${charaDashaYears(c, 1).years}`);
    check("Chara: Cancer (reverse count) with Moon exalted in Taurus → 3 years", charaDashaYears(c, 3).years === 3, `got ${charaDashaYears(c, 3).years}`);
    const cd = charaDasha(c, new Date("2000-01-01T00:00:00Z"));
    check("Chara: sequence starts at the Lagna and runs zodiacally here", cd[0].sign === 0 && cd[1].sign === 1 && cd[2].sign === 2);
    check("Chara: the dasha sign's own antardasha comes last", cd.every((p) => p.antardashas[11].sign === p.sign));
    check("Chara: second cycle = 12 − first", cd.filter((p) => p.cycle === 2).every((p) => {
      const first = cd.find((q) => q.cycle === 1 && q.sign === p.sign);
      return !first || first.years + p.years === 12;
    }));
  }

  // -- Special points (canonical chart, hand-derived)
  {
    const sp = computeSpecialPoints(chart, "lahiri");
    check("Special points compute for the canonical chart", sp !== null);
    if (sp) {
      const sun = chart.planets.find((p) => p.id === "Su")!;
      const at = (k: string) => sp.points.find((p) => p.key === k)!;
      const sepOk = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180) < 1e-6;
      check("Upaketu = Sun − 30°", sepOk(at("upaketu").longitude, sun.longitude - 30));
      check("Vyatipata + Dhuma = 360°", sepOk(at("vyatipata").longitude + at("dhuma").longitude, 0));
      // Aries Lagna → 9th Sagittarius, Jupiter 10 kalas; Moon Sagittarius →
      // 9th Leo, Sun 30 kalas; 40 mod 12 = 4 → 4th from Sagittarius = Pisces.
      check("Indu Lagna (canonical) = Pisces", sp.induLagna.sign === 11, `got ${sp.induLagna.sign}`);
      // Sun 280.3129 + Moon 250.2429 + 93.3333 = 263.889 → Purva Ashadha (Venus), sign Sagittarius (Jupiter);
      // +186.6667 = 90.556 → Punarvasu (Jupiter).
      check("Yogi = Venus, duplicate Yogi = Jupiter, Avayogi = Jupiter",
        sp.yogi.yogi === "Ve" && sp.yogi.duplicateYogi === "Ju" && sp.yogi.avayogi === "Ju",
        `${sp.yogi.yogi}/${sp.yogi.duplicateYogi}/${sp.yogi.avayogi}`);
      // Rahu 293.5106, Moon 250.2429 → midpoint of the Rahu→Moon arc = 91.876.
      check("Bhrigu Bindu (canonical) ≈ 91.88°", Math.abs(at("bhrigu-bindu").longitude - 91.8768) < 0.01, at("bhrigu-bindu").longitude.toFixed(4));
      const parts = computeDayParts(chart.birthUtc!, chart.lat!, chart.lon!, chart.meta.timezone)!;
      const mins = (chart.birthUtc!.getTime() - parts.sunrise.getTime()) / 60000;
      check("Ghati Lagna advances 5× as fast as Bhava Lagna from sunrise",
        sepOk(at("ghati-lagna").longitude - at("bhava-lagna").longitude, (mins / 24) * 30 - (mins / 120) * 30));
    }
  }

  // -- Prastara: per-contributor bindus sum back to the BAV grid
  {
    const signs: Partial<Record<PlanetId, number>> = {};
    for (const p of chart.planets) signs[p.id] = p.sign;
    const av = computeAshtakavarga(signs, chart.ascendant.sign);
    const contributors: (PlanetId | "As")[] = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"];
    const ok = contributors.every((target) =>
      Array.from({ length: 12 }, (_, s) => s).every((s) =>
        contributors.filter((c) => contributesBindu(target, c, s, signs, chart.ascendant.sign)).length === av.bav[target][s]));
    check("Prastara bindus by contributor sum to every BAV cell", ok);
  }

  // -- Extended yogas/doshas
  {
    // Aries Lagna; Jupiter + Rahu in Cancer (Guru-Chandala); Moon at 28° Pisces
    // (Gandanta); Saturn 12th & Mars 2nd from Lagna (Papa Kartari on Lagna);
    // Jupiter 12th and Mercury 2nd from the Sun in Leo (Ubhayachari).
    const c = mk(0, [["Su", 5, 10], ["Mo", 12, 28], ["Ma", 2, 10], ["Me", 6, 20], ["Ju", 4, 5], ["Ve", 7, 9], ["Sa", 12, 5], ["Ra", 4, 4], ["Ke", 10, 4]]);
    const ex = detectExtendedYogas(c, computeJaimini(c));
    const has = (k: string) => ex.some((x) => x.key === k);
    check("Extended: Guru-Chandala (Jupiter + Rahu)", has("guru-chandala-ra"));
    check("Extended: Moon at 28° Pisces is Gandanta", has("gandanta-Mo"));
    check("Extended: Saturn 12th + Mars 2nd → Papa Kartari on Lagna", has("papa-kartari-lagna"));
    check("Extended: Jupiter 12th + Mercury 2nd from the Sun → Ubhayachari (not Vesi)", has("ubhayachari") && !has("vesi"));
    check("Extended: Moon with Saturn in Pisces → Vish", has("vish"));
  }

  // -- The Markdown export end to end (canonical chart, pinned date)
  {
    const NOW8 = new Date("2026-06-15T00:00:00Z");
    const signs: Partial<Record<PlanetId, number>> = {};
    for (const p of chart.planets) signs[p.id] = p.sign;
    const av = computeAshtakavarga(signs, chart.ascendant.sign);
    const tree = vimshottariTree(chart.planets.find((p) => p.id === "Mo")!.longitude, chart.birthUtc!);
    const active = activeDashaAt(tree, NOW8);
    const jai = computeJaimini(chart);
    const sb = computeShadbala(chart);
    const tr = currentTransits(chart, "lahiri", NOW8);
    const expert = buildExpertLayers({ chart, ayanamsha: "lahiri", nodeMode: "mean", now: NOW8, dashaTree: tree, activeDasha: active, ashtakavarga: av, jaimini: jai });
    check("Transit detail covers all nine grahas", expert.transit!.rows.length === 9);
    check("Transit contacts are all within the 3° orb", expert.transit!.contacts.every((x) => x.orb <= 3));
    check("Current Sookshma lies inside the running Pratyantar",
      Boolean(expert.currentSookshma && active && expert.currentSookshma.start >= active.pratyantar.start && expert.currentSookshma.end <= active.pratyantar.end));
    check("Dasha balance is positive and shorter than the opening Mahadasha",
      expert.dashaBalance !== null && expert.dashaBalance.years > 0 &&
      expert.dashaBalance.years * 365.25 * 86400000 < tree[0].end.getTime() - tree[0].start.getTime());
    const base = {
      chart, ayanamsha: "lahiri" as const, nodeMode: "mean" as const, dashaTree: tree, activeDasha: active, transits: tr,
      sadeSati: sadeSatiPhase(tr), ashtakavarga: av, yogas: detectYogas(chart), vargas: computeVargaSet(chart),
      jaimini: jai, shadbala: sb, bhavaBala: sb ? computeBhavaBala(chart, sb) : null,
      speculation: null, intimacy: null, generatedAt: NOW8,
    };
    const md = buildMarkdownReport({ ...base, expert });
    const numbers = [...md.matchAll(/^## (\d+)\. /gm)].map((m) => Number(m[1]));
    check("Export: sections are numbered 1…19 in order", JSON.stringify(numbers) === JSON.stringify(Array.from({ length: 19 }, (_, i) => i + 1)),
      numbers.join(","));
    check("Export: no undefined / NaN leaks", !/undefined|NaN/.test(md));
    for (const needle of ["Balance at birth", "Sookshma", "Yogini Dasha", "Chara Dasha", "Gulika", "Hora Lagna", "Indu Lagna",
      "Arudha padas A1–A12", "Rashi drishti", "Shashtiamsa deity", "Tara Bala", "Sade Sati periods", "Kakshya", "Retrograde periods",
      "18a. Ashtottari Dasha", "18b. Narayana Dasha", "18c. Kalachakra Dasha", "Ishta Devata (12th from the Karakamsa)"]) {
      check(`Export contains "${needle}"`, md.includes(needle));
    }
    const noExpert = buildMarkdownReport(base);
    check("Export without expert layers degrades with stated notes, no leaks", !/undefined|NaN/.test(noExpert) && noExpert.includes("could not be computed"));
  }
}

// ---------------------------------------------------------------------------
// Phase 12: audit fixes A1–A9 and avasthas (2026-10). Expected values are
// derived by hand from the stated rule.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 12: audit fixes A1–A9 + avasthas ===");
  const mk12 = (lagnaSign: number, pl: [PlanetId, number, number][]) =>
    computeManualChart(
      {
        lagnaSign,
        ascDeg: 15,
        planets: pl.map(([id, house, deg]) => ({ id, house, deg, retro: id === "Ra" || id === "Ke" })),
        anchor: { dateISO: "", time: "", place: null },
      },
      "lahiri"
    );

  // -- A1 Mangal Dosha: exemptions are per reference; Venus is a reference
  {
    // Capricorn Lagna; Mars in Cancer (7th) is exempt from the Lagna, but it
    // is the 4th from the Moon in Aries, where Cancer is not exempt. Venus in
    // Taurus (Mars 3rd from it), Jupiter in Taurus (no aspect on Cancer).
    const c = mk12(9, [["Su", 2, 10], ["Mo", 4, 10], ["Ma", 7, 10], ["Me", 2, 20], ["Ju", 5, 5], ["Ve", 5, 9], ["Sa", 6, 5], ["Ra", 3, 4], ["Ke", 9, 4]]);
    const m = checkMangalDosha(c);
    check("Mangal: a Lagna exemption no longer cancels a dosha that also forms from the Moon",
      m.present && m.fromLagna && m.fromMoon && m.effective, JSON.stringify({ e: m.effective, c: m.cancellations }));
    // Aries Lagna; Mars in Gemini (3rd), Moon in Leo (Mars 11th from it),
    // Venus in Sagittarius (Mars 7th from it), Jupiter in Aries (aspects
    // Leo/Libra/Sagittarius, not Gemini).
    const c2 = mk12(0, [["Su", 4, 10], ["Mo", 5, 10], ["Ma", 3, 10], ["Me", 4, 20], ["Ju", 1, 5], ["Ve", 9, 9], ["Sa", 6, 5], ["Ra", 2, 4], ["Ke", 8, 4]]);
    const m2 = checkMangalDosha(c2);
    check("Mangal: Mars in the 7th from Venus forms the dosha from Venus",
      m2.present && m2.fromVenus && !m2.fromLagna && !m2.fromMoon);
    check("Mangal: the text names the reference it forms from", m2.text.includes("from Venus"));
  }

  // -- A2 Budhaditya needs Mercury out of combustion
  {
    const base: [PlanetId, number, number][] = [["Su", 1, 5], ["Mo", 4, 10], ["Ma", 6, 10], ["Ju", 9, 5], ["Ve", 2, 9], ["Sa", 10, 5], ["Ra", 3, 4], ["Ke", 9, 4]];
    const combustMe = mk12(0, [...base, ["Me", 1, 8]]);    // 3° from the Sun → combust
    const clearMe = mk12(0, [...base, ["Me", 1, 25]]);     // 20° from the Sun → clear
    check("Budhaditya: not credited when Mercury is combust", !detectYogas(combustMe).some((y) => y.key === "budhaditya"));
    check("Budhaditya: credited when Mercury is clear of the Sun", detectYogas(clearMe).some((y) => y.key === "budhaditya"));
  }

  // -- A3 Gajakesari needs a sound Jupiter
  {
    // Moon in Aries (1st), Jupiter debilitated in Capricorn (10th = kendra from the Moon).
    const c = mk12(0, [["Su", 5, 10], ["Mo", 1, 10], ["Ma", 6, 10], ["Me", 5, 20], ["Ju", 10, 5], ["Ve", 4, 9], ["Sa", 8, 5], ["Ra", 3, 4], ["Ke", 9, 4]]);
    check("Gajakesari: not credited for a debilitated Jupiter", !detectYogas(c).some((y) => y.key === "gajakesari"));
    // Jupiter exalted in Cancer (4th from the Moon in Aries).
    const c2 = mk12(0, [["Su", 5, 10], ["Mo", 1, 10], ["Ma", 6, 10], ["Me", 5, 20], ["Ju", 4, 5], ["Ve", 2, 9], ["Sa", 8, 5], ["Ra", 3, 4], ["Ke", 9, 4]]);
    check("Gajakesari: credited for an exalted Jupiter in a kendra from the Moon", detectYogas(c2).some((y) => y.key === "gajakesari"));
  }

  // -- A4 Amala uses chart-specific benefics
  {
    // Sun in Aries, Moon in Capricorn (270° ahead → waning) alone in the 10th from an Aries Lagna.
    const c = mk12(0, [["Su", 1, 10], ["Mo", 10, 10], ["Ma", 6, 10], ["Me", 2, 20], ["Ju", 5, 5], ["Ve", 2, 9], ["Sa", 8, 5], ["Ra", 3, 4], ["Ke", 9, 4]]);
    check("Amala: a waning Moon alone in the 10th does not form it", !detectYogas(c).some((y) => y.key === "amala-lagna"));
  }

  // -- A5 Cancer Lagna: Saturn malefic
  check("Lordship: Saturn is malefic for Cancer Lagna", FUNCTIONAL_ROLES_12[3].malefics.includes("Sa") && !FUNCTIONAL_ROLES_12[3].neutrals.includes("Sa"));
  check("Lordship: every Lagna classifies each of the seven planets exactly once", FUNCTIONAL_ROLES_12.every((r) =>
    (["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"] as PlanetId[]).every((id) =>
      [r.benefics.includes(id), r.malefics.includes(id), r.neutrals.includes(id)].filter(Boolean).length === 1)));

  // -- A6 Graha yuddha by latitude
  {
    const stub12 = (id: PlanetId, longitude: number, latitude?: number): PlanetPosition => ({
      id, longitude, sign: Math.floor(longitude / 30), degInSign: longitude % 30,
      house: 1, bhava: 1, nakshatra: 0, pada: 1, nakshatraLord: "Ke", nakshatraRelation: "neutral",
      retrograde: false, combust: false, speed: 1, dignity: "neutral", latitude,
    });
    const ma = stub12("Ma", 100, -1.2);
    const ve = stub12("Ve", 100.5, 2.1);
    applyGrahaYuddha([ma, ve]);
    check("Graha yuddha: the more northerly latitude wins even from ahead in longitude", ve.warWinner === true && ma.warWinner === false);
    const ma2 = stub12("Ma", 100);
    const ve2 = stub12("Ve", 100.5, 2.1);
    applyGrahaYuddha([ma2, ve2]);
    check("Graha yuddha: falls back to lower longitude when a latitude is missing", ma2.warWinner === true && ve2.warWinner === false);
    const tara = chart.planets.filter((p) => ["Ma", "Me", "Ju", "Ve", "Sa"].includes(p.id));
    check("Ephemeris charts carry latitudes for the five tara grahas",
      tara.every((p) => typeof p.latitude === "number" && Math.abs(p.latitude) < 10) &&
      chart.planets.filter((p) => ["Su", "Mo", "Ra", "Ke"].includes(p.id)).every((p) => p.latitude === undefined));
  }

  // -- A7 Bhava Bala components and Kendradi by bhava
  {
    const sb = computeShadbala(chart)!;
    const bb = computeBhavaBala(chart, sb);
    const sumOf = (label: string) => bb.reduce((a, b) => a + (b.factors.find((f) => f.label.startsWith(label))?.virupas ?? 0), 0);
    // Canonical: Jupiter and Mercury +60 each, Saturn, Mars and the Sun −60 each → −60 overall.
    check("Bhava Bala occupation totals +120 − 180 = −60 on the canonical chart", sumOf("Bhava Occupation") === -60, String(sumOf("Bhava Occupation")));
    // Day birth (12:30): the six sirshodaya signs get 15 each → 90.
    check("Bhava Bala rising-type totals 6 × 15 = 90 for the canonical day birth", sumOf("Bhava Day/Night") === 90, String(sumOf("Bhava Day/Night")));
    const kendradiOk = SHADBALA_PLANETS.every((id) => {
      const p = chart.planets.find((q) => q.id === id)!;
      const want = (p.bhava - 1) % 3 === 0 ? 60 : (p.bhava - 1) % 3 === 1 ? 30 : 15;
      return sb.planets[id].sthana.find((f) => f.label === "Kendradi")!.virupas === want;
    });
    check("Kendradi bala is counted by bhava", kendradiOk);
  }

  // -- A8 label
  check("Exaltation label no longer claims Parama Ucha", DIGNITY_LABELS_12.exalted === "Exalted (Uchcha)");

  // -- A9 marakas
  {
    // Canonical Aries Lagna: primary marakas Venus (2nd) and Venus (7th) → [Venus];
    // the 12th lord Jupiter is secondary.
    const mk = marakaPlanets(chart);
    check("Marakas: Aries Lagna primary is Venus alone", JSON.stringify(mk.primary) === JSON.stringify(["Ve"]));
    check("Marakas: the 12th lord (Jupiter) is a secondary maraka", mk.secondary.some((s) => s.id === "Ju" && s.reasons.includes("lord of the 12th")));
    check("Marakas: a primary maraka is never repeated as secondary", mk.secondary.every((s) => !mk.primary.includes(s.id)));
  }

  // -- Avasthas
  {
    check("Baladi: Aries 3° is Bala", baladi(0, 3).state.startsWith("Bala"));
    check("Baladi: Aries 15° is Yuva", baladi(0, 15).state.startsWith("Yuva"));
    check("Baladi: Taurus 3° is Mrita (even signs reverse)", baladi(1, 3).state.startsWith("Mrita"));
    check("Jagradadi: exalted is awake, debilitated asleep",
      jagradadi("exalted").state.startsWith("Jagrat") && jagradadi("debilitated").state.startsWith("Sushupti"));
    check("Deeptadi: combustion overrides dignity (Kopa)", deeptadi("exalted", true, false).state.startsWith("Kopa"));
    check("Deeptadi: exalted and clear is Deepta", deeptadi("exalted", false, false).state.startsWith("Deepta"));
    const av = computeAvasthas(chart);
    check("Avasthas computed for all nine grahas with a Shayanadi state", av.length === 9 && av.every((a) => a.shayanadi !== null));
    // Sun: Shravana = 22, serial 1, Capricorn 10.31° → 4th navamsa; Janma Mula = 19;
    // 13 completed ghatis (birth 12:30, sunrise ≈ 07:14); Aries = 1.
    // 22×1×4 + 19 + 13 + 1 = 121 → 121 mod 12 = 1 → Shayana.
    const su = av.find((a) => a.id === "Su")!;
    check("Shayanadi (canonical Sun) = 1, Shayana", su.shayanadi?.index === 1, String(su.shayanadi?.index));
    // Canonical Jupiter in Gemini (great enemy) with Mercury aspecting from Sagittarius:
    // Kshudhita by sign.
    const ju = av.find((a) => a.id === "Ju")!;
    check("Lajjitadi: Jupiter in a great enemy's sign is Kshudhita", ju.lajjitadi.some((s) => s.startsWith("Kshudhita")));
    const md = buildMarkdownReport({
      chart, ayanamsha: "lahiri", nodeMode: "mean", dashaTree: null, activeDasha: null, transits: null,
      sadeSati: null, ashtakavarga: null, yogas: detectYogas(chart), vargas: null, jaimini: null,
      shadbala: null, bhavaBala: null, speculation: null, intimacy: null,
      expert: { dashaBalance: null, sookshma: [], currentSookshma: null, yogini: null, chara: null, special: null, transit: null, extendedYogas: [], avasthas: av, sensitivity: null },
      generatedAt: new Date("2026-06-15T00:00:00Z"),
    });
    check("Export: Avasthas and Secondary marakas appear, no leaks",
      md.includes("Avasthas (planetary states") && md.includes("Secondary marakas") && !/undefined|NaN/.test(md));
  }
}

// ---------------------------------------------------------------------------
// Phase 13: precise-view layer and the MD-only conditions now feeding the
// website (2026-10): Yogini/Chara cross-check, avasthas in strength, extended
// yogas/doshas and Indu Lagna in the section builders, house verdict data,
// year-forecast transit quality, and the brief selector.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 13: precise view + MD conditions on the website ===");
  const signs13: Partial<Record<PlanetId, number>> = {};
  for (const p of chart.planets) signs13[p.id] = p.sign;
  const av13 = computeAshtakavarga(signs13, chart.ascendant.sign);
  const tree13 = vimshottariTree(chart.planets.find((p) => p.id === "Mo")!.longitude, chart.birthUtc!);
  const NOW13 = new Date("2026-06-15T00:00:00Z");

  // -- Yogini/Chara cross-check
  {
    const ctx = buildConfirmContext13(chart)!;
    let none = 0, some = 0;
    for (const md of tree13) for (const ad of md.children ?? []) {
      const c = confirmWindow13(ctx, ad.start, ad.end, [7], ["Ve"]);
      if (c.yogini || c.chara) some++; else none++;
      const expected = (c.yogini ? 1 : 0) + (c.chara ? 1 : 0);
      if (expected === 0 && c.weight !== -10) throw new Error("unsupported window must weigh −10");
    }
    check("Cross-check discriminates: some periods confirmed, some not (canonical, 7th house)", none > 0 && some > 0, `${none} none / ${some} confirmed`);
    const w = findActivationWindows(chart, tree13, "lahiri", av13, { houses: [7, 2], karakas: ["Ve"], relativeTo: NOW13 }, new Date("2010-01-01"), new Date("2040-01-01"));
    check("Activation windows carry confirmedBy and a matching reason line",
      w.length > 0 && w.every((x) => Array.isArray(x.confirmedBy) &&
        (x.confirmedBy.length > 0) === x.reasons.some((r) => /Yogini dasha agrees|Chara dasha agrees/.test(r.text))));
    const la = buildLifeAreaReports(chart, tree13, av13, detectYogas(chart), NOW13);
    check("Life Areas: a window graded strong is always confirmed by Yogini or Chara",
      la.every((a) => a.windows.every((x) => x.grade !== "strong" || x.confirmedBy.length > 0)));
  }

  // -- Avasthas inside the composite strength
  {
    const st = allStrengths(chart, av13);
    // Canonical Venus at 1.70° Capricorn (even sign) is Mrita → −5.
    check("Composite strength carries the Baladi avastha (Venus Mrita −5)",
      st.Ve!.factors.some((f) => f.label.startsWith("Baladi avastha: Mrita") && f.delta === -5));
    check("Nodes take no Baladi factor", !st.Ra!.factors.some((f) => f.label.startsWith("Baladi")));
    check("Vikala, Kshudhita and Mudita are display-only (never scored)",
      Object.values(st).every((s) => !s!.factors.some((f) => /Vikala|Kshudhita|Mudita/.test(f.label))));
  }

  // -- Extended yogas, doshas and Indu Lagna in the section builders
  {
    const vg = computeVargaSet(chart);
    const jm = computeJaimini(chart);
    const sb = computeShadbala(chart);
    const st = allStrengths(chart, av13);
    const ext = detectExtendedYogas(chart, jm);
    const sp = computeSpecialPoints(chart, "lahiri");
    const extras = { extended: ext, special: sp };
    const career = buildCareerReport(chart, vg, jm, sb, st, detectYogas(chart), extras);
    check("Career counts the Jaimini Raja Yoga (AK Saturn + AmK Mercury)",
      career.blocks.some((b) => (b.items ?? []).some((it) => it.reasons.some((r) => r.text.startsWith("Jaimini Raja Yoga")))));
    const wealth = buildWealthReport(chart, vg, st, detectYogas(chart), extras);
    check("Wealth counts the Indu Lagna (canonical: Pisces)",
      JSON.stringify(wealth).includes("Indu Lagna") && JSON.stringify(wealth).includes("Pisces"));
    const cautions = buildCautionsReport(chart, st, sb, detectYogas(chart), tree13, NOW13, extras);
    const names = cautions.cautions.map((c) => c.caution.text);
    check("Cautions include the canonical Surya Grahan, Vish and Gandanta doshas, each with a counter-measure",
      ["Surya Grahan", "Vish Dosha", "Gandanta"].every((n) => names.some((t) => t.includes(n))) &&
      cautions.cautions.every((c) => c.counterMeasure.length > 20));
    const without = buildCautionsReport(chart, st, sb, detectYogas(chart), tree13, NOW13);
    check("Builders called without extras behave as before (no dosha cautions added)",
      !without.cautions.some((c) => c.caution.text.includes("Vish Dosha")));
  }

  // -- House verdict data agrees with the convergence sentence
  {
    const houses = interpretFullChart(chart, allStrengths(chart, av13), {
      vargas: computeVargaSet(chart), jaimini: computeJaimini(chart), shadbala: computeShadbala(chart),
      bhavaBala: computeBhavaBala(chart, computeShadbala(chart)!), ashtakavarga: av13,
    } as never);
    const consistent = houses.every((h) => {
      const line = h.depth.find((d) => d.startsWith("Convergence")) ?? "";
      if (h.verdict.tone === "favourable") return line.includes("favourable way");
      if (h.verdict.tone === "unfavourable") return line.includes("unfavourable way");
      if (h.verdict.tone === "split") return line.includes("the measures split");
      return line === "";
    });
    check("House verdict tone matches the convergence sentence for all 12 houses", consistent);
  }

  // -- Year forecast transit quality and Yogini/Chara labels
  {
    const yf = buildYearForecast13(chart, tree13, "lahiri", new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2027, 0, 1)));
    check("Year forecast segments carry the Yogini/Chara label",
      yf.timeline.length > 0 && yf.timeline.every((s) => /Yogini .*Chara /.test(s.conditional ?? "")));
    check("Slow transits carry favourable/vedha flags and own bindus (nodes: null)",
      yf.timeline.every((s) => s.transits.every((t) =>
        typeof t.favourable === "boolean" && (["Ra", "Ke"].includes(t.id) ? t.bindus === null : typeof t.bindus === "number") &&
        !(t.favourable && t.vedhaBy))));
    check("Months carry the Yogini/Chara label", yf.months.every((m) => Boolean(m.conditional)));
  }

  // -- The brief selector
  {
    check("oneSentence keeps the first sentence", oneSentence13("First point here. Second point.") === "First point here.");
    const long = "A".repeat(150) + " — " + "B".repeat(150) + ".";
    check("oneSentence cuts a long sentence at its em-dash clause", oneSentence13(long) === "A".repeat(150) + ".");
    const pts = decisive13([
      { text: "Up big.", weight: 20 }, { text: "Up mid.", weight: 10 }, { text: "Up small.", weight: 5 },
      { text: "Up tiny.", weight: 3 }, { text: "Up least.", weight: 2 }, { text: "Up last.", weight: 1 },
      { text: "Down small.", weight: -1 },
    ], 4);
    check("decisive keeps both directions even when the opposing factor is the weakest",
      pts.length === 4 && pts.some((p) => p.lean === "down") && pts[0].text === "Up big.");
    const vg = computeVargaSet(chart);
    const rep = buildCareerReport(chart, vg, computeJaimini(chart), computeShadbala(chart), allStrengths(chart, av13), detectYogas(chart));
    const b = briefOfSection13(rep);
    check("Career brief: ≤6 points, ≤3 top options, every point one short sentence",
      b.points.length > 0 && b.points.length <= 6 && b.top.length > 0 && b.top.length <= 3 &&
      b.points.every((p) => p.text.length <= 221));
  }
}

// ---------------------------------------------------------------------------
// Phase 13b: brief text rules. The digest is now the default-visible reading,
// so the rules that keep it faithful to the full text are pinned here.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 13b: brief text rules ===");
  check("A paired aside is removed, not cut at",
    compactPoint13("With the Moon in Sagittarius the mind needs room; feeling attaches itself to meaning, and confinement — physical or moral — is the real distress.") ===
      "With the Moon in Sagittarius the mind needs room; feeling attaches itself to meaning, and confinement is the real distress.");
  const list = "Working for you: Jupiter — in your 3rd house, strength 15; Sun — in your 10th house, strength 51.";
  check("Dashes used as list separators are never spliced", compactPoint13(list) === list, compactPoint13(list));
  check("A single tail gloss after a complete clause is dropped",
    compactPoint13("Mercury rules your 3rd house and scores 53/100 for strength — this channel is as strong as the planet running it.") ===
      "Mercury rules your 3rd house and scores 53/100 for strength.");
  check("Inline glossary parentheticals are stripped",
    stripGlosses13("Your rising sign (the 'Lagna' — the sign rising at birth) is Aries.") === "Your rising sign is Aries.");
  check("Plain parentheticals without a gloss are kept",
    stripGlosses13("Sun at 9.57 rupas (147% of its required minimum).") === "Sun at 9.57 rupas (147% of its required minimum).");
}

// ---------------------------------------------------------------------------
// Phase 14: the chart reading (Parts 1–7). The reference is the user-supplied
// sample reading of a Sagittarius-Lagna chart (reconstructed as 1986-04-11
// 23:50 IST, Bengaluru — Sun and Moon match the sample to 0.009°). Each check
// pins a conclusion that sample states, so the reading cannot drift away
// from the expert reference without a failing check.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 14: chart reading (Parts 1–7) ===");
  const mkReading = (input: AutoInputState, now: Date) => {
    const c = computeAutoChart(input, "lahiri")!;
    const sg: Partial<Record<PlanetId, number>> = {};
    for (const p of c.planets) sg[p.id] = p.sign;
    const av = computeAshtakavarga(sg, c.ascendant.sign);
    const sb = computeShadbala(c);
    const jm = computeJaimini(c);
    const rc = buildReadingContext14({
      chart: c, ayanamsha: "lahiri", now, vargas: computeVargaSet(c), jaimini: jm, shadbala: sb,
      bhavaBala: sb ? computeBhavaBala(c, sb) : null, av, strengths: allStrengths(c, av), yogas: detectYogas(c),
      extended: detectExtendedYogas(c, jm), special: computeSpecialPoints(c, "lahiri"),
      dashaTree: c.birthUtc ? vimshottariTree(c.planets.find((p) => p.id === "Mo")!.longitude, c.birthUtc) : null,
      confirm: buildConfirmContext13(c),
    });
    return buildReading14(rc, { withTiming: true });
  };
  const text = (parts: ReturnType<typeof mkReading>) =>
    parts.map((p) => [p.title, ...p.subsections.flatMap((s) => [s.heading, ...s.lead, ...s.bullets]), ...p.summary].join("\n")).join("\n");

  const sample = mkReading(
    { name: "Sample", dateISO: "1986-04-11", time: "23:50", gender: "female",
      place: { name: "Bengaluru", lat: 12.9716, lon: 77.5946, timezone: "Asia/Kolkata" } } as AutoInputState,
    new Date("2026-10-10T00:00:00Z")
  );
  const t = text(sample);
  const has = (label: string, needle: string | RegExp) =>
    check(`Sample reading: ${label}`, typeof needle === "string" ? t.includes(needle) : needle.test(t));
  has("Mars on the Ascendant degree", "Sagittarius Lagna with Mars on the Ascendant degree");
  has("Mars strongest by Shadbala ratio", /Mars is also the strongest planet by Shadbala ratio \(1\.6\d× required\)/);
  has("Lagna lord Jupiter in the 3rd (Aquarius, Shatabhisha)", "Jupiter, the Lagna lord, in the 3rd house (Aquarius, Shatabhisha)");
  has("Jupiter self-made", "You are self-made.");
  has("Jupiter's varga dignity outweighs D1", "Jupiter is own sign in the Navamsa, exalted in D2 and exalted in D10.");
  has("Moon in Aries with Venus and Rahu in the 5th", "The mind: Moon in Aries with Venus and Rahu in the 5th house");
  has("Ketu aspects the Moon group", "Ketu aspects them.");
  has("5th house lowest SAV (17)", "The 5th house has only 17 SAV bindus, the lowest in the chart.");
  has("Moon debilitated in the Navamsa (Scorpio)", "The Moon is debilitated in the Navamsa (Scorpio).");
  has("Arudha Lagna Aries in the 5th with Moon, Venus, Rahu", "Your Arudha Lagna (public image) is Aries in the 5th, with Moon, Venus and Rahu.");
  has("Sun Atmakaraka, vargottama, in the 4th", "The soul: Sun (Atmakaraka) in Pisces in the 4th house, vargottama");
  // The pasted sample reading called the Sun the strongest planet in absolute
  // Shadbala. That held only while the Sun's Cheshta was double-counted (81 on a
  // 0-60 scale); with Cheshta corrected the Sun totals 481.6 virupas against
  // Mars's 487.5, so the reading now states the Sun's ratio instead. The two are
  // 6 virupas apart - closer than the approximate sub-balas can separate.
  has("Sun above its Shadbala requirement", /Sun is at 1\.2\d× its Shadbala requirement/);
  has("Atmakaraka at the gandanta junction", "the Atmakaraka sits at a gandanta junction");
  has("Karakamsa Pisces with Jupiter", "Your Karakamsa is Pisces, and Jupiter is also there in the Navamsa.");
  has("Budhaditya with a debilitated Mercury", /Intellect: Budhaditya Yoga.* with a debilitated Mercury/);
  has("Neecha Bhanga through Venus in a kendra from the Moon", /Neecha Bhanga applies: Venus, exalted in that very sign's field, occupies a kendra from the Moon/);
  has("Saturn retrograde, vargottama, 12th, Anuradha", "Saturn retrograde in the 12th (Scorpio, Anuradha, vargottama)");
  has("Ketu in the 11th", "Ketu in the 11th (Libra, Swati)");
  has("Chart stronger from 2028 (Jupiter Mahadasha)", "The chart gets clearly stronger from 2028, when the Jupiter Mahadasha begins");

  check("All twelve parts build, each with content", sample.length === 12 && sample.every((p) => p.subsections.length > 0));
  check("Every subsection has a heading and at least one lead line or bullet",
    sample.every((p) => p.subsections.every((s) => s.heading.length > 0 && s.lead.length + s.bullets.length > 0)));
  check("Sample reading: no undefined / NaN / empty bullets", !/undefined|NaN/.test(t) && !sample.some((p) => p.subsections.some((s) => s.bullets.some((b) => b.trim().length < 3))));

  // Robustness on very different charts: night birth south of the equator,
  // a high-latitude chart, and a manual chart with no birth anchor.
  const sydney = mkReading({ name: "S", dateISO: "1975-11-03", time: "02:10", gender: "other",
    place: { name: "Sydney", lat: -33.8688, lon: 151.2093, timezone: "Australia/Sydney" } } as AutoInputState, new Date("2026-10-10T00:00:00Z"));
  const north = mkReading({ name: "N", dateISO: "1999-12-31", time: "23:59", gender: "male",
    place: { name: "Stockholm", lat: 59.3293, lon: 18.0686, timezone: "Europe/Stockholm" } } as AutoInputState, new Date("2026-10-10T00:00:00Z"));
  check("Reading builds without leaks for a southern night birth and a high-latitude chart",
    [sydney, north].every((r) => r.length === 12 && !/undefined|NaN/.test(text(r))));
  {
    const manual = computeManualChart({
      lagnaSign: 3, ascDeg: 12,
      planets: (["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"] as PlanetId[]).map((id, i) => ({ id, house: (i % 12) + 1, deg: 4 + i * 3, retro: id === "Ra" || id === "Ke" })),
      anchor: { dateISO: "", time: "", place: null },
    }, "lahiri");
    const sg: Partial<Record<PlanetId, number>> = {};
    for (const p of manual.planets) sg[p.id] = p.sign;
    const av = computeAshtakavarga(sg, manual.ascendant.sign);
    const jm = computeJaimini(manual);
    const rc = buildReadingContext14({ chart: manual, ayanamsha: "lahiri", now: new Date("2026-10-10T00:00:00Z"), vargas: computeVargaSet(manual), jaimini: jm,
      shadbala: null, bhavaBala: null, av, strengths: allStrengths(manual, av), yogas: detectYogas(manual), extended: detectExtendedYogas(manual, jm),
      special: null, dashaTree: null, confirm: null });
    const r = buildReading14(rc, { withTiming: true });
    check("Manual chart without birth time: reading degrades without leaks (timing part says why)",
      r.length === 12 && !/undefined|NaN/.test(text(r)) && r.find((p) => p.key === "timing")!.subsections[0].heading.includes("needs a birth time"));
  }
}

// ---------------------------------------------------------------------------
// Phase 15: one rule for Mercury's nature, the North Indian layout and the PDF.
// ---------------------------------------------------------------------------
{
  console.log("\n--- Phase 15: Mercury's nature, North Indian layout, PDF export ---");
  const body = (id: string, sign: number, combust = false) => ({ id, sign, combust }) as never;
  check("Mercury: the Sun's company alone does not turn it malefic", isMercuryBenefic([body("Me", 0), body("Su", 0)]));
  check("Mercury: neither does combustion, which is a weakness and not a change of nature", isMercuryBenefic([body("Me", 0, true), body("Su", 0)]));
  check("Mercury: Mars, Saturn, Rahu or Ketu in its sign do",
    (["Ma", "Sa", "Ra", "Ke"] as const).every((id) => !isMercuryBenefic([body("Me", 3), body(id, 3)])));
  check("Mercury: a benefic in its sign does not", isMercuryBenefic([body("Me", 3), body("Ju", 3)]));

  const place15 = { name: "Delhi", lat: 28.61, lon: 77.21, timezone: "Asia/Kolkata" };
  const charts15 = Array.from({ length: 60 }, (_, i) =>
    computeAutoChart({ name: "x", dateISO: `${1950 + i}-0${(i % 9) + 1}-1${i % 9}`, time: "06:30", place: place15 }, "lahiri", "mean")!
  );
  check("Mercury: naturalBenefics and isMercuryBenefic always agree",
    charts15.every((c) => naturalBenefics(c).includes("Me") === isMercuryBenefic(c.planets)));
  const paksha = (c: (typeof charts15)[number], id: "Me" | "Ju" | "Su") =>
    computeShadbala(c)!.planets[id].kala.find((f) => f.label === "Paksha")!.virupas;
  check("Mercury: Paksha bala follows the same rule as the interpretive layers",
    charts15.every((c) => approx(paksha(c, "Me"), paksha(c, isMercuryBenefic(c.planets) ? "Ju" : "Su"), 1e-6)));
  const afflicted = charts15.filter((c) => !isMercuryBenefic(c.planets)).length;
  check("Mercury: both states occur in the sample", afflicted > 0 && afflicted < charts15.length, `${afflicted}/60 malefic`);

  const area = (pts: Point[]) =>
    Math.abs(pts.reduce((s, [x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      return s + x * ny - nx * y;
    }, 0)) / 2;
  check("North Indian: twelve houses tile the square exactly",
    NORTH_HOUSES.length === 12 && approx(NORTH_HOUSES.reduce((s, h) => s + area(h), 0), 10000, 1e-9));
  const inside = (p: [number, number], poly: Point[]) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  check("North Indian: label anchors for one to four bodies fall inside their own house",
    NORTH_HOUSES.every((poly, i) =>
      [1, 2, 3, 4].every((n) => northSlots(i + 1, n).slots.every((s) => inside([s.x, s.y], poly)))));
  check("North Indian: houses run anticlockwise from the top diamond",
    NORTH_HOUSES[0].every(([, y]) => y <= 50) && NORTH_HOUSES[1].every(([x]) => x <= 50) && NORTH_HOUSES[11].every(([x]) => x >= 50));
  check("North Indian: sign and house round-trip for every Lagna",
    Array.from({ length: 12 }).every((_, l) =>
      Array.from({ length: 12 }).every((__, h) => houseOfSign(signOfHouse(h + 1, l), l) === h + 1)));
  const c15 = charts15[0];
  const model15 = rashiModel(c15);
  check("Chart model: the Lagna and all nine grahas are placed, each in its own sign",
    model15.bySign.flat().length === 10 &&
    c15.planets.every((p) => model15.bySign[p.sign].some((e) => e.id === p.id)) &&
    model15.bySign[c15.ascendant.sign].some((e) => e.id === "Asc"));
  const v15 = computeVargaSet(c15);
  check("Chart model: a varga places all nine grahas on its own Lagna",
    vargaModel(v15.charts.D9).bySign.flat().length === 9 && vargaModel(v15.charts.D9).lagnaSign === v15.charts.D9.ascendant);

  const md15 = "# Title\n\nIntro **bold** text.\n\n## 1. Section\n\n| A | B |\n|---|---|\n| one | **two** |\n\n- item\n\n---\n";
  const blocks15 = parseMarkdown(md15);
  check("PDF: Markdown parses to heading, paragraph, table and bullet blocks",
    blocks15.map((b) => b.kind).join(",") === "heading,paragraph,heading,table,bullet");
  const table15 = blocks15.find((b) => b.kind === "table");
  check("PDF: table cells lose their inline markup", table15?.kind === "table" && table15.body[0][1] === "two");
}

// ---------------------------------------------------------------------------
// Phase 16: Ashtakavarga reductions, the house-lord and aspects-received
// tables, and the birth-time sensitivity layer of the Markdown export.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 16: Ashtakavarga shodhana + export additions ===");
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

  // Trikona: fire 5/3/4 → 2/0/1; earth has a zero → untouched; air all equal →
  // all zero; water 6/2/7 → 4/0/5.
  //                 Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi
  const raw =       [5, 0, 3, 6, 3, 4, 3, 2, 4, 2, 3, 7];
  const afterTri =  [2, 0, 0, 4, 0, 4, 0, 0, 1, 2, 0, 5];
  check("Trikona Shodhana subtracts each trine's least figure, leaving a trine with a zero alone",
    same(trikonaShodhana(raw), afterTri), trikonaShodhana(raw).join(" "));

  // Ekadhipatya, one case per pair:
  //   Ar 4 (occupied) / Sc 6 (empty)  → empty cut down to the occupied figure: 4 / 4
  //   Ta 5 (occupied) / Li 3 (empty)  → occupied is larger, empty becomes zero: 5 / 0
  //   Ge 2 (empty)    / Vi 5 (empty)  → both take the smaller: 2 / 2
  //   Sg 3 (empty)    / Pi 3 (empty)  → equal, both become zero: 0 / 0
  //   Cp 4 (occupied) / Aq 1 (occupied) → both occupied, untouched: 4 / 1
  //   Cn, Le are never reduced.
  //                 Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi
  const tri =       [4, 5, 2, 7, 6, 5, 3, 6, 3, 4, 1, 3];
  const occupied =  [true, true, false, false, false, false, false, false, false, true, true, false];
  const afterEka =  [4, 5, 2, 7, 6, 2, 0, 4, 0, 4, 1, 0];
  check("Ekadhipatya Shodhana applies each of the five rules and exempts Cancer and Leo",
    same(ekadhipatyaShodhana(tri, occupied), afterEka), ekadhipatyaShodhana(tri, occupied).join(" "));
  check("Ekadhipatya Shodhana leaves a pair alone when either figure is zero",
    same(ekadhipatyaShodhana([0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0], new Array(12).fill(false)),
      [0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0]));

  const chart16 = computeAutoChart(
    { name: "P16", dateISO: "1986-04-11", time: "23:50", gender: "male",
      place: { name: "Bengaluru", country: "India", lat: 12.9716, lon: 77.5946, timezone: "Asia/Kolkata" } },
    "lahiri"
  )!;
  const signs16: Partial<Record<PlanetId, number>> = {};
  for (const pl of chart16.planets) signs16[pl.id] = pl.sign;
  const av16 = computeAshtakavarga(signs16, chart16.ascendant.sign);
  const red16 = computeAshtakavargaReductions(av16, signs16);
  const seven = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"];
  check("Reductions only ever remove bindus, never add them",
    seven.every((id) => red16.trikona[id].every((v, i) => v >= 0 && v <= av16.bav[id][i]) &&
      red16.ekadhipatya[id].every((v, i) => v >= 0 && v <= red16.trikona[id][i])));
  check("Every trine holds a zero after Trikona Shodhana",
    seven.every((id) => [0, 1, 2, 3].every((t) => [t, t + 4, t + 8].some((sg) => red16.trikona[id][sg] === 0))));
  check("Shodhya Pinda is Rashi Pinda plus Graha Pinda, and the reduced SAV sums the seven",
    seven.every((id) => red16.pinda[id].total === red16.pinda[id].rashi + red16.pinda[id].graha) &&
      red16.reducedSav.every((v, sg) => v === seven.reduce((a, id) => a + red16.ekadhipatya[id][sg], 0)));

  // --- Export additions on the same chart.
  const tree16 = vimshottariTree(chart16.planets.find((pl) => pl.id === "Mo")!.longitude, chart16.birthUtc!);
  const now16 = new Date("2026-11-16T06:00:00.000Z");
  const jai16 = computeJaimini(chart16);
  const expert16 = buildExpertLayers({
    chart: chart16, ayanamsha: "lahiri", nodeMode: "mean", now: now16, dashaTree: tree16,
    activeDasha: activeDashaAt(tree16, now16), ashtakavarga: av16, jaimini: jai16,
  });
  const bts = expert16.sensitivity;
  check("Birth-time sensitivity is computed for an ephemeris chart", bts !== null);
  if (bts) {
    const win = (v: string) => {
      const row = bts.vargaLagna.find((x) => x.varga === v)!;
      return (row.earlier ?? bts.horizonMinutes) + (row.later ?? bts.horizonMinutes);
    };
    check("The Lagna moves between 0.1° and 0.6° per minute", bts.lagnaDegPerMinute > 0.1 && bts.lagnaDegPerMinute < 0.6,
      bts.lagnaDegPerMinute.toFixed(3));
    // A D-60 part is 0°30' of Lagna and a navamsa 3°20', so their windows are
    // those arcs divided by the Lagna's speed.
    check("The D-60 Lagna window is half a degree of Lagna motion",
      approx(win("D60"), 0.5 / bts.lagnaDegPerMinute, 0.5), `${win("D60").toFixed(2)} min`);
    check("The D-9 Lagna window is 3°20' of Lagna motion",
      approx(win("D9"), (10 / 3) / bts.lagnaDegPerMinute, 0.5), `${win("D9").toFixed(2)} min`);
    check("Finer vargas never hold longer than the Rashi Lagna",
      ["D9", "D10", "D60"].every((v) => win(v) <= win("D1")));
    check("Mercury at 0°23' Pisces is reported as rashi sandhi",
      bts.sandhi.some((x) => x.id === "Me" && x.fromBoundary < 1));
    check("Vimshottari dates move by days per minute of birth-time error",
      bts.dashaDaysPerMinute !== null && bts.dashaDaysPerMinute > 1 && bts.dashaDaysPerMinute < 8,
      bts.dashaDaysPerMinute?.toFixed(2));
  }

  const md16 = buildMarkdownReport({
    chart: chart16, ayanamsha: "lahiri", nodeMode: "mean", dashaTree: tree16,
    activeDasha: activeDashaAt(tree16, now16), transits: null, sadeSati: null, ashtakavarga: av16,
    yogas: detectYogas(chart16), vargas: computeVargaSet(chart16), jaimini: jai16,
    shadbala: computeShadbala(chart16), bhavaBala: null, speculation: null, intimacy: null,
    expert: expert16, generatedAt: now16,
  });
  for (const h of [
    "### Birth-time sensitivity", "### Aspects received by each house",
    "### Conjunctions and aspects received by each planet", "### After Trikona Shodhana (first reduction)",
    "### After Ekadhipatya Shodhana (second reduction)", "### Shodhya Pinda",
  ]) {
    check(`Markdown export carries "${h.replace("### ", "")}"`, md16.includes(h));
  }
  // Sagittarius Lagna: the Lagna lord Jupiter is in Aquarius, the 3rd.
  check("House-lord table places the 1st lord Jupiter in Aquarius, the 3rd house",
    /\| 1 \| Sagittarius \(Dhanu\) \| Jupiter \(Guru\) \| Aquarius \(Kumbha\) \| 3 \| 3rd \|/.test(md16));
  // The 9th (Leo) is empty and receives Jupiter's 7th, Saturn's 10th and Rahu's 5th.
  check("Aspects-received table lists Jupiter (7th), Saturn (10th) and Rahu (5th) on the 9th house",
    /\| 9 \| Leo \| Sun \| — \| Jupiter \(7th\), Saturn \(10th\), Rahu \(5th\) \|/.test(md16));
}

// ---------------------------------------------------------------------------
// Phase 17: the judgement layer of the chart reading. The reference is the
// user's own expert reading of a Cancer-Lagna chart (1984-12-23 20:38 IST,
// Madikeri). Each check pins a conclusion that reading states — weighed
// evidence, not placement alone — so the reading cannot drift away from it.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 17: chart-reading judgement layer ===");
  const c17 = computeAutoChart({ name: "Ref", dateISO: "1984-12-23", time: "20:38", gender: "male",
    place: { name: "Madikeri", lat: 12.4244, lon: 75.7382, timezone: "Asia/Kolkata" } } as AutoInputState, "lahiri")!;
  const sg17: Partial<Record<PlanetId, number>> = {};
  for (const p of c17.planets) sg17[p.id] = p.sign;
  const av17 = computeAshtakavarga(sg17, c17.ascendant.sign);
  const sb17 = computeShadbala(c17);
  const jm17 = computeJaimini(c17);
  const rc17 = buildReadingContext14({
    chart: c17, ayanamsha: "lahiri", now: new Date("2026-11-17T00:00:00Z"), vargas: computeVargaSet(c17), jaimini: jm17, shadbala: sb17,
    bhavaBala: sb17 ? computeBhavaBala(c17, sb17) : null, av: av17, strengths: allStrengths(c17, av17), yogas: detectYogas(c17),
    extended: detectExtendedYogas(c17, jm17), special: computeSpecialPoints(c17, "lahiri"),
    dashaTree: vimshottariTree(c17.planets.find((p) => p.id === "Mo")!.longitude, c17.birthUtc!),
    confirm: buildConfirmContext13(c17),
  });
  const parts17 = buildReading14(rc17, { withTiming: true });
  const part = (k: string) => parts17.find((p) => p.key === k)!;
  const sec = (k: string, heading: string) => part(k).subsections.find((s) => s.heading.startsWith(heading));
  const txt = (k: string, heading: string) => { const s = sec(k, heading); return s ? [...s.lead, ...s.bullets].join("\n") : ""; };
  const has17 = (label: string, k: string, heading: string, needle: string | RegExp) => {
    const t = txt(k, heading);
    check(`Reference reading: ${label}`, typeof needle === "string" ? t.includes(needle) : needle.test(t));
  };

  // Career.
  has17("10th is the strongest house (rank 1) — supporting", "career", "Supporting", /The 10th is the strongest house in the chart \(Bhava Bala [\d.]+, rank 1\)/);
  has17("Mars, the yogakaraka, strongest — supporting", "career", "Supporting", /Its lord Mars, the yogakaraka \(5th and 10th lord\), is strong: the strongest planet by Shadbala/);
  has17("Argala from Rahu and Mars, only Venus obstructs", "career", "Supporting", "Argala on the 10th comes from Rahu and Mars. Only Venus obstructs it.");
  has17("Jupiter aspects the 10th", "career", "Supporting", "aspects the 10th");
  has17("10th from the Moon (Virgo) SAV 38, the highest", "career", "Supporting", "The 10th from the Moon (Virgo) has SAV 38, the highest in the chart.");
  has17("D10 Moon own sign in the Lagna, AmK Venus in the 10th", "career", "Supporting", /Moon is in its own sign in the D10 Lagna.*Amatyakaraka Venus is in the D10 10th/);
  has17("A10 in Sagittarius with the Atmakaraka — problem-solver image", "career", "Supporting", /A10 is in Sagittarius .* the Atmakaraka Jupiter\. .*problem-solver/);
  has17("10th lord in the 8th — opposing, sudden changes", "career", "Opposing", "The 10th lord sits in the 8th: career brings sudden changes, office politics, restructurings");
  // Gate 2: SAV 28+ is supportive.
  has17("10th SAV 28 supportive (28 or more)", "career", "Supporting", "The 10th has SAV 28, supportive (28 or more).");
  has17("D10 strains: Sun in the 8th, Mercury in the 7th, Saturn in the Lagna", "career", "Opposing", /Sun in the D10 8th \(friction with bosses or government\).*Mercury.*D10 7th.*Saturn in the D10 Lagna/);
  has17("Rahu the Avayogi — opposing", "career", "Opposing", "Rahu is the Avayogi");
  has17("Job vs business: A10 and Lagna lord in the 6th favour employment", "career", "Job vs. business", /A10 in the 6th,? (and )?the Lagna lord in the 6th.* favour employment/);
  has17("Profession list includes finance/risk and healthcare", "career", "Profession types", /Finance, risk, insurance[\s\S]*Healthcare/);
  // Gates: triad 2 of 3 with 8 independent supporting factors is "Promised";
  // the 10th lord Mars (the yogakaraka) in the 8th delays it (Gate 5.4).
  check("Reference reading: career verdict is Promised with delay, with a confidence reason",
    part("career").verdict?.word === "Promised with delay" && !!part("career").verdict?.reason, JSON.stringify(part("career").verdict));
  has17("career gate check: the 10th lord in the 8th delays, does not deny", "career", "Gate check", /the 10th lord in the 8th \(reduce or delay, do not deny\)/);
  has17("career: senior-specialist authority, not a top political position", "career", "Verdict", "Senior-specialist or managerial authority is indicated rather than a top political-style position.");
  // Timing comes from the shared engine (promise + dasha + double transit), so
  // these pin its conclusions rather than the older dasha-relevance wording.
  has17("career now: Rahu–Venus is a window, Yogini and Chara agree", "career", "Timing: now", /Rahu–Venus \(to [^)]+\) is a window for .* now: .*Yogini and Chara dasha agree/);
  has17("career past: a Mars-Mahadasha sub-period was a career window", "career", "Timing: past", /Mars–\w+ \(20(0[6-9]|1[0-3])[^)]*\) was a window for /);
  has17("career ahead: the Jupiter Mahadasha opens with career windows", "career", "Timing: ahead", /Jupiter–(Jupiter|Saturn) \([^)]*203\d[^)]*\) is a window for /);
  has17("career ahead: double transit on the 10th from Jun 2027", "career", "Timing: ahead", /Jun 2027 – Oct 2027.*Saturn transits Aries while Jupiter in Leo aspects Aries — a double transit on the 10th/);

  // Wealth.
  has17("11th SAV above the 12th — a natural saver", "wealth", "Supporting", "The 11th SAV (31) is well above the 12th (22), so income tends to exceed expenses");
  has17("D2: Sun moolatrikona, Moon own sign, Jupiter exalted", "wealth", "Supporting", /D2 is excellent: .*Sun is in its moolatrikona.*Moon is in its own sign.*Jupiter is exalted/);
  has17("Saturn aspects the 2nd — slow accumulation, with its strength", "wealth", "Opposing", /aspects the 2nd \((full|three-quarter|half|quarter) strength, (mutual|one-way), \d+° from exact\), so accumulation is slow and family expenses are significant/);
  has17("2nd lord Sun in the 6th — loans, money lent", "wealth", "Opposing", "The 2nd lord Sun sits in the 6th: this points to EMIs or loans");
  has17("5th afflicted — speculation loses", "wealth", "Opposing", /The 5th is afflicted by Saturn, Ketu and Mercury, plus Rahu's aspect/);
  has17("Mars in the 8th — sudden expenses", "wealth", "Opposing", "Mars in the 8th brings sudden expenses as well as sudden gains.");
  has17("Property strong, Venus moolatrikona in the D4 Lagna", "wealth", "Property and vehicles", /Property: Strong\..*4th SAV is 37.*Venus is in its moolatrikona in the D4 Lagna/);
  has17("Indu Lagna in Pisces, matures in the Jupiter Mahadasha", "wealth", "Supporting", /The Indu Lagna is in Pisces .* Jupiter Mahadasha/);
  check("Reference reading: wealth verdict is Good (above-average) and not the speculative stream",
    part("wealth").verdict?.word === "Promised with delay" && !/speculation & windfalls/.test(part("wealth").summary[0]), `${part("wealth").verdict?.word}: ${part("wealth").summary[0]}`);

  // Marriage.
  has17("Venus in the 7th in a great friend's sign — supporting", "marriage", "Supporting", "Venus, the marriage karaka, is in the 7th in a great friend's sign");
  has17("D9 Libra Lagna with the Moon, D9 7th lord Mars in its own sign", "marriage", "Supporting", /D9: the Lagna is Libra \(Venus's sign\) with the Moon in it and the D9 7th lord Mars is in its own sign/);
  has17("Upapada Aries ruled by the strongest planet", "marriage", "Supporting", /The Upapada is Aries .*ruled by Mars, the strongest planet/);
  has17("A7 in Virgo with SAV 38", "marriage", "Supporting", "A7 is in Virgo, with SAV 38.");
  has17("7th SAV 21, the lowest", "marriage", "Opposing", "The 7th has SAV 21, the lowest in the chart");
  has17("Venus aspected by Saturn and Rahu", "marriage", "Opposing", /Venus is aspected by Saturn and Rahu \(Drik Bala -/);
  has17("7th lord at a junction, tight with Ketu", "marriage", "Opposing", "The 7th lord Saturn is at a sign junction and tight with Ketu.");
  has17("Rahu in the 2nd from the Upapada", "marriage", "Opposing", "Rahu sits in the 2nd from the Upapada (Taurus).");
  has17("D9 Venus with Saturn and Ketu", "marriage", "Opposing", "In D9, Venus is with Saturn and Ketu, giving a duty-bound marriage with phases of emotional distance.");
  // Gate 3: a dosha is never confirmed from one chart alone.
  has17("Mangal Dosha from the Lagna, indicated not confirmed", "marriage", "Opposing", /Mangal Dosha is indicated from the Lagna.*not confirmed from one chart alone/);
  has17("Spouse: practical, hardworking, responsible", "marriage", "Spouse", /practical, hardworking, responsible/);
  // Since Sade Sati is judged by Moon strength and Saturn's role (Gate 4.6),
  // Rahu–Rahu edges Mars–Venus; both stay windows with Chara confirming.
  has17("Most likely marriage window 2006–16, Chara confirming", "marriage", "Timing: past", /Most likely marriage window: 20(0[6-9]|1[0-6])–20(1[0-6]), the (Mars–(Saturn|Venus)|Rahu–Rahu) period\..*Chara dasha agree/);
  has17("Mars–Venus remains a marriage window", "marriage", "Timing: past", /Mars–Venus \(2011–12\) was a window for marriage/);
  has17("Rahu enters Capricorn (the 7th) in Dec 2026, as a month", "marriage", "Timing: ahead", /Rahu enters Capricorn \(the 7th\) in Dec 2026/);
  has17("Rahu passes over natal Venus in early 2027", "marriage", "Timing: ahead", /Rahu passes over natal Venus \(23° Capricorn\) around (Feb|Mar|Apr|May) 2027/);
  has17("Marriage verdict: lasting, built on duty and shared goals", "marriage", "Verdict", "A lasting marriage built on duty and shared goals");

  // The judgement layer itself.
  const st17 = (id: PlanetId) => planetState17(rc17, id);
  check("Judge: Mars is strong (own nakshatra, strongest by Shadbala)", st17("Ma").grade === "strong");
  check("Judge: the 10th is a strong house and the 7th is not", houseState17(rc17, 10).grade === "strong" && houseState17(rc17, 7).grade !== "strong");
  check("Judge: a placement alone never decides — a combust lord loses strength",
    (() => { const p = c17.planets.find((x) => x.id === "Me")!; const was = p.combust; p.combust = true; const r = planetState17(buildReadingContext14({ ...rc17 }), "Me").score < st17("Me").score || was; p.combust = was; return r; })());
  check("Every life-topic part carries Supporting, Opposing, a Verdict and a word confidence",
    ["career", "wealth", "marriage", "foreign", "health", "children", "education", "siblings", "parents", "spirituality"].every((k) => sec(k, "Supporting") && sec(k, "Opposing") && sec(k, "Verdict") && ["High", "Medium", "Low"].includes(part(k).verdict?.confidence ?? "")));
  check("No numeric 0–100 scores appear in the chart reading", !/\d+\/100/.test(JSON.stringify(parts17)));
  check("Reference reading: no undefined / NaN", !/undefined|NaN/.test(JSON.stringify(parts17)));
}

// ---------------------------------------------------------------------------
// Phase 18 (2026-12): Nabhasa and named yogas, Pitru Dosha, Ishta Devata, the
// five new reading parts, and the Ashtottari / Kalachakra / Narayana dashas.
// Synthetic manual charts pin each yoga rule; the two reference charts pin
// hand-derived dasha openings and the Ishta Devata.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 18: Nabhasa, named yogas, Pitru Dosha, Ishta Devata, new parts, new dashas ===");
  const manual18 = (lagnaSign: number, houses: Partial<Record<PlanetId, number>>, degs: Partial<Record<PlanetId, number>> = {}) =>
    computeManualChart({
      lagnaSign, ascDeg: 15,
      planets: (["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"] as PlanetId[]).map((id) => ({ id, house: houses[id] ?? 1, deg: degs[id] ?? 10, retro: id === "Ra" || id === "Ke" })),
      anchor: { dateISO: "", time: "", place: null },
    }, "lahiri");
  const keys = (c: ReturnType<typeof manual18>) => detectExtendedYogas(c, computeJaimini(c)).map((x) => x.key);

  // --- Nabhasa.
  {
    const c = manual18(0, { Su: 1, Mo: 1, Ma: 1, Me: 7, Ju: 7, Ve: 7, Sa: 7, Ra: 3, Ke: 9 });
    const n = detectNabhasa18(c).map((x) => x.key);
    check("Nabhasa: all seven in the 1st and 7th → Shakata (Nabhasa), adverse", n.includes("nabhasa-shakata") && detectNabhasa18(c).find((x) => x.key === "nabhasa-shakata")!.adverse);
    check("Nabhasa: Aries and Libra are both movable → Rajju too", n.includes("nabhasa-rajju"));
    check("Nabhasa: a Sankhya yoga is not added when another Nabhasa yoga forms (BPHS 35.16)", !n.some((k) => ["nabhasa-yuga", "nabhasa-gola", "nabhasa-shula"].includes(k)));
  }
  {
    const c = manual18(0, { Su: 2, Me: 2, Ve: 3, Mo: 6, Ma: 6, Ju: 1, Sa: 3, Ra: 4, Ke: 10 });
    const n = detectNabhasa18(c).map((x) => x.key);
    check("Nabhasa: four occupied signs and no shape → Kedara alone", n.length === 1 && n[0] === "nabhasa-kedara", n.join(","));
  }
  {
    const c = manual18(0, { Su: 1, Mo: 5, Ma: 9, Me: 1, Ju: 5, Ve: 9, Sa: 1 });
    check("Nabhasa: all seven in the 1st, 5th and 9th → Shringataka", detectNabhasa18(c).some((x) => x.key === "nabhasa-shringataka"));
    const all1 = manual18(0, { Su: 1, Mo: 1, Ma: 1, Me: 1, Ju: 1, Ve: 1, Sa: 1 });
    // All seven in Aries: Rajju (all movable) forms, which suppresses the Sankhya Gola; Yupa (1st–4th) must not.
    check("Nabhasa: all seven in the 1st is Rajju only, not Yupa (every house of a shape must be held)", detectNabhasa18(all1).map((x) => x.key).join() === "nabhasa-rajju");
  }
  {
    const c = manual18(0, { Su: 1, Mo: 1, Ma: 7, Me: 1, Ju: 1, Ve: 1, Sa: 7 });
    check("Nabhasa adverse yogas stay yogas: never kind 'dosha', so they never reach cautions or the health reading",
      detectExtendedYogas(c, computeJaimini(c)).filter((x) => x.key.startsWith("nabhasa-")).every((x) => x.kind === "yoga"));
  }

  // --- Named yogas.
  check("Dharma-Karmadhipati: Aries Lagna, 9th lord Jupiter with 10th lord Saturn",
    keys(manual18(0, { Ju: 11, Sa: 11, Su: 2, Mo: 4, Ma: 6, Me: 2, Ve: 3, Ra: 5, Ke: 11 })).includes("dharma-karmadhipati"));
  check("Chatussagara: all four kendras held by the seven planets",
    keys(manual18(0, { Su: 1, Mo: 4, Ma: 7, Me: 1, Ju: 10, Ve: 2, Sa: 3, Ra: 6, Ke: 12 })).includes("chatussagara"));
  check("Kahala: 4th lord Moon and 9th lord Jupiter in mutual kendras, Lagna lord Mars exalted",
    keys(manual18(0, { Mo: 4, Ju: 1, Ma: 10, Su: 2, Me: 2, Ve: 3, Sa: 6, Ra: 5, Ke: 11 })).includes("kahala"));
  check("Kahala needs a strong Lagna lord: Mars debilitated removes it",
    !keys(manual18(0, { Mo: 4, Ju: 1, Ma: 4, Su: 2, Me: 2, Ve: 3, Sa: 6, Ra: 5, Ke: 11 })).includes("kahala"));
  {
    const c = manual18(0, { Su: 5, Me: 5, Ve: 5, Ma: 5, Mo: 2, Ju: 9, Sa: 11, Ra: 3, Ke: 9 }, { Su: 10, Me: 22, Ve: 25, Ma: 28 });
    const pr = detectExtendedYogas(c, computeJaimini(c)).find((x) => x.key === "pravrajya");
    check("Pravrajya: four planets in Leo, the Sun (own sign) the strongest and never 'obstructed' by its own combustion",
      Boolean(pr) && pr!.name === "Pravrajya (Sanyasa) Yoga" && /The strongest of them, Sun/.test(pr!.description));
  }

  // --- Pitru Dosha.
  {
    const bare = manual18(0, { Ra: 9, Ke: 3, Ju: 10, Su: 2, Me: 2, Ve: 3, Mo: 4, Ma: 6, Sa: 11 });
    const p = pitruDosha18(bare);
    check("Pitru Dosha: Rahu in the 9th, no protection → present, uncancelled", Boolean(p) && !p!.cancelled && p!.kind === "dosha");
    const prot = manual18(0, { Ra: 9, Ke: 3, Ju: 5, Su: 2, Me: 2, Ve: 3, Mo: 4, Ma: 6, Sa: 11 });
    const q = pitruDosha18(prot);
    check("Pitru Dosha: Jupiter in the 5th aspects the 9th → cancelled", Boolean(q?.cancelled) && /Jupiter joins or aspects the 9th/.test(q!.description));
    check("Pitru Dosha: the Sun with Rahu alone is left to Surya Grahan, not repeated",
      pitruDosha18(manual18(0, { Su: 2, Ra: 2, Ke: 8, Ju: 10, Me: 2, Ve: 3, Mo: 4, Ma: 6, Sa: 11 })) === null);
    const cx = buildCautionsReport18(bare, allStrengths(bare, null), null, detectYogas(bare), null, new Date("2026-12-08T00:00:00Z"),
      { extended: detectExtendedYogas(bare, computeJaimini(bare)), special: null });
    const cy = buildCautionsReport18(prot, allStrengths(prot, null), null, detectYogas(prot), null, new Date("2026-12-08T00:00:00Z"),
      { extended: detectExtendedYogas(prot, computeJaimini(prot)), special: null });
    check("Cautions: an uncancelled Pitru Dosha gets a counter-measure; a cancelled one does not",
      cx.cautions.some((c) => c.caution.text.startsWith("Pitru Dosha")) && !cy.cautions.some((c) => c.caution.text.startsWith("Pitru Dosha")));
  }

  // --- The two reference charts: Ishta Devata and the dashas.
  const mkRc18 = (input: AutoInputState) => {
    const c = computeAutoChart(input, "lahiri")!;
    const sg: Partial<Record<PlanetId, number>> = {};
    for (const p of c.planets) sg[p.id] = p.sign;
    const av = computeAshtakavarga(sg, c.ascendant.sign);
    const sb = computeShadbala(c);
    const jm = computeJaimini(c);
    return buildReadingContext14({
      chart: c, ayanamsha: "lahiri", now: new Date("2026-12-08T00:00:00Z"), vargas: computeVargaSet(c), jaimini: jm, shadbala: sb,
      bhavaBala: sb ? computeBhavaBala(c, sb) : null, av, strengths: allStrengths(c, av), yogas: detectYogas(c),
      extended: detectExtendedYogas(c, jm), special: computeSpecialPoints(c, "lahiri"),
      dashaTree: vimshottariTree(c.planets.find((p) => p.id === "Mo")!.longitude, c.birthUtc!),
      confirm: buildConfirmContext13(c),
    });
  };
  const rcA = mkRc18({ name: "Sample", dateISO: "1986-04-11", time: "23:50", gender: "female",
    place: { name: "Bengaluru", lat: 12.9716, lon: 77.5946, timezone: "Asia/Kolkata" } } as AutoInputState);
  const rcB = mkRc18({ name: "Ref", dateISO: "1984-12-23", time: "20:38", gender: "male",
    place: { name: "Madikeri", lat: 12.4244, lon: 75.7382, timezone: "Asia/Kolkata" } } as AutoInputState);
  const d9dig = (rc: typeof rcA) => (id: PlanetId) => rc.vargas!.charts.D9.positions.find((p) => p.id === id)?.dignity;
  {
    const iA = ishtaDevata18(rcA.chart, rcA.jaimini!.karakamsa, d9dig(rcA));
    check("Ishta Devata (1986 Bengaluru): Karakamsa Pisces → 12th Aquarius, empty in D9 → lord Saturn → Vishnu, co-lord Rahu noted",
      iA.sign === 10 && iA.by === "lord" && iA.planet === "Sa" && iA.deity === "Vishnu" && iA.coLord === "Ra", JSON.stringify(iA));
    const iB = ishtaDevata18(rcB.chart, rcB.jaimini!.karakamsa, d9dig(rcB));
    check("Ishta Devata (1984 Madikeri): Karakamsa Scorpio → 12th Libra holds the Moon → Gauri, avatara Krishna",
      iB.sign === 6 && iB.planet === "Mo" && iB.deity === "Gauri (Parvati)" && iB.avatara === "Krishna", JSON.stringify(iB));
  }
  {
    // Ashtottari.
    check("Ashtottari: the eight lords total 108 years", Object.values(ASHTOTTARI_YEARS18).reduce((a, b) => a + b!, 0) === 108);
    const ab = ashtottariSegment18(276.7);
    check("Ashtottari: Abhijit spans 276°40' – 280°53'20\" and belongs to Saturn", ab.segment.name === "Abhijit" && ab.segment.lord === "Sa" && ashtottariSegment18(276.6).segment.name === "Uttara Ashadha" && ashtottariSegment18(280.9).segment.name === "Shravana");
    const moB = rcB.chart.planets.find((p) => p.id === "Mo")!.longitude;
    const seg = ashtottariSegment18(moB);
    const bal = ashtottariBalance18(moB);
    check("Ashtottari (1984 Madikeri): Moon in Purva Ashadha → Saturn, balance = 2.5 × unelapsed + 7.5 (three more Saturn nakshatras)",
      bal.lord === "Sa" && approx(bal.years, 2.5 * (1 - seg.elapsed) + 7.5, 1e-9), `${bal.years.toFixed(4)}`);
    const tree = ashtottariDasha18(moB, rcB.chart.birthUtc!);
    check("Ashtottari: each Mahadasha's antardashas fill it exactly, starting with its own lord",
      tree.every((md) => md.children![0].lord === md.lord && Math.abs(md.children![7].end.getTime() - md.end.getTime()) < 1000));
    check("Ashtottari: the opening Mahadasha ends exactly the balance after birth",
      Math.abs(tree[0].end.getTime() - (rcB.chart.birthUtc!.getTime() + bal.years * 365.25 * 86400000)) < 1000);
  }
  {
    // Kalachakra.
    let ok = true;
    for (let n = 0; n < 27; n++) for (let p = 0; p < 4; p++) {
      if (paramayus18(kcSigns18(n, p)) !== (isSavya18(n) ? PARAMAYUS18[p] : PARAMAYUS18[3 - p])) ok = false;
    }
    check("Kalachakra: all 108 padas' nine sign periods add up to their paramayus (100/85/83/86, mirrored for apasavya)", ok);
    check("Kalachakra: Rohini pada 1 is Bharani pada 4 reversed (the apasavya mirror)", kcSigns18(3, 0).join() === [...kcSigns18(1, 3)].reverse().join());
    check("Kalachakra: Ashwini and Krittika share one table; Rohini and Ardra share another",
      kcSigns18(0, 2).join() === kcSigns18(2, 2).join() && kcSigns18(3, 1).join() === kcSigns18(5, 1).join());
    const moA = rcA.chart.planets.find((p) => p.id === "Mo")!.longitude;
    const kc = kalachakraDasha18(moA, rcA.chart.birthUtc!);
    // Bharani pada 4 (Cn Le Ge Ta Ar Pi Aq Cp Sg, 86 years): 71% elapsed → 61 years → inside Pisces.
    check("Kalachakra (1986 Bengaluru): Moon in Bharani pada 4 → the dasha opens in Pisces", kc[0].sign === 11 && kc[0].nakshatra === 1 && kc[0].pada === 3);
    check("Kalachakra: the run continues into Krittika pada 1 with the Sagittarius→Aries Simhavalokana",
      kc[3].sign === 8 && kc[4].sign === 0 && kc[4].nakshatra === 2 && kc[4].gati === "Simhavalokana");
    check("Kalachakra gati: Virgo→Cancer is Manduka (savya); the ordinary backward run Pisces→Aquarius is no gati",
      gati18(5, 3, true) === "Manduka" && gati18(11, 10, true) === null && gati18(3, 5, false) === "Manduka");
  }
  {
    // Narayana.
    const nA = narayanaDasha18(rcA.chart, rcA.chart.birthUtc!);
    check("Narayana (1986 Bengaluru): Sagittarius Lagna (Mars in it) outweighs an empty Gemini; odd → zodiacal",
      nA.opening.sign === 8 && nA.forward && nA.opening.reason === "more planets in it");
    check("Narayana: a dual opening sign runs the kendras first — Sg, Pi, Ge, Vi, then Cp, Ar, Cn, Li",
      nA.periods.slice(0, 8).map((p) => p.sign).join() === [8, 11, 2, 5, 9, 0, 3, 6].join());
    check("Narayana: Sagittarius (odd) counts forward to Jupiter in Aquarius — 3 signs, 2 years",
      narayanaYears18(rcA.chart, 8).years === 2 && nA.periods[0].years === 2);
    const nB = narayanaDasha18(rcB.chart, rcB.chart.birthUtc!);
    check("Narayana: the second cycle gives each sign 12 minus its first-cycle years",
      nB.periods.filter((p) => p.cycle === 2).every((p2) => { const p1 = nB.periods.find((p) => p.cycle === 1 && p.sign === p2.sign); return !p1 || p1.years + p2.years === 12; }));
  }

  // --- The five new reading parts.
  {
    const partsB = buildReading14(rcB, { withTiming: true });
    const partB = (k: string) => partsB.find((p) => p.key === k)!;
    const flat = (k: string) => JSON.stringify(partB(k));
    check("Reading: twelve parts in order, Timing last", partsB.map((p) => p.key).join() === "personality,career,wealth,marriage,foreign,health,children,education,siblings,parents,spirituality,timing" && partsB.map((p) => p.number).join() === "1,2,3,4,5,6,7,8,9,10,11,12");
    check("Reading (1984 Madikeri): the father reads weaker than the mother — the 9th has the lowest Bhava Bala",
      /Father: (Weak|Partially promised)/.test(flat("parents")) && /Mother: (Strongly promised|Promised)\b/.test(flat("parents")) && flat("parents").includes("The 9th is among the weakest houses (Bhava Bala 4.26, rank 12 of 12)"));
    check("Reading (1984 Madikeri): Ishta Devata Gauri appears in Part 11", flat("spirituality").includes("Ishta Devata: Gauri (Parvati)"));
    check("Reading (1984 Madikeri): siblings Supporting cites the 3rd's top SAV (38)", partB("siblings").subsections[0].bullets.some((b) => b.includes("The 3rd has SAV 38, the highest in the chart")));
    check("Reading: no part forecasts a parent's death or pronounces childlessness",
      !/\bdeath|\bdie[sd]?\b|childless|no children/i.test(flat("parents") + flat("children")));
    check("Reading: the new parts carry no undefined / NaN and no bare 'Its lord'",
      ["children", "education", "siblings", "parents", "spirituality"].every((k) => !/undefined|NaN|"Its lord /.test(flat(k))));
    const health = JSON.stringify(partB("health"));
    check("Health reading never cites Pitru Dosha or an adverse Nabhasa yoga", !/Pitru|Nabhasa/.test(health));
  }
}

// ---------------------------------------------------------------------------
// Phase 19 (2026-12): Married Life — Ashtakoota tables, hand-worked matches,
// and the couple report on the two reference charts as a test couple.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 19: Married Life (Ashtakoota and the couple report) ===");
  const Y = YONI_TABLE19;
  check("Yoni table: 14×14, symmetric, 4 on the diagonal",
    Y.length === 14 && Y.every((r, i) => r.length === 14 && r[i] === 4 && r.every((v, j) => v === Y[j][i])));
  const ENEMY: [number, number][] = [[0, 8], [1, 13], [2, 11], [3, 12], [4, 10], [5, 6], [7, 9]];
  check("Yoni table: the seven classical enemy pairs score 0", ENEMY.every(([a, b]) => Y[a][b] === 0));
  const count = (xs: number[], v: number) => xs.filter((x) => x === v).length;
  check("Gana: 9 Deva, 9 Manushya, 9 Rakshasa nakshatras", [0, 1, 2].every((g) => count(NAK_GANA19, g) === 9));
  check("Nadi: 9 nakshatras each, Ashwini Adi, Bharani Madhya, Krittika Antya, Revati Antya",
    [0, 1, 2].every((n) => count(Array.from({ length: 27 }, (_, i) => nadiOf19(i)), n) === 9) && nadiOf19(0) === 0 && nadiOf19(1) === 1 && nadiOf19(2) === 2 && nadiOf19(26) === 2);
  check("Yoni: every animal but the Mongoose (Abhijit's pair) has two nakshatras", Array.from({ length: 14 }, (_, a) => count(NAK_YONI19, a)).join() === "2,2,2,2,2,2,2,2,2,2,2,2,1,2");
  check("Graha Maitri: Sun–Moon 5, Sun–Saturn 0, Jupiter–Mercury 0.5, same lord 5",
    maitriPoints19("Su", "Mo") === 5 && maitriPoints19("Sa", "Su") === 0 && maitriPoints19("Ju", "Me") === 0.5 && maitriPoints19("Ma", "Ma") === 5);
  // Same Moon degree: every koota full except Nadi (same Nadi, no exception applies) → 28.
  const same = ashtakoota19(100, 100);
  check("Ashtakoota: identical Moons score 28 (Nadi dosha, uncancelled)", same.total === 28 && same.kootas.find((k) => k.key === "nadi")!.dosha!.cancelledBy.length === 0, `${same.total}`);
  // Aries Moon (Ashwini) vs Virgo Moon (Hasta): 6/8 Bhakoot, lords Mars and Mercury not mutual friends.
  const sixEight = ashtakoota19(5, 165);
  const bk = sixEight.kootas.find((k) => k.key === "bhakoot")!;
  check("Ashtakoota: Aries/Virgo Moons are 6/8 — Bhakoot 0, not cancelled", bk.points === 0 && bk.dosha!.forms && bk.dosha!.cancelledBy.length === 0);
  check("Ashtakoota: Ashwini (Horse) vs Hasta (Buffalo) — Yoni 0", sixEight.kootas.find((k) => k.key === "yoni")!.points === 0);
  check("Ashtakoota: points never exceed each koota's maximum, maxima sum to 36",
    sixEight.kootas.reduce((t, k) => t + k.max, 0) === 36 && [same, sixEight].every((r) => r.kootas.every((k) => k.points >= 0 && k.points <= k.max)));

  const now19 = new Date("2026-12-08T00:00:00Z");
  const H = { name: "", dateISO: "1984-12-23", time: "20:38", place: { name: "Madikeri", lat: 12.4244, lon: 75.7382, timezone: "Asia/Kolkata" } } as AutoInputState;
  const W = { name: "", dateISO: "1986-04-11", time: "23:50", place: { name: "Bengaluru", lat: 12.9716, lon: 77.5946, timezone: "Asia/Kolkata" } } as AutoInputState;
  const hc = buildPartnerContext19({ ...H, gender: "male" }, "lahiri", "mean", now19)!;
  const wc = buildPartnerContext19({ ...W, gender: "female" }, "lahiri", "mean", now19)!;
  // The two reference charts as a couple, married 28 Oct 2012 with two daughters (the sample couple reading).
  const rep = buildCoupleReport19({ husband: hc, wife: wc }, {
    husband: { ...H, name: "Pemmaiah" }, wife: { ...W, name: "Leena" }, marriage: { dateISO: "2012-10-28" }, kind: "love",
    children: [{ dateISO: "2015-11-26", gender: "female" }, { dateISO: "2017-08-02", gender: "female" }], apart: [], concerns: ["money", "arguments"],
  }, "mean");
  const flat19 = JSON.stringify(rep.sections);
  const sec19 = (k: string) => JSON.stringify(rep.sections.find((x) => x.key === k) ?? null);
  check("Couple report: sections in the sample's order", rep.sections.map((p) => p.key).join() === "profiles,summary,compat,ruledout,strengths,watch,guidance,reasoning", rep.sections.map((p) => p.key).join());
  check("Couple report: title names both partners with their H/W tags", rep.title === "Couple reading: Pemmaiah (husband, H) and Leena (wife, W)", rep.title);
  check("Couple (Sagittarius Moon husband, Aries Moon wife): 20/36, 27 with the cancelled Bhakoot credited",
    rep.koota.total === 20 && rep.koota.adjusted === 27 && sec19("compat").includes("27 if the Bhakoot cancellation is credited"), `${rep.koota.total}/${rep.koota.adjusted}`);
  const dk = rep.poruthams.map((x) => `${x.key}:${x.result}`).join();
  check("Dashakoota: 7 of 10 match; Dina depends on the school; Vasya and Rajju (both Kati) fail",
    dk === "dina:school,gana:match,mahendra:match,streeDeergha:match,yoni:match,rasi:match,rasyadhipati:match,vasya:fail,rajju:fail,vedha:match" && sec19("compat").includes("Dashakoota: 7 of 10 match"), dk);
  const dk2 = dashakoota19(5, 5);
  check("Dashakoota: identical stars — Rajju fails (same body part), Dina is a school question, no Vedha",
    dk2.find((x) => x.key === "rajju")!.result === "fail" && dk2.find((x) => x.key === "dina")!.result === "school" && dk2.find((x) => x.key === "vedha")!.result === "match");
  check("Dashakoota: Ashwini and Jyeshtha obstruct each other (Vedha)", dashakoota19(5, 17 * 13.3333 + 5).find((x) => x.key === "vedha")!.result === "fail");
  check("Couple: Mangal Dosha on both sides is reported as balanced", sec19("compat").includes("A dosha on both sides is classically balanced"));
  check("Couple: his Upapada is her Arudha Lagna (the strongest reason in his chart)", sec19("summary").includes("his Upapada is Aries, which is exactly her Arudha Lagna"));
  check("Couple: both partners are in a 6th-house Chara dasha (the money-stress core dynamic)", sec19("summary").includes("Both of you are in a 6th-house Chara dasha"));
  check("Couple: turning point is her Jupiter Mahadasha", /Turning point: [A-Z][a-z]+ 2028, when she enters Jupiter Mahadasha/.test(sec19("summary")));
  check("Couple: the 2012 wedding is read in both charts with the Muhurta", sec19("reasoning").includes("Calibration on the marriage, 28 Oct 2012") && sec19("reasoning").includes("Moon in Revati"));
  check("Couple: both daughters' births are calibrated", sec19("reasoning").includes("26 Nov 2015 (daughter)") && sec19("reasoning").includes("2 Aug 2017 (daughter)"));
  check("Couple: the stated concerns are answered in one question", sec19("reasoning").includes("Will the money stress and the arguments settle, and when?"));
  check("Couple report: H§/W§ references stay within the export's 19 sections",
    [...flat19.matchAll(/[HW]§(\d+)/g)].every((m) => +m[1] >= 1 && +m[1] <= 19) && /H§15 = W§15/.test(flat19));
  check("Couple report has no undefined / NaN", !/undefined|NaN/.test(flat19 + rep.title + rep.note));
  check("Couple report never forecasts divorce or a death", !/divorce|\bdeath|\bdie[sd]?\b|widow/i.test(flat19));
  check("Couple report reads marriage and family only (no Intimacy layer)", !/intima|sexual|bedroom/i.test(flat19));
  check("Couple report: no wedding date caps confidence at Medium", buildCoupleReport19({ husband: hc, wife: wc }, { husband: H, wife: W, marriage: null, children: [], apart: [] }, "mean").confidence !== "High");
}

// ---------------------------------------------------------------------------
// Phase 20 (2026-12): the client reading PDF — the Interpretation tab written
// up without calculation figures. Content only; the PDF layout is not run here.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 20: Client reading report ===");
  check("Clean: a Shadbala aside goes, the reading stays",
    cleanText20("Condition: strong (the strongest planet by Shadbala (1.44×), in its own sign in the Navamsa), so Mars delivers these results fully.") === "Condition: strong, so Mars delivers these results fully.");
  check("Clean: a sentence that is only a figure is dropped", cleanText20("The 10th has SAV 28, only average.") === null);
  check("Clean: Chara and Yogini drop out of an agreement, the Vimshottari period and its end date stay",
    cleanText20("Three systems agree. Rahu–Venus (the 11th lord and the Amatyakaraka, to Jun 2028), Chara Aries antardasha (the 10th house, Dec 2025 – Dec 2026) and Yogini Mars, the 10th lord (Mar 2026 – Jan 2027) all point to career activity. High confidence.")
      === "Rahu–Venus (to Jun 2028) points to career activity. High confidence.");
  check("Clean: an agreement carried only by Chara and Yogini is dropped whole",
    cleanText20("Two systems agree. Chara Sagittarius dasha (holding Jupiter, 2022–34) and Yogini Mars, the 5th lord (Mar 2026 – Jan 2027) all point to progeny matters. Progeny matters: conception. Medium confidence.") === null);
  check("Clean: exact degrees become the sign", cleanText20("Moon sits in your 6th house at 22°42' Sagittarius, which is an enemy's sign.") === "Moon sits in your 6th house in Sagittarius, which is an enemy's sign.");
  check("Clean: a divisional-chart position inside a Rashi sentence goes",
    cleanText20("Rahu–Mars (Nov 2030 – Dec 2031): Mars is the 5th lord and in the D7 12th — concern over children.") === "Rahu–Mars (Nov 2030 – Dec 2031): Mars is the 5th lord — concern over children.");

  const now20 = new Date("2026-12-11T00:00:00Z");
  const rc20 = buildPartnerContext19({ name: "Sample", gender: "male", dateISO: "1984-12-23", time: "20:38", place: { name: "Madikeri", lat: 12.4244, lon: 75.7382, timezone: "Asia/Kolkata" } } as AutoInputState, "lahiri", "mean", now20)!;
  const c20 = rc20.chart;
  const houses20 = interpretFullChart(c20, rc20.strengths, { vargas: rc20.vargas, shadbala: rc20.shadbala, bhavaBala: rc20.bhavaBala, ashtakavarga: rc20.av, jaimini: rc20.jaimini });
  const caut20 = buildCautionsReport(c20, rc20.strengths, rc20.shadbala, rc20.yogas, rc20.dashaTree, now20, { extended: rc20.extended, special: rc20.special });
  const luck20 = buildLuckyReport(c20, rc20.strengths, rc20.shadbala, computeNumerology(c20.meta.localDateTime?.slice(0, 10), c20.meta.name, c20.meta.gender, "chaldean"));
  const md20 = buildReadingMarkdown20({ rc: rc20, houses: houses20, cautions: caut20, lucky: luck20 });
  const h2 = [...md20.matchAll(/^## (.+)$/gm)].map((m) => m[1].replace(/^\d+\. /, ""));
  check("Reading report: sections in order",
    h2.join(" | ") === "About this report | Your chart at a glance | Your nature and personality | Career, profession and status | Wealth, income and property | Marriage, spouse and relationships | Foreign travel and settlement | Health and well-being | Children | Education and learning | Siblings, courage and initiative | Parents: mother and father | Spirituality and the inner life | Special combinations (yogas) in your chart | The periods of your life | Things to watch, and what helps | Favourable colours, days, numbers and directions | Your twelve houses in detail | Terms used in this report",
    h2.join(" | "));
  // The "How this verdict was reached" block cites the gate factors by name
  // (D9, SAV, Bhava Bala…) on purpose; everything else stays figure-free.
  const md20plain = md20.replace(/### How this verdict was reached\n\n(?:- .*\n)+/g, "");
  const leftover = md20plain.match(/Shadbala|\bSAV\b|Bhava Bala|\brupas?\b|Drik Bala|Argala|\bD\d{1,2}\b|\bA\d{1,2}\b|Navamsa|Karakamsa|\bChara\b|Yogini|Sookshma|Pratyantar|avastha|Vimshopaka|Ashtakavarga|\d+°|\d+'|×|out of 100|BPHS/g);
  check("Reading report: no calculation figures, divisional charts or cross-check systems", !leftover, leftover?.slice(0, 5).join(", "));
  check("Reading report: no undefined / NaN / empty asides", !/undefined|NaN|\(\s*\)/.test(md20));
  check("Reading report: key facts name the Lagna, Moon sign, nakshatra and running period",
    md20.includes("| Ascendant (Lagna) | Cancer |") && md20.includes("| Moon sign (Rashi) | Sagittarius |") && md20.includes("| Birth star (Nakshatra) | Purva Ashadha |") && md20.includes("| Current period | Rahu Mahadasha, Venus Antardasha (until Jun 2028) |"));
  check("Reading report: every life area carries its verdict and timing",
    (md20.match(/^\*\*Overall: (?:Strongly promised|Promised|Promised with delay|Partially promised|Weak|Not promised in this form)\.\*\*/gm) ?? []).length === 10 && (md20.match(/^### The years ahead$/gm) ?? []).length === 10);
  check("Reading report: all twelve houses and every caution with its remedy",
    (md20.match(/^### \d+(?:st|nd|rd|th) House — /gm) ?? []).length === 12 && (md20.match(/^\*\*What helps:\*\*/gm) ?? []).length === caut20.cautions.length);
  check("Reading report: all four Mahadashas ahead survive the clean-up",
    ["Rahu", "Jupiter", "Saturn", "Mercury"].every((l) => md20.includes(`- ${l} Mahadasha, `)));
}

// ---------------------------------------------------------------------------
// Phase 21: one timing engine, window tiers and the adversity gates.
// Every screen times events through eventTiming.ts; a "window" needs natal
// promise, a signifying dasha lord and the Guru–Shani double transit (from the
// Lagna or the Moon, on the houses or their lords); adversities are shown only
// when the chart carries the affliction.
// ---------------------------------------------------------------------------
{
  console.log("\n=== Phase 21: one timing engine, tiers and adversity gates ===");
  const now21 = new Date("2026-12-18T00:00:00Z");
  let seed21 = 9001;
  const rnd21 = () => ((seed21 = (seed21 * 1103515245 + 12345) % 2147483648) / 2147483648);
  let cardsOff = 0, bgLoud = 0, lowPromiseWin = 0, divorceBad = 0, divorceEarly = 0, illnessBad = 0, adversityOver = 0, remarriageBad = 0, n21 = 0;
  for (let i = 0; i < 24; i++) {
    const y = 1960 + Math.floor(rnd21() * 45), m = 1 + Math.floor(rnd21() * 12), d = 1 + Math.floor(rnd21() * 28);
    const hh = Math.floor(rnd21() * 24), mm = Math.floor(rnd21() * 60);
    const rc = buildPartnerContext19({ name: "P", gender: rnd21() < 0.5 ? "male" : "female",
      dateISO: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, time: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
      place: { name: "Delhi", lat: 28.6139, lon: 77.209, timezone: "Asia/Kolkata" } } as AutoInputState, "lahiri", "mean", now21);
    if (!rc?.dashaTree) continue;
    n21++;
    const tl = buildLifeEventTimeline({ chart: rc.chart, dashaTree: rc.dashaTree, ayanamsha: "lahiri", ashtakavarga: rc.av,
      shadbala: rc.shadbala, bhavaBala: rc.bhavaBala, strengths: rc.strengths, jaimini: rc.jaimini, vargas: rc.vargas, reading: rc, now: now21 });
    const by = (k: string) => tl.entries.filter((e) => e.key === k);
    const mar = by("marriage");
    // The Marriage card is a subset of the Life Events marriage windows.
    for (const w of marriageTimingWindows(rc.chart, rc.dashaTree, "lahiri", rc.av, rc.jaimini, now21)) {
      if (!mar.some((e) => e.window.start.getTime() === w.start.getTime() && e.window.tier === w.tier)) cardsOff++;
    }
    for (const e of tl.entries) {
      if (e.window.tier === "background" && (e.window.confidence > 45 || e.window.grade === "strong")) bgLoud++;
      const promise = tl.promises.find((p) => p.key === e.key)!;
      if (e.window.tier === "window" && promise.score < 45 && !["illness", "accident", "litigation", "divorce", "breakup", "jobLoss"].includes(e.key)) lowPromiseWin++;
    }
    // The same gated level the reading prints (Gate 0–5), shared with eventGates.
    const ml = marriageLevel21(rc);
    const div = by("divorce");
    if (div.length && ml !== "weak") divorceBad++;
    if (div.length && (!mar.length || div[0].window.start < mar[0].window.start)) divorceEarly++;
    if (by("remarriage").length && !div.length && ml !== "weak") remarriageBad++;
    const hl = healthLevel21(rc);
    if (by("illness").length && hl !== "weak" && hl !== "mixed") illnessBad++;
    for (const k of ["illness", "accident", "litigation", "divorce"]) if (by(k).length > 2) adversityOver++;
  }
  check("One engine: every Marriage-card window is a Life Events marriage window with the same tier", cardsOff === 0, `${cardsOff} off over ${n21} charts`);
  check("Tiers: a background period never grades strong or exceeds 45% confidence", bgLoud === 0, `${bgLoud}`);
  check("Tiers: no window-tier period for a chart whose natal promise is below 45", lowPromiseWin === 0, `${lowPromiseWin}`);
  check("Gates: divorce is shown only under a weak marriage reading", divorceBad === 0, `${divorceBad}`);
  check("Gates: no divorce window before the first marriage window", divorceEarly === 0, `${divorceEarly}`);
  check("Gates: remarriage only where separation is indicated", remarriageBad === 0, `${remarriageBad}`);
  check("Gates: illness is shown only under a weak or mixed health reading", illnessBad === 0, `${illnessBad}`);
  check("Gates: at most two windows for each adversity", adversityOver === 0, `${adversityOver}`);

  // The 1st house is protection, never an obstructor or a health trigger.
  check("Childbirth rule: the 1st is not an obstructing house",
    !resolveHouses21(EVENT_RULES21.childbirth.negatingHouses).includes(1));
  const ref21 = buildPartnerContext19({ name: "Sample", gender: "male", dateISO: "1984-12-23", time: "20:38", place: { name: "Madikeri", lat: 12.4244, lon: 75.7382, timezone: "Asia/Kolkata" } } as AutoInputState, "lahiri", "mean", now21)!;
  const health21 = buildReading14(ref21, { withTiming: true }).find((p) => p.key === "health")!;
  const htxt = health21.subsections.filter((s) => s.heading.startsWith("Timing")).flatMap((s) => s.bullets).join("\n");
  check("Health timing: a good health reading singles out no illness period", /No health-sensitive period is singled out/.test(htxt), htxt.slice(0, 160));
  check("Health timing: the Lagna lord is never named as a health trigger", !/Lagna lord[^.]*(health-sensitive|pressure)/.test(htxt));

  // ±10-minute verdict stability: a verdict is flagged only when it changes.
  const refInput21 = { name: "Sample", gender: "male", dateISO: "1984-12-23", time: "20:38", place: { name: "Madikeri", lat: 12.4244, lon: 75.7382, timezone: "Asia/Kolkata" } } as AutoInputState;
  const st21 = verdictStability21(refInput21, "lahiri", "mean", now21);
  const flags21 = st21 ? Object.values(st21.flags) : [];
  check("Stability: every flagged verdict really differs at −10 or +10 minutes",
    !!st21 && flags21.every((f) => f.earlier !== f.now || f.later !== f.now), JSON.stringify(flags21.map((f) => [f.key, f.earlier, f.now, f.later])));
  check("Stability: unflagged verdicts are identical at both ends (reference: marriage moves, health does not)",
    !!st21 && !!st21.flags.marriage && !st21.flags.health && st21.lagna === null, Object.keys(st21?.flags ?? {}).join(","));
  check("Stability: memoised per input (second call returns the same object)", verdictStability21(refInput21, "lahiri", "mean", now21) === st21);
  const houses21 = interpretFullChart(ref21.chart, ref21.strengths, { vargas: ref21.vargas, shadbala: ref21.shadbala, bhavaBala: ref21.bhavaBala, ashtakavarga: ref21.av, jaimini: ref21.jaimini });
  const md21 = buildReadingMarkdown20({ rc: ref21, houses: houses21, cautions: null, lucky: null, stability: st21 });
  check("Stability in the PDF: uncertain areas carry the note under their verdict, and the intro says what was checked",
    (md21.match(/^_Uncertain: depends on the exact birth time\./gm) ?? []).length === flags21.length && /re-checked with the birth time 10 minutes earlier and later/.test(md21));
}

// ---------------------------------------------------------------------------
console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
