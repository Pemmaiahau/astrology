import { careerPart } from "./career";
import { childrenPart } from "./children";
import { educationPart } from "./education";
import { foreignPart } from "./foreign";
import { healthPart } from "./health";
import { marriagePart } from "./marriage";
import { parentsPart } from "./parents";
import { personalityPart } from "./personality";
import { siblingsPart } from "./siblings";
import { spiritualityPart } from "./spirituality";
import { timingPart } from "./timing";
import { wealthPart } from "./wealth";
import type { ReadingContext, ReadingPart } from "./context";

export type { ReadingContext, ReadingPart, ReadingSubsection } from "./context";
export { buildReadingContext } from "./context";

export const PART_BUILDERS: { key: string; build: (rc: ReadingContext, withTiming: boolean) => ReadingPart }[] = [
  { key: "personality", build: (rc) => personalityPart(rc) },
  { key: "career", build: careerPart },
  { key: "wealth", build: wealthPart },
  { key: "marriage", build: marriagePart },
  { key: "foreign", build: foreignPart },
  { key: "health", build: healthPart },
  { key: "children", build: childrenPart },
  { key: "education", build: educationPart },
  { key: "siblings", build: siblingsPart },
  { key: "parents", build: parentsPart },
  { key: "spirituality", build: spiritualityPart },
  { key: "timing", build: (rc) => timingPart(rc) },
];

/**
 * The whole report. `withTiming` adds the window scans (career, wealth,
 * marriage, foreign, the five family and inner-life topics, Sade Sati), which cost a few hundred milliseconds — the
 * UI builds each part on demand, so it passes true only for opened parts.
 */
export function buildReading(rc: ReadingContext, opts: { withTiming: boolean }): ReadingPart[] {
  return PART_BUILDERS.map((p) => p.build(rc, opts.withTiming));
}
