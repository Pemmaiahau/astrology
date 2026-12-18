import { oneSentence } from "@/data/interpretations/brief";
import type { CautionsReport } from "@/data/interpretations/cautions";
import type { LuckyReport } from "@/data/interpretations/lucky";
import { PART_BUILDERS, type ReadingContext, type ReadingPart, type ReadingSubsection } from "@/data/interpretations/reading";
import { houseState } from "@/data/interpretations/reading/judge";
import type { HouseInterpretation } from "@/data/interpretations/synthesis";
import { NAKSHATRAS, PLANET_NAMES, SIGNS } from "@/utils/astrology/constants";
import { activeDashaAt } from "@/utils/astrology/dasha";
import { stableConfidence, type VerdictStability } from "@/data/interpretations/stability";

/**
 * The client report: the Interpretation tab written up the way a consulting
 * astrologer hands a reading over: the Rashi chart, then the life areas in
 * plain language, with the calculation figures left out.
 *
 * It computes no astrology. Every sentence comes from the same builders the
 * tab renders (the twelve reading parts, the yogas, the cautions, the lucky
 * factors and the house-by-house reading); this module only chooses, orders
 * and cleans them. `cleanText` strips the working that belongs in the
 * technical export (Shadbala ratios, SAV and Bhava Bala figures, divisional-
 * chart references, degrees, the Chara and Yogini cross-checks, citations)
 * clause by clause, so the reading around them survives.
 *
 * The output is Markdown in the subset `pdfReport.ts` lays out.
 */

export interface ReadingReportInput {
  rc: ReadingContext;
  houses: HouseInterpretation[];
  cautions: CautionsReport | null;
  lucky: LuckyReport | null;
  /** The ±10-minute verdict check; verdicts that change are marked uncertain. */
  stability?: VerdictStability | null;
}

/** Calculation working: a sentence that still holds one of these after the clause rewrites is dropped. */
const TECH =
  /Shadbala|\bSAV\b|Bhava Bala|\brupas?\b|Drik Bala|Cheshta|Argala|Virodha|\bD\d{1,2}\b|\bA\d{1,2}\b|Navamsa|Karakamsa|Jaimini|\bChara\b|Yogini|Sookshma|Pratyantar|avastha|Vimshopaka|Ashtakavarga|bindu|\d+°|\d+'|\bpada\b|\brank \d|×|out of 100|scan rates|Bhratrikaraka|Matrikaraka|Pitrikaraka|Amatyakaraka|\bobstructs? it\b|Overall condition:/;
/** Source citations: kept in the technical export and the tab, not in the client report. */
const CITE = /\bBPHS\b|Ch\. \d|Sutras|Upadesa|Phaladeepika|Saravali|Prasna Marga|Muhurta Chintamani/;

/** Splits at `sep` only where no parenthesis is open. */
function splitTop(s: string, sep: RegExp): string[] {
  const out: string[] = [];
  let depth = 0;
  let last = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      const m = sep.exec(s.slice(i));
      if (m && m.index === 0) {
        out.push(s.slice(last, i));
        i += m[0].length - 1;
        last = i + 1;
      }
    }
  }
  out.push(s.slice(last));
  return out;
}

/** Removes every parenthetical whose content is calculation working or a citation, nested ones included. */
function dropTechParens(s: string): string {
  let out = "";
  let i = 0;
  while (i < s.length) {
    if (s[i] !== "(") {
      out += s[i++];
      continue;
    }
    let depth = 0;
    let j = i;
    for (; j < s.length; j++) {
      if (s[j] === "(") depth++;
      else if (s[j] === ")" && --depth === 0) break;
    }
    const inner = s.slice(i + 1, j);
    if (TECH.test(inner) || CITE.test(inner)) {
      // A dropped aside that also dated the period keeps its end date.
      const until = /\bto [A-Z][a-z]{2,4} \d{4}\b/.exec(inner);
      out = out.replace(/\s+$/, "") + (until ? ` (${until[0]})` : "");
      i = j + 1;
    } else {
      out += `(${dropTechParens(inner)})`;
      i = j + 1;
    }
  }
  return out;
}

/** Sentences, split only where no parenthesis is open. */
function splitSentences(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let last = 0;
  for (let i = 1; i < s.length - 1; i++) {
    const c = s[i];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0 && /\s/.test(c) && /[.!?]/.test(s[i - 1]) && /[A-Z"“_*]/.test(s[i + 1])) {
      out.push(s.slice(last, i));
      last = i + 1;
    }
  }
  out.push(s.slice(last));
  return out;
}

const joinAnd = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Marks a passage whose only timing came from the cut cross-check systems. */
const NO_PERIOD = "\u0000";

/** "A (…), Chara B (…) and Yogini C (…) all point to X." keeps only the Vimshottari periods. */
function pruneAgreement(sentence: string): string | null {
  const at = sentence.indexOf(" all point to ");
  if (at < 0) return sentence;
  const items = splitTop(sentence.slice(0, at), /^(?:, and |, | and )(?=[A-Z])/)
    .map((x) => x.trim())
    .filter((x) => x && !/^(?:Chara|Yogini)\b/.test(x));
  if (!items.length) return NO_PERIOD;
  return `${joinAnd(items)} ${items.length > 1 ? "all point" : "points"} to ${sentence.slice(at + 14)}`;
}

/**
 * One passage of the reading with the calculation working taken out, or null
 * when nothing readable is left.
 */
export function cleanText(text: string): string | null {
  let s = text
    // Cross-check clauses that name the Chara or Yogini system.
    .replace(/,? together with Chara [A-Z][a-z]+ \([^()]*\)/g, "")
    .replace(/,? inside Chara [A-Z][a-z]+ \([^()]*\)/g, "")
    .replace(/,? though (?:Chara|Yogini)[^.;]*?touches it/g, "")
    // The 3rd and 4th dasha levels.
    .replace(/;\s*[A-Z][a-z]+ (?:Pratyantardasha|Sookshma)[^;.]*/g, "")
    // The count of agreeing systems no longer holds once two of them are cut.
    .replace(/\b(?:Two|Three|Four|Five) systems agree\.\s*/g, "")
    // Divisional-chart positions inside a sentence about the Rashi chart.
    .replace(/ is in the D\d+ \d+(?:st|nd|rd|th) and /g, " ")
    .replace(/,? (?:and )?in the D\d+ (?:\d+(?:st|nd|rd|th)|Lagna)/g, "")
    // Strength ratios and exact degrees.
    .replace(/(?<!\bis),? at \d+(?:\.\d+)?×(?: its Shadbala requirement)?/g, "")
    .replace(/ that meets its Shadbala requirement(?: \([^()]*\))?/g, " with the strength to deliver")
    .replace(/ at \d+°\d+'(?: ([A-Z][a-z]+))?/g, (_m, sign?: string) => (sign ? ` in ${sign}` : ""));
  s = dropTechParens(s);

  const sentences = splitSentences(s)
    .map((x) => x.trim())
    .filter(Boolean)
    .map(pruneAgreement)
    .filter((x): x is string => x !== null)
    .filter((x) => !TECH.test(x) && !CITE.test(x));
  if (sentences.includes(NO_PERIOD)) return null;
  const out = sentences.join(" ").replace(/\s+([,.;:])/g, "$1").replace(/\s{2,}/g, " ").trim();
  return out && /[A-Za-z]/.test(out) && !/^[A-Za-z]+:$/.test(out) ? out : null;
}

const cleanAll = (xs: string[]) => [...new Set(xs.map(cleanText).filter((x): x is string => x !== null))];

/** Headings lose their technical asides and any aside too long to scan. */
function cleanHeading(h: string): string {
  return dropTechParens(h).replace(/\s*\([^()]{45,}\)/g, "").trim();
}

const SUB_TITLES: Record<string, string> = {
  Supporting: "What works in your favour",
  Opposing: "What needs care",
  "Timing: past": "Looking back",
  "Timing: now": "The present period",
  "Timing: ahead": "The years ahead",
};

const PART_TITLES: Record<string, string> = {
  personality: "Your nature and personality",
  career: "Career, profession and status",
  wealth: "Wealth, income and property",
  marriage: "Marriage, spouse and relationships",
  foreign: "Foreign travel and settlement",
  health: "Health and well-being",
  children: "Children",
  education: "Education and learning",
  siblings: "Siblings, courage and initiative",
  parents: "Parents: mother and father",
  spirituality: "Spirituality and the inner life",
  timing: "The periods of your life",
};

function bullets(lines: string[], items: string[]) {
  for (const b of items) lines.push(`- ${b}`);
  if (items.length) lines.push("");
}

function subsection(lines: string[], s: ReadingSubsection, title?: string) {
  const lead = cleanAll(s.lead);
  const items = cleanAll(s.bullets);
  if (!lead.length && !items.length) return;
  lines.push(`### ${title ?? cleanHeading(s.heading)}`, "");
  for (const l of lead) lines.push(l, "");
  bullets(lines, items);
}

/** A life-area part: the verdict first, then the evidence in plain words, then timing. */
function lifePart(lines: string[], n: number, part: ReadingPart, stability?: VerdictStability | null) {
  const gateExtra: string[] = [];
  lines.push(`## ${n}. ${PART_TITLES[part.key] ?? part.title}`, "");
  const verdict = part.subsections.find((s) => s.heading.startsWith("Verdict"));
  if (verdict) {
    const word = verdict.heading.replace(/^Verdict:\s*/, "");
    // The verdict text, the "both sides" statement and the confidence reason
    // are printed whole: a conflict or a reason must never be filtered away.
    const lead = verdict.lead.filter((l) => !l.startsWith("Both sides:"));
    const both = verdict.lead.filter((l) => l.startsWith("Both sides:"));
    const text = cleanAll(lead).join(" ");
    lines.push(`**Overall: ${word}.** ${text}`, "");
    const flag = stability?.flags[part.key];
    if (flag) lines.push(`_${flag.text}_`, "");
    if (part.verdict) {
      const conf = stableConfidence(part.verdict.confidence, flag);
      lines.push(`_Confidence: ${conf}${flag ? ", lowered one step because the verdict depends on the exact birth time" : ""}._`, "");
      // The reason and both sides of any conflict go with the cited factors.
      gateExtra.push(`Confidence ${conf}: ${part.verdict.reason ?? "see the factors above"}.`, ...both);
    }
  } else {
    for (const p of cleanAll(part.summary)) lines.push(p, "");
  }
  const order = (h: string) => (h === "Supporting" ? 0 : h === "Opposing" ? 1 : h.startsWith("Timing") ? 3 : 2);
  const gate = part.subsections.find((s) => s.heading === "Gate check");
  const rest = part.subsections.filter((s) => s !== verdict && s !== gate).sort((a, b) => order(a.heading) - order(b.heading));
  if (gate && gate.bullets.length) {
    // The factors the verdict rests on, cited (Gate 0 to Gate 5).
    lines.push("### How this verdict was reached", "");
    bullets(lines, [...gate.bullets, ...gateExtra].map((b) => b.replace(/\s{2,}/g, " ")));
  }
  for (const s of rest) {
    if (s.heading === "Timing: now" && !cleanAll(s.bullets).length) {
      lines.push(`### ${SUB_TITLES[s.heading]}`, "", "- The main planetary period now running is not focused on this area; it stays in the background for the present.", "");
      continue;
    }
    subsection(lines, s, SUB_TITLES[s.heading]);
  }
}

function personalityPart(lines: string[], n: number, part: ReadingPart) {
  lines.push(`## ${n}. ${PART_TITLES.personality}`, "");
  for (const p of cleanAll(part.summary)) lines.push(p, "");
  for (const s of part.subsections) subsection(lines, s);
}

function timingPart(lines: string[], n: number, part: ReadingPart) {
  lines.push(`## ${n}. ${PART_TITLES.timing}`, "");
  lines.push(
    "Vedic astrology times events through the dasha system: a sequence of planetary periods (Mahadashas), each divided into sub-periods (Antardashas). Each period brings forward the planet that rules it.",
    ""
  );
  for (const s of part.subsections) {
    const title = s.heading.startsWith("Now:") ? "The period you are in now" : undefined;
    subsection(lines, s, title);
  }
}

const ADVERSE_YOGA = ["kemadruma", "shakata", "daridra", "kala-sarpa"];

function yogaSection(lines: string[], n: number, rc: ReadingContext) {
  const all = [
    ...rc.yogas.map((y) => ({ name: y.name, planets: y.planets, text: y.description, adverse: ADVERSE_YOGA.some((k) => y.key.startsWith(k)) && !y.name.includes("cancelled") })),
    ...rc.extended.map((y) => ({ name: y.name, planets: y.planets, text: y.description, adverse: (y.kind === "dosha" && !y.cancelled) || Boolean(y.adverse) })),
  ];
  if (!all.length) return;
  lines.push(`## ${n}. Special combinations (yogas) in your chart`, "");
  lines.push("Yogas are particular planetary combinations the classical texts single out. Each one colours the areas of life its planets touch.", "");
  const row = (y: (typeof all)[number]) => {
    const cleaned = cleanText(y.text);
    const text = cleaned ? oneSentence(cleaned) : null;
    const who = y.planets.length ? ` (${y.planets.map((p) => PLANET_NAMES[p]).join(", ")})` : "";
    return `**${y.name}**${who}${text ? `: ${text}` : ""}`;
  };
  const good = all.filter((y) => !y.adverse);
  const hard = all.filter((y) => y.adverse);
  if (good.length) {
    lines.push("### Supportive combinations", "");
    bullets(lines, good.map(row));
  }
  if (hard.length) {
    lines.push("### Combinations that ask for care", "");
    bullets(lines, hard.map(row));
  }
}

function cautionSection(lines: string[], n: number, report: CautionsReport) {
  lines.push(`## ${n}. Things to watch, and what helps`, "");
  const head = cleanText(report.headline);
  if (head) lines.push(head, "");
  report.cautions.forEach((c, i) => {
    const text = cleanText(c.caution.text);
    const help = cleanText(c.counterMeasure);
    if (!text) return;
    const first = oneSentence(text);
    const rest = text.slice(first.length).trim();
    lines.push(`- **${first}**${rest ? ` ${rest}` : ""}`);
    if (help) lines.push(`**What helps:** ${help}`);
    lines.push("");
    void i;
  });
}

function luckySection(lines: string[], n: number, report: LuckyReport) {
  const v = report.combined;
  lines.push(`## ${n}. Favourable colours, days, numbers and directions`, "");
  const head = cleanText(report.headline);
  if (head) lines.push(head, "");
  lines.push("| | For you |", "|---|---|");
  const row = (k: string, xs: (string | number)[]) => xs.length && lines.push(`| ${k} | ${xs.join(", ")} |`);
  row("Favourable days", v.days);
  row("Favourable colours", v.colours);
  row("Favourable numbers", v.numbers);
  row("Favourable directions", v.directions);
  row("Colours to use sparingly", report.jyotishaVerdict.avoidColours);
  lines.push("");
  const gem = cleanText(report.gemstoneNote);
  if (gem) lines.push(`**Gemstones.** ${gem}`, "");
  lines.push("These are traditional preferences that tilt the odds slightly. They are not rules that decide outcomes.", "");
}

const GRADE_WORD = { strong: "Strong", mixed: "Mixed", weak: "Needs care" } as const;

function houseSection(lines: string[], n: number, rc: ReadingContext, houses: HouseInterpretation[]) {
  if (!houses.length) return;
  lines.push(`## ${n}. Your twelve houses in detail`, "");
  lines.push(
    "Each house of the chart governs one area of life. Below, each house is read from its sign, the planets in it, the condition of its ruling planet and the planets that aspect it.",
    ""
  );
  for (const h of houses) {
    const grade = houseState(rc, h.house).grade;
    lines.push(`### ${h.title} · ${GRADE_WORD[grade]}`, "");
    for (const p of cleanAll(h.paragraphs)) lines.push(p, "");
  }
}

const GLOSSARY: [string, string][] = [
  ["Lagna (Ascendant)", "The sign rising in the east at the moment of birth. It sets the twelve houses of the chart and describes the self and the body."],
  ["House", "One of twelve divisions of the chart, each governing an area of life: the 7th marriage, the 10th career, and so on."],
  ["Lord (ruler)", "The planet that owns the sign on a house. Its condition decides how that house's matters turn out."],
  ["Kendra, trikona, dusthana", "The angular houses (1, 4, 7, 10), the fortunate houses (1, 5, 9), and the difficult houses (6, 8, 12)."],
  ["Aspect (drishti)", "The influence a planet casts on another house or planet. Every planet aspects the 7th from itself; Mars, Jupiter, Saturn and the nodes have special aspects too."],
  ["Yogakaraka", "The single most helpful planet for a given Lagna, ruling both an angular and a fortunate house."],
  ["Karaka", "The natural significator of a matter: Venus for marriage, Jupiter for children and wisdom, the Sun for the father, the Moon for the mother."],
  ["Mahadasha, Antardasha", "The main planetary period and its sub-periods, which time when the chart's promises come to life."],
  ["Transit (gochara)", "The current movement of the planets over the birth chart. A 'double transit' is Saturn and Jupiter influencing the same house together."],
  ["Sade Sati", "The roughly seven and a half years Saturn takes to cross the signs before, on and after the Moon sign."],
];

/** The client report as Markdown, for the reading PDF. */
export function buildReadingMarkdown({ rc, houses, cautions, lucky, stability }: ReadingReportInput): string {
  const { chart } = rc;
  const name = chart.meta.name?.trim() || "Unnamed chart";
  const lines: string[] = [`# Vedic Astrology Report — ${name}`, ""];

  // --- Key facts under the chart.
  const moon = chart.planets.find((p) => p.id === "Mo");
  const sun = chart.planets.find((p) => p.id === "Su");
  const now = rc.now;
  const active = rc.dashaTree ? activeDashaAt(rc.dashaTree, now) : null;
  const mon = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  lines.push("| Birth details | |", "|---|---|");
  if (chart.meta.localDateTime) lines.push(`| Born | ${chart.meta.localDateTime}${chart.meta.place ? `, ${chart.meta.place}` : ""} |`);
  lines.push(`| Ascendant (Lagna) | ${SIGNS[chart.ascendant.sign]} |`);
  if (moon) lines.push(`| Moon sign (Rashi) | ${SIGNS[moon.sign]} |`, `| Birth star (Nakshatra) | ${NAKSHATRAS[moon.nakshatra]} |`);
  if (sun) lines.push(`| Sun sign (sidereal) | ${SIGNS[sun.sign]} |`);
  if (active) lines.push(`| Current period | ${PLANET_NAMES[active.maha.lord]} Mahadasha, ${PLANET_NAMES[active.antar.lord]} Antardasha (until ${mon(active.antar.end)}) |`);
  lines.push(`| Report date | ${now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} |`, "");

  lines.push("## About this report", "");
  lines.push(
    "This report reads your birth chart the way a consulting astrologer would: one area of life at a time, saying what the chart promises, what supports it, what asks for care, and when it is most likely to come to life. Every judgement weighs several classical factors together rather than resting on a single placement.",
    "",
    "Each area passes the same gates in order: the chart's foundation (its base strength and birth-time sensitivity), whether the result is promised at all (the house, its lord and its karaka, read from the Lagna, the Moon and the Sun), whether the planets can deliver, what modifies them, and finally timing. A result is called promised only when at least three independent factors support it; where factors disagree, both sides are stated and the confidence is lowered rather than averaged. The verdicts are: Strongly promised, Promised, Promised with delay, Partially promised, Weak, and Not promised in this form.",
    "",
    ...(rc.timeAccuracy === "15min"
      ? ["The birth time is known to within about 15 minutes, so the fine divisional charts (D10 and above, D60) are not used.", ""]
      : rc.timeAccuracy === "approximate"
        ? ["The birth time is approximate, so the verdicts are read from the Moon chart only and no house-based timing is given.", ""]
        : []),
    "Astrology describes tendencies and timing. It does not fix outcomes. Your own choices, effort and circumstances shape how each promise unfolds, and nothing here replaces medical, legal or financial advice.",
    ""
  );
  if (stability) {
    const n = Object.keys(stability.flags).length;
    lines.push(
      stability.lagna
        ? `Your rising sign changes within ${stability.minutes} minutes of the recorded birth time (from ${stability.lagna.earlier} to ${stability.lagna.later}), so the whole reading depends on that time being accurate.${n ? ` The areas marked "uncertain" read differently at either end.` : ""}`
        : n
          ? `Every verdict was re-checked with the birth time ${stability.minutes} minutes earlier and later. ${n === 1 ? "One area reads" : `${n} areas read`} differently at either end and ${n === 1 ? "is" : "are"} marked "uncertain: depends on the exact birth time".`
          : `Every verdict was re-checked with the birth time ${stability.minutes} minutes earlier and later, and none of them changes.`,
      ""
    );
  }

  const parts = PART_BUILDERS.map((b) => b.build(rc, true));
  const byKey = (k: string) => parts.find((p) => p.key === k);

  // --- At a glance.
  const scored = parts.filter((p) => p.verdict);
  if (scored.length) {
    lines.push("## Your chart at a glance", "");
    lines.push("| Area of life | Verdict | Confidence | In brief |", "|---|---|---|---|");
    for (const p of scored) {
      const full = cleanText(p.summary[0] ?? "") ?? "";
      const brief = full.length <= 200 ? full : oneSentence(full);
      lines.push(`| ${PART_TITLES[p.key] ?? p.title} | ${p.verdict!.word} | ${stableConfidence(p.verdict!.confidence, stability?.flags[p.key])} | ${brief.replace(/\|/g, "/")} |`);
    }
    lines.push("");
  }

  let n = 1;
  const personality = byKey("personality");
  if (personality) personalityPart(lines, n++, personality);
  for (const p of parts) {
    if (p.key === "personality" || p.key === "timing") continue;
    lifePart(lines, n++, p, stability);
  }
  yogaSection(lines, n++, rc);
  const timing = byKey("timing");
  if (timing) timingPart(lines, n++, timing);
  if (cautions && cautions.cautions.length) cautionSection(lines, n++, cautions);
  if (lucky) luckySection(lines, n++, lucky);
  houseSection(lines, n++, rc, houses);

  lines.push(`## ${n}. Terms used in this report`, "");
  lines.push("| Term | Meaning |", "|---|---|");
  for (const [t, m] of GLOSSARY) lines.push(`| ${t} | ${m} |`);
  lines.push("", "_Prepared with Jyotisha Studio from the sidereal birth chart. For guidance, not determinism._", "");
  return lines.join("\n");
}

/** Filename for the reading PDF: slugged name plus the birth date. */
export function readingReportFilename(name: string | undefined, localDateTime: string | undefined): string {
  const slug = (name?.trim() || "chart").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "chart";
  return `vedic-reading-${slug}-${localDateTime?.split(" ")[0] ?? "undated"}.pdf`;
}
