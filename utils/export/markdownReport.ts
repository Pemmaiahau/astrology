import { aspectedSigns, drishtiOnSign } from "@/utils/astrology/aspects";
import { AYANAMSHA_LABELS } from "@/utils/astrology/ayanamsha";
import {
  AV_PLANETS,
  GRAHA_GUNAKARA,
  RASHI_GUNAKARA,
  computeAshtakavargaReductions,
  type AshtakavargaResult,
} from "@/utils/astrology/ashtakavarga";
import {
  NAKSHATRAS,
  NAKSHATRA_LORDS,
  PLANETS,
  PLANET_NAMES,
  PLANET_SANSKRIT,
  SIGNS,
  SIGNS_SANSKRIT,
  SIGN_LORDS,
  SHADBALA_PLANETS,
  type PlanetId7,
} from "@/utils/astrology/constants";
import {
  computeDayParts,
  computeLimbTimings,
  nightKaalas,
  type DayParts,
  type TimeSpan,
} from "@/utils/astrology/dayParts";
import {
  CHARA_KARAKA_NAMES,
  ishtaDevata,
  type CharaKarakaId,
  type JaiminiInfo,
} from "@/utils/astrology/jaimini";
import { ashtottariApplicability, ashtottariDasha } from "@/utils/astrology/ashtottari";
import { kalachakraDasha } from "@/utils/astrology/kalachakra";
import { narayanaDasha } from "@/utils/astrology/narayana";
import { isDayBirth } from "@/utils/astrology/shadbala";
import { norm360, separation } from "@/utils/astrology/math";
import { naturalRelation, temporalRelation, DIGNITY_LABELS } from "@/utils/astrology/states";
import { activeDashaAt, type ActiveDasha } from "@/utils/astrology/dasha";
import type { BhavaBala, ShadbalaSet } from "@/utils/astrology/shadbala";
import {
  VARGA_IDS,
  VARGA_NAMES,
  VARGA_SIGNIFICATIONS,
  houseInVarga,
  type VargaId,
  type VargaSet,
} from "@/utils/astrology/varga";
import type {
  AyanamshaId,
  ChartData,
  DashaPeriod,
  NodeMode,
  PlanetId,
  TransitInfo,
  YogaFinding,
} from "@/utils/astrology/types";
import { FUNCTIONAL_ROLES, marakasFor, marakaPlanets, badhakaFor } from "@/data/interpretations/lordships";
import { checkMangalDosha } from "@/data/interpretations/marriage";
import { traitOf } from "@/data/interpretations/nakshatraTraits";
import type { SpeculationReport } from "@/data/interpretations/speculation";
import type { IntimacyReport } from "@/data/interpretations/intimacy";
import { rashiDrishti } from "@/utils/astrology/jaimini";
import { shashtiamsaDeity } from "@/utils/astrology/varga";
import { ordinal } from "@/utils/astrology/format";
import type { ExpertLayers } from "./expertLayers";

/**
 * The whole chart as one Markdown document, for handing to an AI assistant.
 *
 * Everything here is a *rendering* of values computed elsewhere — this module
 * runs no astronomy of its own beyond the two panchang day-part calls, which
 * the Panchang tab makes the same way at render time. Most sections render the
 * same values the app shows on screen. The `expert` layers (Sookshma, Yogini
 * and Chara dasha, special points, the extended yoga/dosha set, the full
 * gochara table) are computed by `expertLayers.ts` at download time and are
 * export-only; they are engine outputs all the same, never computed here.
 *
 * The document is deliberately tables-only: no interpretive prose blocks, no
 * paragraph readings. A model consuming it should get positions, strengths,
 * periods and detected combinations as data, and be left to do the reading.
 * Where a computed row carries a one-line label (a yoga's description, an
 * axis's reading) that line stays, because dropping it would leave a bare
 * score with nothing saying what was scored.
 *
 * Sections degrade individually. A manual chart with no birth anchor has no
 * dasha, no Shadbala and no day parts; each of those sections then states what
 * was missing rather than being silently absent, so a reader can tell an
 * unavailable section from an empty one.
 */

export interface MarkdownReportInput {
  chart: ChartData;
  ayanamsha: AyanamshaId;
  nodeMode: NodeMode;
  dashaTree: DashaPeriod[] | null;
  activeDasha: ActiveDasha | null;
  transits: TransitInfo[] | null;
  sadeSati: "rising" | "peak" | "setting" | null;
  ashtakavarga: AshtakavargaResult | null;
  yogas: YogaFinding[];
  vargas: VargaSet | null;
  jaimini: JaiminiInfo | null;
  shadbala: ShadbalaSet | null;
  bhavaBala: BhavaBala[] | null;
  /** Built by the caller only when the advanced gate is open; null otherwise. */
  speculation: SpeculationReport | null;
  intimacy: IntimacyReport | null;
  /** Export-only expert layers; omitted sections say so when absent. */
  expert?: ExpertLayers | null;
  generatedAt: Date;
}

// ---------------------------------------------------------------------------
// Formatting primitives
// ---------------------------------------------------------------------------

const DASH = "—";

/**
 * Degrees as D°MM'SS". Arcminutes and seconds are truncated rather than
 * rounded, for the same reason `math.fmtDeg` truncates: every value passed here
 * is a degree-in-sign, and rounding 29°59'59.6" up would print an impossible
 * 30°00'00" inside a sign, contradicting the sign printed beside it.
 */
function fmtDMS(deg: number): string {
  const d = Math.floor(deg);
  const restMin = (deg - d) * 60 + 1e-9;
  const m = Math.min(59, Math.floor(restMin));
  const s = Math.min(59, Math.floor((restMin - m) * 60));
  return `${d}°${String(m).padStart(2, "0")}'${String(s).padStart(2, "0")}"`;
}

/** Absolute sidereal longitude plus its degree-in-sign, e.g. 103°44'22" (13°44'22" Cancer). */
function fmtAbsolute(longitude: number): string {
  const lon = norm360(longitude);
  return `${fmtDMS(lon)} (${fmtDMS(lon % 30)} ${SIGNS[Math.floor(lon / 30)]})`;
}

/** Cell text: pipes escaped and newlines flattened, so no value can break the table. */
function cell(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === "") return DASH;
  return String(v).replace(/\r?\n+/g, " ").replace(/\|/g, "\\|").trim();
}

function table(headers: string[], rows: (string | number | null | undefined)[][]): string[] {
  if (rows.length === 0) return ["_None._", ""];
  return [
    `| ${headers.join(" | ")} |`,
    `|${headers.map(() => "---").join("|")}|`,
    ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`),
    "",
  ];
}

function heading(level: number, text: string): string[] {
  return [`${"#".repeat(level)} ${text}`, ""];
}

/** Date as YYYY-MM-DD in UTC — stable, sortable, and timezone-argument-free. */
function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** UTC date and minute — Sookshma periods last days, so the date alone is too coarse. */
function isoDateTime(d: Date): string {
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

const YEAR_MS = 365.25 * 86400000;

/** Fractional years as "Ny Nm Nd" on 365.25-day years and 30.4375-day months. */
function fmtYMD(years: number): string {
  const totalDays = Math.max(0, years * 365.25);
  const y = Math.floor(totalDays / 365.25);
  const restDays = totalDays - y * 365.25;
  const m = Math.floor(restDays / 30.4375);
  const d = Math.floor(restDays - m * 30.4375);
  return `${y}y ${m}m ${d}d`;
}

function clockIn(d: Date, timeZone?: string): string {
  return d.toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });
}

function dateIn(d: Date, timeZone?: string): string {
  return d.toLocaleDateString("en-GB", { timeZone, day: "numeric", month: "long", year: "numeric" });
}

function spanIn(s: TimeSpan, timeZone?: string): string {
  return `${clockIn(s.start, timeZone)} – ${clockIn(s.end, timeZone)}`;
}

const planetName = (id: PlanetId): string => `${PLANET_NAMES[id]} (${PLANET_SANSKRIT[id]})`;
const signName = (sign: number): string => `${SIGNS[sign]} (${SIGNS_SANSKRIT[sign]})`;
const nakshatraName = (n: number): string => NAKSHATRAS[n];
const round1 = (x: number): string => x.toFixed(1);
const round2 = (x: number): string => x.toFixed(2);

/** House 1–12 that a sign occupies, counted whole-sign from the Lagna. */
const houseOfSign = (sign: number, lagna: number): number => ((sign - lagna + 12) % 12) + 1;

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function birthDetails(input: MarkdownReportInput): string[] {
  const { chart } = input;
  const tzName = chart.meta.timezone;
  const [datePart, timePart] = (chart.meta.localDateTime ?? "").split(" ");

  const rows: (string | number)[][] = [
    ["Name", chart.meta.name ?? DASH],
    [
      "Date of Birth",
      datePart ? dateIn(new Date(`${datePart}T12:00:00Z`)) : DASH,
    ],
    ["Time of Birth", timePart ?? DASH],
    ["Place of Birth", chart.meta.place ?? DASH],
    ["Latitude", chart.lat !== undefined ? `${Math.abs(chart.lat).toFixed(5)}° ${chart.lat >= 0 ? "N" : "S"}` : DASH],
    ["Longitude", chart.lon !== undefined ? `${Math.abs(chart.lon).toFixed(5)}° ${chart.lon >= 0 ? "E" : "W"}` : DASH],
    ["Timezone", tzName ?? DASH],
    ["Birth instant (UTC)", chart.birthUtc ? chart.birthUtc.toISOString() : "not known — dasha and Shadbala unavailable"],
    ["Gender", chart.meta.gender ?? "not stated"],
  ];

  return [
    ...heading(2, "1. Birth Details"),
    ...table(["Field", "Value"], rows),
    ...heading(3, "Calculation settings"),
    ...table(
      ["Setting", "Value"],
      [
        ["Chart source", chart.meta.mode === "auto" ? "Ephemeris (astronomy-engine)" : "Manual placement entry"],
        ["Ayanamsha", `${AYANAMSHA_LABELS[input.ayanamsha]} — ${chart.meta.ayanamshaValue.toFixed(4)}°`],
        ["Zodiac", "Sidereal"],
        ["House system", "Whole sign (Rashi) with Sripati Bhava Chalit alongside"],
        ["Bhava frame", chart.meta.bhavaMethod ?? "not computed"],
        ["Rahu/Ketu", input.nodeMode === "mean" ? "Mean node" : "True (osculating) node"],
        ["Reference date (transits, running dasha)", input.generatedAt.toISOString()],
      ]
    ),
    ...birthTimeSensitivitySection(input),
  ];
}

/** Minutes as "N min" / "N min SS s", or the horizon when nothing changed inside it. */
function fmtMinutes(minutes: number | null, horizon: number): string {
  if (minutes === null) return `more than ${horizon} min`;
  let whole = Math.floor(minutes);
  let sec = Math.round((minutes - whole) * 60);
  if (sec === 60) {
    whole += 1;
    sec = 0;
  }
  return sec === 0 ? `${whole} min` : `${whole} min ${String(sec).padStart(2, "0")} s`;
}

const BOUNDARY_KIND_LABEL = {
  sign: "sign (and every varga sign)",
  nakshatra: "nakshatra (and its lord)",
  pada: "nakshatra pada (and Navamsa sign)",
} as const;

function birthTimeSensitivitySection(input: MarkdownReportInput): string[] {
  const out = heading(3, "Birth-time sensitivity");
  const bts = input.expert?.sensitivity;
  if (!bts) {
    return [
      ...out,
      "_Needs an ephemeris chart with a birth instant and coordinates; it cannot be assessed for a manually entered chart, whose Lagna is typed in rather than derived from the clock._",
      "",
    ];
  }

  out.push(
    `The birth time is recorded to the minute. The Lagna moves ${bts.lagnaDegPerMinute.toFixed(3)}° per minute of clock time here (1° in about ${(1 / bts.lagnaDegPerMinute).toFixed(1)} minutes). The table shows how much earlier or later the birth could have been with each varga Lagna unchanged; a varga whose window is shorter than the uncertainty in the recorded time should be read as provisional, and with it every house position in that varga.`,
    ""
  );
  out.push(
    ...table(
      ["Varga", "Lagna", "Holds if born up to … earlier", "Holds if born up to … later", "Total window"],
      bts.vargaLagna.map((v) => [
        `${v.varga} — ${VARGA_NAMES[v.varga]}`,
        SIGNS[v.sign],
        fmtMinutes(v.earlier, bts.horizonMinutes),
        fmtMinutes(v.later, bts.horizonMinutes),
        v.earlier === null || v.later === null
          ? `more than ${Math.round((v.earlier ?? bts.horizonMinutes) + (v.later ?? bts.horizonMinutes))} min`
          : fmtMinutes(v.earlier + v.later, bts.horizonMinutes),
      ])
    )
  );

  out.push(
    `**Grahas that change sign, nakshatra or pada within ${bts.boundaryWindowMinutes} minutes of the recorded time:**`,
    ""
  );
  out.push(
    ...(bts.boundaries.length
      ? table(
          ["Graha", "What changes", "If the birth was", "Arc to the boundary"],
          bts.boundaries.map((b) => [
            PLANET_NAMES[b.id],
            BOUNDARY_KIND_LABEL[b.kind],
            `${fmtMinutes(Math.abs(b.minutes), bts.horizonMinutes)} ${b.minutes < 0 ? "earlier" : "later"}`,
            fmtDMS(b.arc),
          ])
        )
      : ["_None — every graha keeps its sign, nakshatra and pada across that window._", ""])
  );

  out.push("**Rashi sandhi (Lagna or graha within 1° of a sign boundary):**", "");
  out.push(
    ...(bts.sandhi.length
      ? table(
          ["Point", "Position", "Distance from the boundary"],
          bts.sandhi.map((x) => [
            x.id === "As" ? "Ascendant" : PLANET_NAMES[x.id],
            `${fmtDMS(x.degInSign)} ${SIGNS[x.sign]}`,
            fmtDMS(x.fromBoundary),
          ])
        )
      : ["_None._", ""])
  );

  if (bts.dashaDaysPerMinute !== null) {
    out.push(
      `- **Vimshottari dates:** every dasha boundary in section 16 moves about ${Math.abs(bts.dashaDaysPerMinute).toFixed(1)} days for each minute of error in the birth time (earlier dates for a later birth). Yogini dates move in the same direction, in proportion to the opening yogini's years.`
    );
  }
  out.push(
    "- **Time-driven points in section 6:** Pranapada crosses a sign every 6 minutes and the Ghati Lagna every 24, the Hora Lagna every hour and the Bhava Lagna every 2 hours; Gulika and Mandi depend on the sunrise and sunset times as well as the clock.",
    "- **Shadbala and Bhava Bala:** Dig, Kendradi, Nathonnatha, Tribhaga and Hora bala all read the birth time; a change of Lagna sign or of Chalit bhava reshuffles them.",
    "- **Positions:** sidereal longitudes agree with the Swiss Ephemeris to a few arcseconds, so a graha's placement is only doubtful when it is listed in one of the two tables above.",
    ""
  );
  return out;
}

function panchangSection(input: MarkdownReportInput): string[] {
  const { chart, ayanamsha, nodeMode } = input;
  const out = heading(2, "2. Panchang at Birth");

  if (!chart.birthUtc) {
    return [...out, "_The birth instant is unknown, so the panchang of the birth moment cannot be computed._", ""];
  }

  const tzName = chart.meta.timezone;
  const limbs = computeLimbTimings(chart.birthUtc, ayanamsha, nodeMode);
  const moon = chart.planets.find((p) => p.id === "Mo");
  const parts: DayParts | null =
    chart.lat !== undefined && chart.lon !== undefined
      ? computeDayParts(chart.birthUtc, chart.lat, chart.lon, tzName)
      : null;

  const paksha = limbs.tithi.index < 15 ? "Shukla Paksha" : "Krishna Paksha";
  const rows: (string | number)[][] = [
    ["Weekday (Vara)", parts ? `${parts.varaName} — ruled by ${PLANET_NAMES[parts.varaLord]}` : DASH],
    ["Tithi", `${paksha.split(" ")[0]} ${limbs.tithi.name} (${(limbs.tithi.index % 15) + 1})`],
    ["Paksha", paksha],
    [
      "Nakshatra",
      moon ? `${nakshatraName(moon.nakshatra)} (Pada ${moon.pada})` : limbs.nakshatra.name,
    ],
    ["Yoga", `${limbs.yoga.name} (${limbs.yoga.index + 1})`],
    ["Karana", limbs.karana.name],
    ["Rasi Lord (lord of the Moon's sign)", moon ? PLANET_NAMES[SIGN_LORDS[moon.sign]] : DASH],
  ];

  if (parts) {
    const night = nightKaalas(parts);
    rows.push(
      ["Sunrise", clockIn(parts.sunrise, tzName)],
      ["Sunset", clockIn(parts.sunset, tzName)],
      ["Moonrise", parts.moonrise ? clockIn(parts.moonrise, tzName) : "did not occur on this day"],
      ["Moonset", parts.moonset ? clockIn(parts.moonset, tzName) : "did not occur on this day"],
      [
        "Abhijit Muhurta",
        parts.abhijitApplies
          ? spanIn(parts.abhijit, tzName)
          : `${spanIn(parts.abhijit, tzName)} — not observed on Wednesday`,
      ],
      ["Rahu Kaal", spanIn(parts.rahuKaal, tzName)],
      ["Gulika Kaal", spanIn(parts.gulikaKaal, tzName)],
      ["Yamaganda", spanIn(parts.yamaganda, tzName)],
      ["Night Gulika", spanIn(night.gulika, tzName)],
      ["Night Yamaganda", spanIn(night.yamaganda, tzName)],
      ["Birth fell in", parts.isDay ? "the day arc (sunrise to sunset)" : "the night arc (sunset to sunrise)"],
      ["Choghadiya at birth", parts.currentChoghadiya ? `${parts.currentChoghadiya.name} (${parts.currentChoghadiya.quality})` : DASH],
      ["Hora at birth", parts.currentHora ? `${PLANET_NAMES[parts.currentHora.lord]} hora` : DASH]
    );
  }

  out.push(...table(["Element", "Value"], rows));

  out.push(...heading(3, "Limb boundaries (when each running limb began and ends)"));
  out.push(
    ...table(
      ["Limb", "Value", "Began", "Ends"],
      [
        ["Tithi", limbs.tithi.name, `${dateIn(limbs.tithi.start, tzName)} ${clockIn(limbs.tithi.start, tzName)}`, `${dateIn(limbs.tithi.end, tzName)} ${clockIn(limbs.tithi.end, tzName)}`],
        ["Nakshatra", limbs.nakshatra.name, `${dateIn(limbs.nakshatra.start, tzName)} ${clockIn(limbs.nakshatra.start, tzName)}`, `${dateIn(limbs.nakshatra.end, tzName)} ${clockIn(limbs.nakshatra.end, tzName)}`],
        ["Yoga", limbs.yoga.name, `${dateIn(limbs.yoga.start, tzName)} ${clockIn(limbs.yoga.start, tzName)}`, `${dateIn(limbs.yoga.end, tzName)} ${clockIn(limbs.yoga.end, tzName)}`],
        ["Karana", limbs.karana.name, `${dateIn(limbs.karana.start, tzName)} ${clockIn(limbs.karana.start, tzName)}`, `${dateIn(limbs.karana.end, tzName)} ${clockIn(limbs.karana.end, tzName)}`],
      ]
    )
  );

  if (!parts) {
    out.push(
      "_Day parts (Rahu Kaal, Gulika, Yamaganda, Abhijit, choghadiya, hora) need birth coordinates and a Sun that both rose and set on the date; they are omitted rather than approximated._",
      ""
    );
  }

  return out;
}

function coreSignatures(input: MarkdownReportInput): string[] {
  const { chart } = input;
  const asc = chart.ascendant;
  const moon = chart.planets.find((p) => p.id === "Mo");
  const sun = chart.planets.find((p) => p.id === "Su");
  const lagnaLord = SIGN_LORDS[asc.sign];
  const roles = FUNCTIONAL_ROLES[asc.sign];
  const badhaka = badhakaFor(asc.sign);

  const rows: (string | number)[][] = [
    ["Ascendant (Lagna)", signName(asc.sign)],
    ["Ascendant Degree", fmtAbsolute(asc.longitude)],
    ["Ascendant Nakshatra", `${nakshatraName(asc.nakshatra)}, Pada ${asc.pada}`],
    ["Ascendant Lord", planetName(lagnaLord)],
  ];

  if (moon) {
    const trait = traitOf(moon.nakshatra);
    rows.push(
      ["Moon Sign (Janma Rashi)", signName(moon.sign)],
      ["Moon Sign Lord", planetName(SIGN_LORDS[moon.sign])],
      ["Janma Nakshatra", `${nakshatraName(moon.nakshatra)}, Pada ${moon.pada}`],
      ["Janma Nakshatra Lord", planetName(moon.nakshatraLord)],
      ["Gana", trait.gana],
      ["Yoni", `${trait.yoni} (${trait.yoniSex})`]
    );
  }
  if (sun) {
    rows.push(["Sun Sign (Surya Rashi)", signName(sun.sign)]);
  }
  rows.push(
    ["Yogakaraka for this Lagna", roles.yogakaraka ? planetName(roles.yogakaraka) : "none (no single planet rules both a kendra and a trikona)"],
    ["Functional benefics", roles.benefics.map((p) => PLANET_NAMES[p]).join(", ")],
    ["Functional malefics", roles.malefics.map((p) => PLANET_NAMES[p]).join(", ")],
    ["Functional neutrals", roles.neutrals.length ? roles.neutrals.map((p) => PLANET_NAMES[p]).join(", ") : DASH],
    ["Marakas (2nd/7th lords)", marakasFor(asc.sign).map((p) => PLANET_NAMES[p]).join(", ")],
    [
      "Secondary marakas",
      marakaPlanets(chart).secondary.map((s) => `${PLANET_NAMES[s.id]} (${s.reasons.join("; ")})`).join(", ") || DASH,
    ],
    ["Badhaka", `${PLANET_NAMES[badhaka.lord]} (lord of the ${badhaka.house}th)`]
  );

  return [...heading(2, "3. Core Chart Signatures"), ...table(["Signature", "Value"], rows)];
}

function houseLords(input: MarkdownReportInput): string[] {
  const { chart, vargas } = input;
  const lagna = chart.ascendant.sign;
  const rows = Array.from({ length: 12 }, (_, i) => {
    const house = i + 1;
    const sign = (lagna + i) % 12;
    const lordId = SIGN_LORDS[sign];
    const lord = chart.planets.find((p) => p.id === lordId);
    if (!lord) return [house, signName(sign), planetName(lordId), DASH, DASH, DASH, DASH, DASH, DASH, DASH];
    const d9 = vargas?.charts.D9.positions.find((p) => p.id === lordId);
    const state = [
      lord.retrograde ? "Retrograde" : null,
      lord.combust ? "Combust" : null,
      lord.warWith ? `Graha Yuddha ${lord.warWinner ? "won" : "lost"}` : null,
      d9?.vargottama ? "Vargottama" : null,
    ].filter(Boolean);
    return [
      house,
      signName(sign),
      planetName(lordId),
      signName(lord.sign),
      lord.house,
      // Inclusive count from the house to its lord: 1st = in its own house.
      ordinal(((lord.house - house + 12) % 12) + 1),
      DIGNITY_LABELS[lord.dignity],
      state.join(", ") || DASH,
      chart.planets.filter((p) => p.sign === lord.sign && p.id !== lordId).map((p) => PLANET_NAMES[p.id]).join(", ") || DASH,
      d9 ? `${SIGNS[d9.sign]} — ${DIGNITY_LABELS[d9.dignity]}` : DASH,
    ];
  });
  return [
    ...heading(2, "4. House Signs & Lords (Lagna Chart / D1)"),
    'Each house with its lord and where that lord sits. "Counted from own house" is the inclusive count from the house to its lord: 1st means the lord is in its own house, 6th, 8th or 12th that it has gone to a dusthana from the house it rules.',
    "",
    ...table(
      [
        "House", "Sign", "Lord", "Lord placed in sign", "Lord placed in house", "Counted from own house",
        "Lord's dignity", "Lord's state", "Lord conjunct", "Lord in Navamsa (D9)",
      ],
      rows
    ),
  ];
}

function functionalNatureOf(id: PlanetId, lagna: number): string {
  if (id === "Ra" || id === "Ke") return "N/A (shadow graha)";
  const roles = FUNCTIONAL_ROLES[lagna];
  if (roles.yogakaraka === id) return "Yogakaraka";
  if (roles.benefics.includes(id)) return "Functional Benefic";
  if (roles.malefics.includes(id)) return "Functional Malefic";
  return "Functional Neutral";
}

function planetaryPositions(input: MarkdownReportInput): string[] {
  const { chart } = input;
  const lagna = chart.ascendant.sign;
  const hasChalit = Boolean(chart.cusps);

  const rows = chart.planets.map((p) => [
    planetName(p.id),
    signName(p.sign),
    p.house,
    hasChalit ? p.bhava : DASH,
    fmtDMS(p.degInSign),
    fmtDMS(norm360(p.longitude)),
    nakshatraName(p.nakshatra),
    p.pada,
    PLANET_NAMES[p.nakshatraLord],
    p.nakshatraRelation,
    DIGNITY_LABELS[p.dignity],
    p.retrograde ? "Retrograde" : "Direct",
    p.id === "Su" || p.id === "Ra" || p.id === "Ke" ? "N/A" : p.combust ? "Combust" : "Not combust",
    p.warWith ? `${p.warWinner ? "won" : "lost"} vs ${PLANET_NAMES[p.warWith]}` : DASH,
    `${p.speed.toFixed(4)}°/day`,
    functionalNatureOf(p.id, lagna),
  ]);

  const grouping = Array.from({ length: 12 }, (_, i) => {
    const house = i + 1;
    const sign = (lagna + i) % 12;
    const occupants = chart.planets
      .filter((p) => p.house === house)
      .map((p) => `${PLANET_NAMES[p.id]}${p.retrograde ? " (R)" : ""}${p.combust ? " (C)" : ""}`);
    if (house === 1) occupants.unshift("Ascendant");
    return [house, signName(sign), occupants.length ? occupants.join(", ") : DASH];
  });

  const out = [
    ...heading(2, "5. Planetary Positions — Rashi Chart (D1)"),
    ...table(
      [
        "Planet", "Sign", "House", "Bhava (Chalit)", "Degree in Sign", "Absolute Longitude",
        "Nakshatra", "Pada", "Nakshatra Lord", "Relation to Nakshatra Lord", "Dignity",
        "Motion", "Combustion", "Graha Yuddha", "Speed", "Functional Nature",
      ],
      rows
    ),
  ];

  if (hasChalit) {
    const shifted = chart.planets.filter((p) => p.bhava !== p.house);
    out.push(
      `**Bhava Chalit (Sripati) shifts:** ${
        shifted.length === 0
          ? "no planet changes house structurally — the Rashi reading holds as-is."
          : shifted.map((p) => `${PLANET_NAMES[p.id]} H${p.house} → B${p.bhava}`).join("; ")
      }`,
      ""
    );
  }

  const avasthas = input.expert?.avasthas;
  if (avasthas?.length) {
    out.push(...heading(3, "Avasthas (planetary states, BPHS Ch. 45)"));
    out.push(
      "Baladi = age by degree (how much of its result a graha can give); Jagradadi = awake/dreaming/asleep by dignity; Deeptadi = mood (combustion overrides; Vikala added when joined by a natural malefic); Lajjitadi = conditions from placement, association and aspect (several can hold); Shayanadi = activity state from the BPHS formula (completed ghatis since sunrise; navamsa counted 1–9 within the sign).",
      ""
    );
    out.push(
      ...table(
        ["Planet", "Baladi", "Jagradadi", "Deeptadi", "Lajjitadi", "Shayanadi"],
        avasthas.map((a) => [
          planetName(a.id),
          `${a.baladi.state} — ${a.baladi.result}`,
          `${a.jagradadi.state} — ${a.jagradadi.result}`,
          a.deeptadi.alsoVikala ? `${a.deeptadi.state}; also Vikala (crippled)` : a.deeptadi.state,
          a.lajjitadi.join(", ") || DASH,
          a.shayanadi ? `${a.shayanadi.index}. ${a.shayanadi.state}` : "needs birth time and sunrise",
        ])
      )
    );
  }

  out.push(...heading(3, "House-wise Planetary Grouping"));
  out.push(...table(["House", "Sign", "Planets Present"], grouping));

  if (chart.cusps) {
    out.push(...heading(3, "Bhava Cusps (Sripati madhya)"));
    out.push(
      ...table(
        ["House", "Cusp (madhya)", "Sign at cusp"],
        chart.cusps.map((c, i) => [i + 1, fmtDMS(norm360(c) % 30), SIGNS[Math.floor(norm360(c) / 30)]])
      )
    );
  }

  return out;
}

function aspectsSection(input: MarkdownReportInput): string[] {
  const { chart } = input;
  const lagna = chart.ascendant.sign;

  const rows = chart.planets.map((p) => {
    const signs = aspectedSigns(p.id, p.sign);
    const houses = signs.map((s) => houseOfSign(s, lagna)).sort((a, b) => a - b);
    const hit = signs
      .flatMap((s) => chart.planets.filter((q) => q.sign === s && q.id !== p.id))
      .map((q) => PLANET_NAMES[q.id]);
    return [
      planetName(p.id),
      p.house,
      houses.join(", "),
      signs.map((s) => SIGNS[s]).join(", "),
      hit.length ? Array.from(new Set(hit)).join(", ") : DASH,
    ];
  });

  return [
    ...heading(2, "7. Planetary Aspects (Graha Drishti)"),
    "Whole-sign Parashari drishti: every graha aspects the 7th from itself; Mars adds the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th, Rahu and Ketu the 5th and 9th. Occupancy is not counted as an aspect.",
    "",
    ...table(["Planet", "In House", "Houses Aspected", "Signs Aspected", "Planets Aspected"], rows),
    ...aspectsReceived(input),
  ];
}

/** "Saturn (3rd)" — the aspecting graha with which of its aspects landed. */
function drishtiLabels(chart: ChartData, sign: number): string {
  return (
    drishtiOnSign(chart, sign)
      .map((d) => `${PLANET_NAMES[d.from]} (${ordinal(d.offset)})`)
      .join(", ") || DASH
  );
}

/**
 * The same drishti as the table above, read from the receiving end — which
 * grahas influence each house and each planet. A reader should not have to
 * invert the cast-aspect table to learn what a house is under.
 */
function aspectsReceived(input: MarkdownReportInput): string[] {
  const { chart } = input;
  const lagna = chart.ascendant.sign;

  const houseRows = Array.from({ length: 12 }, (_, i) => {
    const sign = (lagna + i) % 12;
    return [
      i + 1,
      SIGNS[sign],
      PLANET_NAMES[SIGN_LORDS[sign]],
      chart.planets.filter((p) => p.sign === sign).map((p) => PLANET_NAMES[p.id]).join(", ") || DASH,
      drishtiLabels(chart, sign),
    ];
  });

  const planetRows = chart.planets.map((p) => [
    planetName(p.id),
    p.house,
    chart.planets
      .filter((q) => q.id !== p.id && q.sign === p.sign)
      .map((q) => `${PLANET_NAMES[q.id]} (${fmtDMS(separation(p.longitude, q.longitude))} apart)`)
      .join(", ") || DASH,
    drishtiLabels(chart, p.sign),
  ]);

  return [
    ...heading(3, "Aspects received by each house"),
    "The ordinal after each graha is which of its aspects lands here (7th = the universal aspect; 3rd/10th Saturn, 4th/8th Mars, 5th/9th Jupiter, Rahu and Ketu). Occupants influence the house by presence and are listed separately.",
    "",
    ...table(["House", "Sign", "Lord", "Occupants", "Aspected by"], houseRows),
    ...heading(3, "Conjunctions and aspects received by each planet"),
    "Conjunction is by sign, with the angular separation; aspects are the whole-sign drishti landing on the sign the planet occupies.",
    "",
    ...table(["Planet", "In House", "Conjunct with", "Aspected by"], planetRows),
  ];
}

/** The four vargas the reader asked to see in full, in the order BPHS lists them. */
const DETAILED_VARGAS: VargaId[] = ["D2", "D7", "D9", "D10"];

function vargaSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "8. Divisional Charts (Shodasavarga)");
  const { vargas } = input;
  if (!vargas) {
    return [...out, "_Divisional charts could not be computed for this chart._", ""];
  }

  out.push(
    "D1 is given in full in section 5. D2, D7, D9 and D10 are given below with house and dignity; the remaining vargas list the sign each graha falls in.",
    ""
  );

  for (const id of DETAILED_VARGAS) {
    const vc = vargas.charts[id];
    out.push(...heading(3, `${id} — ${VARGA_NAMES[id]} (${VARGA_SIGNIFICATIONS[id]})`));
    out.push(`Varga Lagna: **${signName(vc.ascendant)}**, lord ${PLANET_NAMES[SIGN_LORDS[vc.ascendant]]}.`, "");
    out.push(
      ...table(
        ["Planet", "Sign", "House", "Sign Lord", "Dignity", id === "D9" ? "Vargottama" : "Note"],
        vc.positions.map((p) => [
          planetName(p.id),
          signName(p.sign),
          houseInVarga(vc, p.sign),
          PLANET_NAMES[SIGN_LORDS[p.sign]],
          DIGNITY_LABELS[p.dignity],
          id === "D9" ? (p.vargottama ? "Vargottama" : DASH) : DASH,
        ])
      )
    );
  }

  const compact = VARGA_IDS.filter((id) => id !== "D1" && !DETAILED_VARGAS.includes(id));
  out.push(...heading(3, "Remaining vargas — placements, houses and dignity"));
  out.push(
    "House is counted whole-sign from that varga's own Lagna; dignity is judged at sign level with temporal friendship taken from the Rashi chart. In D60 each placement also carries its Shashtiamsa deity (BPHS; even signs run the list in reverse).",
    ""
  );
  for (const id of compact) {
    const vc = vargas.charts[id];
    const isD60 = id === "D60";
    const lagnaDeity = isD60 ? shashtiamsaDeity(input.chart.ascendant.longitude) : null;
    out.push(
      `**${id} — ${VARGA_NAMES[id]}** (${VARGA_SIGNIFICATIONS[id]}); varga Lagna ${SIGNS[vc.ascendant]}${
        lagnaDeity ? ` — Lagna in part ${lagnaDeity.part}, ${lagnaDeity.name} (${lagnaDeity.benefic ? "benefic" : "malefic"})` : ""
      }.`,
      ""
    );
    out.push(
      ...table(
        ["Planet", "Sign", "House", "Dignity", ...(isD60 ? ["Shashtiamsa deity"] : [])],
        vc.positions.map((p) => {
          const lon = input.chart.planets.find((q) => q.id === p.id)?.longitude;
          const deity = isD60 && lon !== undefined ? shashtiamsaDeity(lon) : null;
          return [
            PLANET_NAMES[p.id],
            SIGNS[p.sign],
            houseInVarga(vc, p.sign),
            DIGNITY_LABELS[p.dignity],
            ...(isD60 ? [deity ? `${deity.part}. ${deity.name} (${deity.benefic ? "benefic" : "malefic"})` : DASH] : []),
          ];
        })
      )
    );
  }

  out.push(...heading(3, "Vargottama planets"));
  out.push(
    vargas.vargottama.length
      ? `${vargas.vargottama.map((p) => PLANET_NAMES[p]).join(", ")} — the same sign in D1 and D9.`
      : "_No planet is vargottama in this chart._",
    ""
  );

  out.push(...heading(3, "Vimshopaka Bala (composite dignity across the vargas)"));
  out.push(
    ...table(
      ["Planet", "Shadvarga /20", "Saptavarga /20", "Dashavarga /20", "Shodashavarga /20"],
      SHADBALA_PLANETS.map((id) => {
        const v = vargas.vimshopaka[id];
        return [PLANET_NAMES[id], round2(v.shad), round2(v.sapta), round2(v.dasha), round2(v.shodasha)];
      })
    )
  );

  return out;
}

/** Yoga keys that classical practice reads as afflictions rather than blessings. */
const DOSHA_YOGA_KEYS = ["kemadruma", "shakata", "daridra", "kala-sarpa"];

function isDoshaYoga(y: YogaFinding): boolean {
  const key = y.key.toLowerCase();
  return DOSHA_YOGA_KEYS.some((k) => key.includes(k));
}

function doshaSection(input: MarkdownReportInput): string[] {
  const { chart, yogas, sadeSati } = input;
  const mangal = checkMangalDosha(chart);
  const rows: (string | number)[][] = [];

  rows.push([
    "Mangal Dosha (Kuja Dosha)",
    mangal.present ? (mangal.effective ? "Present, uncancelled" : "Present but cancelled") : "Absent",
    [
      mangal.fromLagna ? "forms from the Lagna" : null,
      mangal.fromMoon ? "forms from the Moon" : null,
      mangal.fromVenus ? "forms from Venus" : null,
      mangal.cancellations.length ? `cancellations: ${mangal.cancellations.join("; ")}` : null,
    ]
      .filter(Boolean)
      .join("; ") || DASH,
  ]);

  for (const y of yogas.filter(isDoshaYoga)) {
    rows.push([y.name, y.name.includes("cancelled") ? "Present but cancelled" : "Present", y.description]);
  }

  for (const f of input.expert?.extendedYogas.filter((x) => x.kind === "dosha") ?? []) {
    rows.push([f.name, f.cancelled ? "Present but cancelled" : "Present", f.description]);
  }

  rows.push([
    "Sade Sati",
    sadeSati ? `Running — ${sadeSati} phase` : "Not running at the report date",
    "Saturn's transit over the 12th, 1st and 2nd signs from the natal Moon.",
  ]);

  return [
    ...heading(2, "9. Doshas Present"),
    ...table(["Dosha", "Status", "Detail"], rows),
  ];
}

function yogaSection(input: MarkdownReportInput): string[] {
  const auspicious = input.yogas.filter((y) => !isDoshaYoga(y));
  const extended = input.expert?.extendedYogas.filter((x) => x.kind === "yoga") ?? [];
  return [
    ...heading(2, "10. Yogas Present"),
    ...table(
      ["Yoga", "Planets Involved", "Description"],
      [...auspicious, ...extended].map((y) => [y.name, y.planets.map((p) => PLANET_NAMES[p]).join(", ") || DASH, y.description])
    ),
  ];
}

const FIVEFOLD_LABELS = ["Bitter Enemy", "Enemy", "Neutral", "Friend", "Intimate Friend"];

function friendshipSection(input: MarkdownReportInput): string[] {
  const { chart } = input;
  const signs: Partial<Record<PlanetId, number>> = {};
  for (const p of chart.planets) signs[p.id] = p.sign;

  const natural = PLANETS.map((a) => [
    planetName(a),
    PLANETS.filter((b) => b !== a && naturalRelation(a, b) === 1).map((b) => PLANET_NAMES[b]).join(", ") || DASH,
    PLANETS.filter((b) => b !== a && naturalRelation(a, b) === 0).map((b) => PLANET_NAMES[b]).join(", ") || DASH,
    PLANETS.filter((b) => b !== a && naturalRelation(a, b) === -1).map((b) => PLANET_NAMES[b]).join(", ") || DASH,
  ]);

  const compound = PLANETS.map((a) => {
    const buckets: PlanetId[][] = [[], [], [], [], []];
    const aSign = signs[a];
    for (const b of PLANETS) {
      if (b === a) continue;
      const bSign = signs[b];
      if (aSign === undefined || bSign === undefined) continue;
      const score = naturalRelation(a, b) + temporalRelation(aSign, bSign);
      buckets[score + 2].push(b);
    }
    return [
      planetName(a),
      ...buckets
        .slice()
        .reverse()
        .map((ids) => (ids.length ? ids.map((b) => PLANET_NAMES[b]).join(", ") : DASH)),
    ];
  });

  return [
    ...heading(2, "11. Planetary Friendship"),
    ...heading(3, "Naisargika (natural, permanent) relations"),
    "The classical tables are asymmetric — the Moon calls Mercury a friend while Mercury calls the Moon an enemy — so each row is read outward from the planet named in it.",
    "",
    ...table(["Planet", "Friends", "Neutrals", "Enemies"], natural),
    ...heading(3, "Panchadha Maitri (five-fold: natural combined with temporal)"),
    "Temporal friendship comes from this chart's own placements: a planet in the 2nd, 3rd, 4th, 10th, 11th or 12th sign from another is its temporal friend, everywhere else a temporal enemy.",
    "",
    ...table(["Planet", ...FIVEFOLD_LABELS.slice().reverse()], compound),
  ];
}

function shadbalaSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "12. Shadbala — six-fold planetary strength");
  const { shadbala } = input;
  if (!shadbala) {
    return [
      ...out,
      "_Shadbala needs a real birth anchor (date, time and place) plus a Sun that rose and set on the date. It could not be computed for this chart._",
      "",
    ];
  }

  out.push("All values in virupas (60 virupas = 1 rupa). A planet at or above its classical requirement is deemed strong enough to protect its significations.", "");
  out.push(
    ...table(
      ["Planet", "Sthana", "Dig", "Kala", "Cheshta", "Naisargika", "Drik", "Total (virupas)", "Rupas", "Required", "Ratio", "Ishta Phala", "Kashta Phala"],
      SHADBALA_PLANETS.map((id) => {
        const s = shadbala.planets[id];
        const sum = (fs: { virupas: number }[]) => fs.reduce((a, f) => a + f.virupas, 0);
        return [
          PLANET_NAMES[id],
          round1(sum(s.sthana)),
          round1(sum(s.dig)),
          round1(sum(s.kala)),
          round1(sum(s.cheshta)),
          round1(sum(s.naisargika)),
          round1(sum(s.drik)),
          round1(s.totalVirupas),
          round2(s.rupas),
          s.required,
          round2(s.ratio),
          round1(s.ishta),
          round1(s.kashta),
        ];
      })
    )
  );
  out.push(
    `Strongest: **${PLANET_NAMES[shadbala.strongest]}** · weakest: **${PLANET_NAMES[shadbala.weakest]}**.`,
    ""
  );

  out.push(...heading(3, "Sub-bala breakdown"));
  const subRows: (string | number)[][] = [];
  for (const id of SHADBALA_PLANETS) {
    const s = shadbala.planets[id];
    for (const [group, factors] of [
      ["Sthana", s.sthana],
      ["Dig", s.dig],
      ["Kala", s.kala],
      ["Cheshta", s.cheshta],
      ["Naisargika", s.naisargika],
      ["Drik", s.drik],
    ] as const) {
      for (const f of factors) subRows.push([PLANET_NAMES[id], group, f.label, round1(f.virupas)]);
    }
  }
  out.push(...table(["Planet", "Bala", "Sub-bala", "Virupas"], subRows));

  return out;
}

function bhavaBalaSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "13. Bhava Bala — house strength");
  const { bhavaBala, chart } = input;
  if (!bhavaBala) {
    return [...out, "_Bhava Bala is derived from Shadbala, which could not be computed for this chart._", ""];
  }
  const lagna = chart.ascendant.sign;
  const ranked = [...bhavaBala].sort((a, b) => b.totalVirupas - a.totalVirupas);

  out.push(
    ...table(
      ["House", "Sign", "Lord", "Bhavadhipati", "Bhava Dig", "Bhava Drishti", "Occupation", "Day/Night", "Total (virupas)", "Rupas", "Rank"],
      bhavaBala.map((b) => {
        const sign = (lagna + b.house - 1) % 12;
        const find = (label: string) => b.factors.find((f) => f.label.startsWith(label));
        return [
          b.house,
          SIGNS[sign],
          PLANET_NAMES[SIGN_LORDS[sign]],
          round1(find("Bhavadhipati")?.virupas ?? 0),
          round1(find("Bhava Dig")?.virupas ?? 0),
          round1(find("Bhava Drishti")?.virupas ?? 0),
          round1(find("Bhava Occupation")?.virupas ?? 0),
          round1(find("Bhava Day/Night")?.virupas ?? 0),
          round1(b.totalVirupas),
          round2(b.rupas),
          ranked.findIndex((r) => r.house === b.house) + 1,
        ];
      })
    )
  );
  return out;
}

function ashtakavargaSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "14. Ashtakavarga");
  const { ashtakavarga, chart } = input;
  if (!ashtakavarga) {
    return [...out, "_Ashtakavarga needs all seven classical planets placed; it could not be computed for this chart._", ""];
  }
  const lagna = chart.ascendant.sign;

  out.push(...heading(3, "Bhinnashtakavarga (bindus per planet per sign)"));
  out.push(
    ...table(
      ["Chart", ...SIGNS.map((s) => s.slice(0, 3))],
      [...AV_PLANETS.map((p) => p as string), "As"].map((id) => [
        id === "As" ? "Ascendant" : PLANET_NAMES[id as PlanetId],
        ...ashtakavarga.bav[id],
      ])
    )
  );

  out.push(...heading(3, "Sarvashtakavarga (total bindus per sign, 337 across the zodiac)"));
  out.push(
    ...table(
      ["House", "Sign", "SAV Bindus"],
      Array.from({ length: 12 }, (_, i) => {
        const sign = (lagna + i) % 12;
        return [i + 1, SIGNS[sign], ashtakavarga.sav[sign]];
      })
    )
  );

  // --- Shodhana (reductions) and Shodhya Pinda.
  const planetSigns: Partial<Record<PlanetId, number>> = {};
  for (const p of chart.planets) planetSigns[p.id] = p.sign;
  const red = computeAshtakavargaReductions(ashtakavarga, planetSigns);
  const signHeaders = SIGNS.map((s) => s.slice(0, 3));
  const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

  out.push(...heading(3, "After Trikona Shodhana (first reduction)"));
  out.push(
    "Within each trine of signs (fire, earth, air, water) the smallest of the three figures is subtracted from all three; a trine holding a zero is left as it is.",
    ""
  );
  out.push(
    ...table(
      ["Chart", ...signHeaders, "Total"],
      AV_PLANETS.map((id) => [PLANET_NAMES[id], ...red.trikona[id], total(red.trikona[id])])
    )
  );

  out.push(...heading(3, "After Ekadhipatya Shodhana (second reduction)"));
  out.push(
    "Applied to the figures above, for each pair of signs owned by one graha (Cancer and Leo are exempt). Both signs occupied, or either figure zero: no change. One occupied: the empty sign is cut to the occupied sign's figure when that is smaller, otherwise the empty sign becomes zero. Neither occupied: both take the smaller figure, or both become zero when equal. Occupation counts the seven grahas, not Rahu or Ketu.",
    ""
  );
  out.push(
    ...table(
      ["Chart", ...signHeaders, "Total"],
      [
        ...AV_PLANETS.map((id) => [PLANET_NAMES[id], ...red.ekadhipatya[id], total(red.ekadhipatya[id])]),
        ["Reduced SAV (sum of the seven)", ...red.reducedSav, total(red.reducedSav)],
      ]
    )
  );

  out.push(...heading(3, "Shodhya Pinda"));
  out.push(
    `Built from the fully reduced figures. Rashi Pinda = sum of (bindus in a sign × that sign's multiplier: ${SIGNS.map((s, i) => `${s.slice(0, 3)} ${RASHI_GUNAKARA[i]}`).join(", ")}). Graha Pinda = sum of (bindus in the sign each graha occupies × that graha's multiplier: ${AV_PLANETS.map((id) => `${PLANET_NAMES[id]} ${GRAHA_GUNAKARA[id]}`).join(", ")}). Shodhya Pinda is the two added together.`,
    ""
  );
  out.push(
    ...table(
      ["Planet", "Rashi Pinda", "Graha Pinda", "Shodhya Pinda"],
      AV_PLANETS.map((id) => [PLANET_NAMES[id], red.pinda[id].rashi, red.pinda[id].graha, red.pinda[id].total])
    )
  );
  return out;
}

function jaiminiSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "15. Jaimini — Chara Karakas, Padas and Argala");
  const { jaimini, chart, shadbala } = input;
  if (!jaimini) {
    return [...out, "_Jaimini primitives could not be computed for this chart._", ""];
  }
  const lagna = chart.ascendant.sign;

  const karakaRows = (Object.keys(CHARA_KARAKA_NAMES) as CharaKarakaId[]).map((k) => {
    const id = jaimini.karakas[k];
    const p = chart.planets.find((q) => q.id === id);
    const bala = shadbala ? shadbala.planets[id as PlanetId7] : null;
    return [
      k,
      CHARA_KARAKA_NAMES[k],
      planetName(id),
      p ? signName(p.sign) : DASH,
      p ? p.house : DASH,
      p ? fmtDMS(p.degInSign) : DASH,
      p ? DIGNITY_LABELS[p.dignity] : DASH,
      bala ? `${round1(bala.totalVirupas)} virupas (${round2(bala.ratio)}× required)` : "Shadbala unavailable",
    ];
  });

  out.push("Chara karakas are ranked by degree-in-sign among the seven classical planets — highest degree is the Atmakaraka, lowest the Darakaraka (seven-karaka scheme).", "");
  out.push(
    ...table(
      ["Karaka", "Role", "Planet", "Sign", "House", "Degree", "Dignity", "Strength"],
      karakaRows
    )
  );

  out.push(
    ...table(
      ["Pada / Point", "Sign", "House from Lagna", "Lord"],
      [
        ["Karakamsa (AK's Navamsa sign)", signName(jaimini.karakamsa), houseOfSign(jaimini.karakamsa, lagna), PLANET_NAMES[SIGN_LORDS[jaimini.karakamsa]]],
        ["Arudha Lagna (AL)", signName(jaimini.arudhaLagna), houseOfSign(jaimini.arudhaLagna, lagna), PLANET_NAMES[SIGN_LORDS[jaimini.arudhaLagna]]],
        ["Upapada Lagna (UL)", signName(jaimini.upapada), houseOfSign(jaimini.upapada, lagna), PLANET_NAMES[SIGN_LORDS[jaimini.upapada]]],
      ]
    )
  );

  out.push(...heading(3, "Arudha padas A1–A12"));
  out.push(
    "Count from the house to its lord, then as far again; a pada falling in the house itself or its 7th moves to the 10th from there. Scorpio and Aquarius houses use the stronger of their two lords (Mars/Ketu, Saturn/Rahu).",
    ""
  );
  const PADA_NAMES = ["Arudha Lagna", "Dhana pada", "Bhratri pada", "Matri / Sukha pada", "Mantra / Putra pada", "Shatru / Roga pada",
    "Dara pada", "Mrityu / Randhra pada", "Bhagya / Pitri pada", "Rajya / Karma pada", "Labha pada", "Upapada"];
  out.push(
    ...table(
      ["Pada", "Name", "Sign", "House from Lagna", "Occupants"],
      jaimini.padas.map((s, i) => [
        `A${i + 1}`,
        PADA_NAMES[i],
        signName(s),
        houseOfSign(s, lagna),
        chart.planets.filter((p) => p.sign === s).map((p) => PLANET_NAMES[p.id]).join(", ") || DASH,
      ])
    )
  );

  out.push(...heading(3, "Rashi drishti (Jaimini sign aspects)"));
  out.push(
    "Movable signs aspect the fixed signs except the adjacent one; fixed signs aspect the movable signs except the adjacent one; dual signs aspect each other. A planet aspects through its sign.",
    ""
  );
  out.push(
    ...table(
      ["Sign", "House", "Aspects signs", "Planets in sign", "Planets thereby aspected"],
      Array.from({ length: 12 }, (_, i) => {
        const s = (lagna + i) % 12;
        const targets = rashiDrishti(s);
        const occupants = chart.planets.filter((p) => p.sign === s).map((p) => PLANET_NAMES[p.id]);
        const aspected = chart.planets.filter((p) => targets.includes(p.sign)).map((p) => PLANET_NAMES[p.id]);
        return [SIGNS[s], i + 1, targets.map((t) => SIGNS[t]).join(", "), occupants.join(", ") || DASH, occupants.length ? aspected.join(", ") || DASH : DASH];
      })
    )
  );

  const ishta = ishtaDevata(chart, jaimini.karakamsa, (id) => input.vargas?.charts.D9.positions.find((p) => p.id === id)?.dignity);
  out.push(...heading(3, "Ishta Devata (12th from the Karakamsa)"));
  out.push(
    "Jaimini Upadesa Sutras 1.2: the planet in the 12th sign from the Karakamsa (counted in the Navamsa) names the deity of liberation. If several occupy it the strongest by Navamsa dignity, then degree, decides; if none, the sign's lord. Avatara per BPHS Ch. 2.",
    ""
  );
  out.push(
    ...table(
      ["12th from Karakamsa", "Navamsa occupants", "Deciding planet", "Decided by", "Deity", "Avatara"],
      [[
        signName(ishta.sign),
        ishta.occupants.map((id) => PLANET_NAMES[id]).join(", ") || DASH,
        PLANET_NAMES[ishta.planet] + (ishta.coLord ? ` (co-lord ${PLANET_NAMES[ishta.coLord]})` : ""),
        ishta.by,
        ishta.deity,
        ishta.avatara,
      ]]
    )
  );

  out.push(...heading(3, "Argala (intervention) and Virodha (obstruction) per house"));
  out.push(
    ...table(
      ["House", "Sign", "Intervening (2nd/4th/11th)", "Obstructing (12th/10th/3rd)"],
      jaimini.argala.map((a, i) => [
        i + 1,
        SIGNS[(lagna + i) % 12],
        a.intervening.map((p) => PLANET_NAMES[p]).join(", ") || DASH,
        a.obstructing.map((p) => PLANET_NAMES[p]).join(", ") || DASH,
      ])
    )
  );
  return out;
}

function dashaSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "16. Vimshottari Dasha");
  const { dashaTree, activeDasha } = input;
  if (!dashaTree) {
    return [...out, "_Vimshottari dasha needs the birth instant and the Moon's longitude; it could not be computed for this chart._", ""];
  }

  const expert = input.expert;
  if (expert?.dashaBalance) {
    const { lord, years } = expert.dashaBalance;
    out.push(
      `**Balance at birth:** ${PLANET_NAMES[lord]} Mahadasha, ${fmtYMD(years)} remaining (of ${dashaTree[0] ? fmtYMD((dashaTree[0].end.getTime() - dashaTree[0].start.getTime()) / YEAR_MS) : DASH}). Years of 365.25 days.`,
      ""
    );
  }

  if (activeDasha) {
    out.push(...heading(3, "Running period at the report date"));
    const cs = expert?.currentSookshma;
    out.push(
      ...table(
        ["Level", "Lord", "Start", "End"],
        [
          ["Mahadasha", PLANET_NAMES[activeDasha.maha.lord], isoDate(activeDasha.maha.start), isoDate(activeDasha.maha.end)],
          ["Antardasha", PLANET_NAMES[activeDasha.antar.lord], isoDate(activeDasha.antar.start), isoDate(activeDasha.antar.end)],
          ["Pratyantardasha", PLANET_NAMES[activeDasha.pratyantar.lord], isoDate(activeDasha.pratyantar.start), isoDate(activeDasha.pratyantar.end)],
          ...(cs ? [["Sookshma", PLANET_NAMES[cs.lord], isoDate(cs.start), isoDate(cs.end)]] : []),
        ]
      )
    );
  }

  if (expert?.sookshma.length) {
    out.push(...heading(3, "Sookshma dashas (4th level) — running and next Pratyantardasha"));
    for (const { pratyantar, periods } of expert.sookshma) {
      const chain = activeDashaAt(dashaTree, pratyantar.start);
      const label = chain
        ? `${PLANET_NAMES[chain.maha.lord]}–${PLANET_NAMES[chain.antar.lord]}–${PLANET_NAMES[pratyantar.lord]}`
        : PLANET_NAMES[pratyantar.lord];
      out.push(`**${label}** (${isoDate(pratyantar.start)} to ${isoDate(pratyantar.end)})`, "");
      out.push(...table(["Sookshma", "Start", "End"], periods.map((s) => [PLANET_NAMES[s.lord], isoDateTime(s.start), isoDateTime(s.end)])));
    }
  }

  out.push(...heading(3, "Mahadasha sequence (whole 120-year cycle)"));
  out.push(
    ...table(
      ["#", "Mahadasha", "Start", "End", "Status"],
      dashaTree.map((md, i) => [
        i + 1,
        PLANET_NAMES[md.lord],
        isoDate(md.start),
        isoDate(md.end),
        activeDasha && activeDasha.maha === md
          ? "Current"
          : md.end < input.generatedAt
            ? "Past"
            : "Future",
      ])
    )
  );

  out.push(...heading(3, "Full three-level tree (Mahadasha → Antardasha → Pratyantardasha)"));
  for (const md of dashaTree) {
    out.push(
      ...heading(
        4,
        `${PLANET_NAMES[md.lord]} Mahadasha — ${isoDate(md.start)} to ${isoDate(md.end)}`
      )
    );
    const rows: (string | number)[][] = [];
    for (const ad of md.children ?? []) {
      for (const pd of ad.children ?? []) {
        rows.push([
          `${PLANET_NAMES[md.lord]}–${PLANET_NAMES[ad.lord]}`,
          PLANET_NAMES[pd.lord],
          isoDate(pd.start),
          isoDate(pd.end),
        ]);
      }
    }
    out.push(
      ...table(["Antardasha", "Pratyantardasha", "Start", "End"], rows)
    );
  }

  return out;
}

function transitSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "19. Transits at the report date");
  const { transits, sadeSati, generatedAt } = input;
  const detail = input.expert?.transit;
  if (detail) {
    out.push(`All nine grahas at ${detail.at.toISOString()}, read against the natal chart.`, "");
    return [...out, ...transitDetailLines(detail, input)];
  }
  if (!transits) {
    return [...out, "_Transits could not be computed for this chart._", ""];
  }
  out.push(`Positions for ${isoDate(generatedAt)}, read against the natal chart.`, "");
  out.push(
    ...table(
      ["Planet", "Sign", "Degree", "Motion", "House from Lagna", "House from Moon"],
      transits.map((t) => [
        planetName(t.id),
        signName(t.sign),
        fmtDMS(t.degInSign),
        t.retrograde ? "Retrograde" : "Direct",
        t.houseFromLagna,
        t.houseFromMoon,
      ])
    )
  );
  out.push(
    `**Sade Sati:** ${sadeSati ? `running, ${sadeSati} phase` : "not running at this date"}.`,
    ""
  );
  return out;
}

function speculationSection(report: SpeculationReport, sectionNumber: number): string[] {
  const out = heading(2, `${sectionNumber}. Speculation`);
  out.push(
    ...table(
      ["Field", "Value"],
      [
        ["Headline", report.headline],
        ["Score", report.score !== undefined ? `${Math.round(report.score)}/100` : DASH],
        ["Verdict", report.verdict ?? DASH],
        ["Confidence", `${Math.round(report.confidence)}%`],
      ]
    )
  );
  out.push(...heading(3, "Axes"));
  out.push(...table(["Axis", "Score", "Reading"], report.axes.map((a) => [a.label, Math.round(a.score), a.reading])));
  out.push(...heading(3, "Instrument fit"));
  out.push(...table(["Instrument", "Score", "Verdict"], report.instruments.map((i) => [i.label, Math.round(i.score), i.verdict])));
  out.push(...heading(3, "Suggested split"));
  out.push(...table(["Instrument", "Percent"], report.split.map((s) => [s.label, `${s.percent}%`])));
  out.push(...heading(3, "Significators"));
  out.push(
    ...table(
      ["Planet", "Roles", "Sign", "House", "Dignity", "Nakshatra", "Nakshatra Lord", "Relation", "Gandanta"],
      report.significators.map((s) => [
        PLANET_NAMES[s.id],
        s.roles.join("; "),
        SIGNS[s.sign],
        s.house,
        DIGNITY_LABELS[s.dignity],
        nakshatraName(s.nakshatra),
        PLANET_NAMES[s.nakshatraLord],
        s.relation,
        s.gandanta ? "Yes" : "No",
      ])
    )
  );
  return out;
}

function intimacySection(report: IntimacyReport, sectionNumber: number): string[] {
  const out = heading(2, `${sectionNumber}. Intimacy`);
  out.push(
    ...table(
      ["Field", "Value"],
      [
        ["Headline", report.headline],
        ["Score", report.score !== undefined ? `${Math.round(report.score)}/100` : DASH],
        ["Verdict", report.verdict ?? DASH],
        ["Confidence", `${Math.round(report.confidence)}%`],
      ]
    )
  );
  out.push(...heading(3, "Facets"));
  out.push(...table(["Facet", "Score", "Reading"], report.facets.map((f) => [f.label, Math.round(f.score), f.reading])));
  out.push(...heading(3, "Yoni reading (from the Moon's nakshatra)"));
  out.push(
    ...table(
      ["Field", "Value"],
      [
        ["Nakshatra", nakshatraName(report.yoni.nakshatra)],
        ["Yoni", report.yoni.yoni],
        ["Gana", report.yoni.gana],
        ["Appetite", report.yoni.appetite],
        ["Style", report.yoni.style],
        ["Clashing nakshatras", report.yoni.clashesWith.join(", ") || DASH],
      ]
    )
  );
  out.push(...heading(3, "Combinations detected"));
  out.push(...table(["Combination", "Weight", "Effect"], report.combinations.map((c) => [c.name, c.weight, c.text])));
  out.push(...heading(3, "Drishti on the desire houses"));
  out.push(
    ...table(
      ["Target", "From", "Aspect (inclusive count)", "Strength (virupas)"],
      report.drishti.map((d) => [d.target, PLANET_NAMES[d.from], d.offset, round1(d.strength)])
    )
  );
  return out;
}

function specialPointsSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "6. Special Points — Upagrahas, Special Lagnas, Yogi and Bhrigu Bindu");
  const sp = input.expert?.special;
  if (!sp) {
    return [
      ...out,
      "_Special points need the birth instant, coordinates and a Sun that rose and set on the date; they could not be computed for this chart._",
      "",
    ];
  }
  out.push(
    ...table(
      ["Point", "Longitude", "Nakshatra (Pada)", "Nakshatra Lord", "House", "Rule"],
      sp.points.map((p) => [
        p.name,
        fmtAbsolute(p.longitude),
        `${nakshatraName(p.nakshatra)} (${p.pada})`,
        PLANET_NAMES[NAKSHATRA_LORD_OF(p.nakshatra)],
        p.house,
        p.note,
      ])
    )
  );
  out.push(
    ...table(
      ["Derived", "Value"],
      [
        ["Indu Lagna (wealth)", `${signName(sp.induLagna.sign)} — house ${sp.induLagna.house} (kala sum ${sp.induLagna.kalaSum})`],
        ["Yogi planet (nakshatra lord of the Yogi point)", planetName(sp.yogi.yogi)],
        ["Duplicate Yogi (sign lord of the Yogi point)", planetName(sp.yogi.duplicateYogi)],
        ["Avayogi (nakshatra lord of the Avayogi point)", planetName(sp.yogi.avayogi)],
      ]
    )
  );
  return out;
}

const NAKSHATRA_LORD_OF = (n: number): PlanetId => NAKSHATRA_LORDS[n];

function yoginiSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "17. Yogini Dasha (36-year cycle)");
  const tree = input.expert?.yogini;
  if (!tree) {
    return [...out, "_Yogini dasha needs the birth instant and the Moon's longitude; it could not be computed for this chart._", ""];
  }
  const t = input.generatedAt.getTime();
  out.push(
    "Opening yogini = (birth nakshatra number + 3) mod 8, with the unelapsed fraction of the Moon's nakshatra as the balance. Antardashas run from the mahadasha's own yogini; each lasts MD years × AD years / 36. Cross-check against Vimshottari: an event is firmest when both systems point to it.",
    ""
  );
  out.push(
    ...table(
      ["#", "Yogini", "Lord", "Years", "Start", "End", "Status"],
      tree.map((p, i) => [
        i + 1, p.yogini.name, PLANET_NAMES[p.yogini.lord], p.yogini.years, isoDate(p.start), isoDate(p.end),
        t >= p.start.getTime() && t < p.end.getTime() ? "Current" : p.end.getTime() <= t ? "Past" : "Future",
      ])
    )
  );
  const current = tree.find((p) => t >= p.start.getTime() && t < p.end.getTime());
  if (current?.children) {
    out.push(...heading(3, `Antardashas of the running ${current.yogini.name} (${PLANET_NAMES[current.yogini.lord]}) dasha`));
    out.push(
      ...table(
        ["Antardasha", "Lord", "Start", "End", "Status"],
        current.children.map((a) => [
          a.yogini.name, PLANET_NAMES[a.yogini.lord], isoDate(a.start), isoDate(a.end),
          t >= a.start.getTime() && t < a.end.getTime() ? "Current" : a.end.getTime() <= t ? "Past" : "Future",
        ])
      )
    );
  }
  return out;
}

function charaSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "18. Chara Dasha (Jaimini sign dasha, K.N. Rao method)");
  const tree = input.expert?.chara;
  if (!tree) {
    return [...out, "_Chara dasha needs the birth instant; it could not be computed for this chart._", ""];
  }
  const lagna = input.chart.ascendant.sign;
  const t = input.generatedAt.getTime();
  out.push(
    "Starts at birth from the Lagna sign, running zodiacally when the 9th from the Lagna is a savya sign (Ar, Ta, Ge, Li, Sc, Sg), in reverse otherwise. Years = count from the sign to its lord (forward for savya, backward otherwise) minus one; lord in the sign = 12; +1 exalted lord, −1 debilitated lord. Scorpio/Aquarius use the stronger co-lord. Second cycle = 12 − first-cycle years.",
    ""
  );
  out.push(
    ...table(
      ["#", "Sign", "House", "Lord used", "Years", "Cycle", "Start", "End", "Status"],
      tree.map((p, i) => [
        i + 1, signName(p.sign), houseOfSign(p.sign, lagna), PLANET_NAMES[p.lord], p.years, p.cycle,
        isoDate(p.start), isoDate(p.end),
        t >= p.start.getTime() && t < p.end.getTime() ? "Current" : p.end.getTime() <= t ? "Past" : "Future",
      ])
    )
  );
  const current = tree.find((p) => t >= p.start.getTime() && t < p.end.getTime());
  if (current) {
    out.push(...heading(3, `Antardashas of the running ${SIGNS[current.sign]} dasha`));
    out.push("Twelve equal parts beginning from the sign after the dasha sign (reverse for an apasavya dasha sign), so the dasha sign's own antardasha comes last.", "");
    out.push(
      ...table(
        ["Antardasha sign", "House", "Start", "End", "Status"],
        current.antardashas.map((a) => [
          SIGNS[a.sign], houseOfSign(a.sign, lagna), isoDate(a.start), isoDate(a.end),
          t >= a.start.getTime() && t < a.end.getTime() ? "Current" : a.end.getTime() <= t ? "Past" : "Future",
        ])
      )
    );
  }
  return out;
}

const periodStatus = (t: number, start: Date, end: Date) =>
  t >= start.getTime() && t < end.getTime() ? "Current" : end.getTime() <= t ? "Past" : "Future";

function ashtottariSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "18a. Ashtottari Dasha (108-year cycle)");
  const moon = input.chart.planets.find((p) => p.id === "Mo");
  if (!input.chart.birthUtc || !moon) {
    return [...out, "_Ashtottari dasha needs the birth instant and the Moon's longitude; it could not be computed for this chart._", ""];
  }
  const tree = ashtottariDasha(moon.longitude, input.chart.birthUtc);
  const app = ashtottariApplicability(input.chart, isDayBirth(input.chart));
  const t = input.generatedAt.getTime();
  out.push(
    "BPHS: eight lords (no Ketu) — Sun 6, Moon 15, Mars 8, Mercury 17, Saturn 10, Jupiter 19, Rahu 12, Venus 21 years — counted from Ardra in groups of 4/3/4/3…, with Abhijit as the 28th nakshatra. Each nakshatra holds an equal share of its lord's years; the balance is the unelapsed share. AD = MD years × AD lord's years / 108, from the MD lord.",
    "",
    `**Applicability:** ${app.rahuRule || app.pakshaRule ? "indicated" : "not indicated by BPHS's tests"} — ${app.detail}`,
    ""
  );
  out.push(
    ...table(
      ["#", "Lord", "Start", "End", "Status"],
      tree.map((p, i) => [i + 1, PLANET_NAMES[p.lord], isoDate(p.start), isoDate(p.end), periodStatus(t, p.start, p.end)])
    )
  );
  const current = tree.find((p) => t >= p.start.getTime() && t < p.end.getTime());
  if (current?.children) {
    out.push(...heading(3, `Antardashas of the running ${PLANET_NAMES[current.lord]} dasha`));
    out.push(
      ...table(
        ["Antardasha", "Start", "End", "Status"],
        current.children.map((a) => [PLANET_NAMES[a.lord], isoDate(a.start), isoDate(a.end), periodStatus(t, a.start, a.end)])
      )
    );
  }
  return out;
}

function narayanaSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "18b. Narayana Dasha (Jaimini phalita dasha)");
  if (!input.chart.birthUtc) {
    return [...out, "_Narayana dasha needs the birth instant; it could not be computed for this chart._", ""];
  }
  const info = narayanaDasha(input.chart, input.chart.birthUtc);
  const lagna = input.chart.ascendant.sign;
  const t = input.generatedAt.getTime();
  out.push(
    "PVR Narasimha Rao's rules: opens from the stronger of the Lagna and the 7th; odd signs run forward, even signs backward (Saturn in the opening sign forces forward, Ketu reverses). Movable signs progress consecutively, fixed signs by every 6th, dual signs by kendras. Years as in Chara dasha; second cycle = 12 − first. Mahadashas only.",
    "",
    `**Opening:** ${signName(info.opening.sign)}, stronger than ${signName(info.opening.over)} by ${info.opening.reason}. **Direction:** ${info.forward ? "zodiacal" : "reverse"} (${info.directionReason}).`,
    ""
  );
  out.push(
    ...table(
      ["#", "Sign", "House", "Lord used", "Years", "Cycle", "Start", "End", "Status"],
      info.periods.map((p, i) => [
        i + 1, signName(p.sign), houseOfSign(p.sign, lagna), PLANET_NAMES[p.lord], p.years, p.cycle,
        isoDate(p.start), isoDate(p.end), periodStatus(t, p.start, p.end),
      ])
    )
  );
  return out;
}

function kalachakraSection(input: MarkdownReportInput): string[] {
  const out = heading(2, "18c. Kalachakra Dasha (nakshatra-pada sign dasha)");
  const moon = input.chart.planets.find((p) => p.id === "Mo");
  if (!input.chart.birthUtc || !moon) {
    return [...out, "_Kalachakra dasha needs the birth instant and the Moon's longitude; it could not be computed for this chart._", ""];
  }
  const periods = kalachakraDasha(moon.longitude, input.chart.birthUtc);
  const lagna = input.chart.ascendant.sign;
  const t = input.generatedAt.getTime();
  const first = periods[0];
  out.push(
    "BPHS: each of the 108 padas owns nine dasha signs; sign years are fixed by the sign's lord (Ar/Sc 7, Ta/Li 16, Ge/Vi 9, Cn 21, Le 5, Sg/Pi 10, Cp/Aq 4). The balance is the unelapsed fraction of the Moon's pada × that pada's paramayus; after the ninth sign the dasha continues into the next pada. Named leaps (gati) are listed. Mahadashas only.",
    "",
    `**Opening pada:** ${NAKSHATRAS[first.nakshatra]} pada ${first.pada + 1} (${first.savya ? "savya" : "apasavya"}).`,
    ""
  );
  out.push(
    ...table(
      ["#", "Sign", "House", "Years", "Nakshatra pada", "Gati", "Start", "End", "Status"],
      periods.map((p, i) => [
        i + 1, signName(p.sign), houseOfSign(p.sign, lagna), p.years, `${NAKSHATRAS[p.nakshatra]} ${p.pada + 1}`,
        p.gati ?? DASH, isoDate(p.start), isoDate(p.end), periodStatus(t, p.start, p.end),
      ])
    )
  );
  return out;
}

const SATURN_STANCE_LABEL: Record<NonNullable<ExpertLayers["transit"]>["saturnStance"] & string, string> = {
  "sadeSati-rising": "Sade Sati — rising phase (12th from the Moon)",
  "sadeSati-peak": "Sade Sati — peak phase (over the Moon)",
  "sadeSati-setting": "Sade Sati — setting phase (2nd from the Moon)",
  "kantaka-4": "Kantaka Shani (4th from the Moon)",
  "kantaka-10": "Kantaka Shani (10th from the Moon)",
  ashtama: "Ashtama Shani (8th from the Moon)",
};

/** The full gochara picture when the expert layers are present. */
function transitDetailLines(detail: NonNullable<ExpertLayers["transit"]>, input: MarkdownReportInput): string[] {
  const out: string[] = [];
  const tz = input.chart.meta.timezone;
  out.push(
    ...table(
      ["Planet", "Sign", "Degree", "Nakshatra (Pada)", "Motion", "Speed", "House from Lagna", "House from Moon", "Gochara (from Moon)", "Vedha by", "Own BAV bindus", "SAV", "Kakshya (lord · bindu)"],
      detail.rows.map((r) => [
        planetName(r.id),
        signName(r.sign),
        fmtDMS(r.longitude % 30),
        `${nakshatraName(r.nakshatra)} (${r.pada})`,
        r.retrograde ? "Retrograde" : "Direct",
        `${r.speed.toFixed(4)}°/day`,
        r.houseFromLagna,
        r.houseFromMoon,
        r.gochara.auspicious ? (r.gochara.vedhaBy ? "Favourable — cancelled by vedha" : "Favourable") : r.gochara.value < 0 ? "Unfavourable" : "Neutral",
        r.gochara.vedhaBy ? PLANET_NAMES[r.gochara.vedhaBy] : DASH,
        r.bav ?? "N/A (node)",
        r.sav,
        r.kakshya
          ? `${r.kakshya.index}: ${r.kakshya.lord === "As" ? "Lagna" : PLANET_NAMES[r.kakshya.lord]} · ${r.kakshya.bindu ? "bindu" : "no bindu"}`
          : DASH,
      ])
    )
  );
  out.push(
    "Gochara is judged from the natal Moon with the Phaladeepika vedha table (Rahu/Ketu by the upachaya convention, no vedha). BAV/SAV are the natal Ashtakavarga values of the sign being transited: 4+ own-BAV bindus and SAV 28+ support the transit. Kakshya = which 3°45' eighth of the sign the planet is in; a planet gives results while crossing a kakshya whose lord contributed a bindu.",
    ""
  );

  out.push(...heading(3, "Moon-based day quality and slow-planet triggers"));
  out.push(
    ...table(
      ["Measure", "Value"],
      [
        ["Tara Bala", `${detail.tara.name} (${detail.tara.tara} of 9; transit Moon is the ${ordinal(detail.tara.count)} nakshatra from the Janma nakshatra) — ${detail.tara.favourable ? "favourable" : "unfavourable"}`],
        ["Chandra Bala", `Transit Moon in the ${ordinal(detail.chandraBala.house)} from the natal Moon — ${detail.chandraBala.favourable ? "favourable" : "unfavourable"}`],
        ["Saturn's stance from the Moon", detail.saturnStance ? SATURN_STANCE_LABEL[detail.saturnStance] : "No Sade Sati, Kantaka or Ashtama Shani"],
        ["Jupiter–Saturn double transit on houses (from Lagna)", detail.doubleTransit.fromLagna.join(", ") || DASH],
        ["Jupiter–Saturn double transit on houses (from Moon)", detail.doubleTransit.fromMoon.join(", ") || DASH],
      ]
    )
  );

  out.push(...heading(3, "Transit contacts with natal points (within 3°)"));
  out.push(
    ...table(
      ["Transit", "Natal point", "Contact", "Orb"],
      detail.contacts.map((c) => [
        PLANET_NAMES[c.transit],
        c.natal === "As" ? "Ascendant" : PLANET_NAMES[c.natal],
        c.kind,
        `${c.orb.toFixed(2)}°`,
      ])
    )
  );

  out.push(...heading(3, "Sade Sati periods (whole life)"));
  out.push("Phase dates can overlap: when Saturn retrogrades back across a sign boundary, each phase is shown with its full outer bounds.", "");
  out.push(
    ...table(
      ["#", "Start", "End", "Phases", "Status"],
      detail.sadeSati.map((p) => [
        p.index,
        p.clippedStart ? `before ${isoDate(p.start)}` : isoDate(p.start),
        p.clippedEnd ? `after ${isoDate(p.end)}` : isoDate(p.end),
        p.phases.map((ph) => `${ph.phase} (${SIGNS[ph.sign]}) ${isoDate(ph.start)} → ${isoDate(ph.end)}`).join("; "),
        p.status,
      ])
    )
  );

  out.push(...heading(3, `Sign ingresses ${isoDate(detail.window.from)} → ${isoDate(detail.window.ingressTo)} (Mars, Jupiter, Saturn, Rahu, Ketu)`));
  out.push(
    ...table(
      ["Date", "Planet", "From", "To", "Motion"],
      detail.ingresses.map((e) => [
        `${dateIn(e.date, tz)} ${clockIn(e.date, tz)}`,
        PLANET_NAMES[e.id],
        SIGNS[e.fromSign],
        SIGNS[e.toSign],
        e.retrograde ? "Retrograde" : "Direct",
      ])
    )
  );

  out.push(...heading(3, `Retrograde periods ${isoDate(detail.window.from)} → ${isoDate(detail.window.retroTo)}`));
  out.push(
    ...table(
      ["Planet", "Retrograde from", "Direct again"],
      detail.retrogrades.map((r) => [
        PLANET_NAMES[r.id],
        r.start.getTime() <= detail.window.from.getTime() ? `already retrograde (${isoDate(r.start)})` : isoDate(r.start),
        r.end.getTime() >= detail.window.retroTo.getTime() ? `after ${isoDate(r.end)}` : isoDate(r.end),
      ])
    )
  );
  return out;
}

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

export function buildMarkdownReport(input: MarkdownReportInput): string {
  const name = input.chart.meta.name?.trim() || "Unnamed chart";

  const lines: string[] = [
    `# Vedic Birth Chart — ${name}`,
    "",
    "Generated by Jyotisha Studio. Sidereal positions from an astronomy-engine ephemeris; most tables are the same computation the app displays on screen; the expert layers (special points, Sookshma, Yogini and Chara dasha, extended yogas and doshas, the full gochara picture) are computed for this export by the same engine.",
    "",
    ...birthDetails(input),
    "---",
    "",
    ...panchangSection(input),
    "---",
    "",
    ...coreSignatures(input),
    "---",
    "",
    ...houseLords(input),
    "---",
    "",
    ...planetaryPositions(input),
    "---",
    "",
    ...specialPointsSection(input),
    "---",
    "",
    ...aspectsSection(input),
    "---",
    "",
    ...vargaSection(input),
    "---",
    "",
    ...doshaSection(input),
    "---",
    "",
    ...yogaSection(input),
    "---",
    "",
    ...friendshipSection(input),
    "---",
    "",
    ...shadbalaSection(input),
    "---",
    "",
    ...bhavaBalaSection(input),
    "---",
    "",
    ...ashtakavargaSection(input),
    "---",
    "",
    ...jaiminiSection(input),
    "---",
    "",
    ...dashaSection(input),
    "---",
    "",
    ...yoginiSection(input),
    "---",
    "",
    ...charaSection(input),
    "---",
    "",
    ...ashtottariSection(input),
    "---",
    "",
    ...narayanaSection(input),
    "---",
    "",
    ...kalachakraSection(input),
    "---",
    "",
    ...transitSection(input),
  ];

  let nextSection = 20;
  if (input.speculation) {
    lines.push("---", "", ...speculationSection(input.speculation, nextSection));
    nextSection += 1;
  }
  if (input.intimacy) {
    lines.push("---", "", ...intimacySection(input.intimacy, nextSection));
  }

  lines.push(
    "---",
    "",
    "_For guidance, not determinism. Classical rules are implemented as published; where sources disagree the app's choice is documented in ENGINE.md._",
    ""
  );

  return lines.join("\n");
}

/** Filename for the downloaded document: slugged name plus the birth date. */
export function markdownReportFilename(chart: ChartData): string {
  const slug = (chart.meta.name?.trim() || "chart")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "chart";
  const date = chart.meta.localDateTime?.split(" ")[0] ?? "undated";
  return `vedic-chart-${slug}-${date}.md`;
}
