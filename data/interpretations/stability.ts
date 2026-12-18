import { shiftLocalCivil } from "@/utils/astrology/rectification/rectify";
import { SIGNS } from "@/utils/astrology/constants";
import type { AutoInputState, AyanamshaId, NodeMode } from "@/utils/astrology/types";
import { buildPartnerContext } from "./couple/partner";
import { buildReading } from "./reading";

/**
 * Birth-time stability of the reading's verdicts.
 *
 * A birth time on a certificate is commonly a few minutes out, and some
 * verdicts rest on things that move within minutes: a planet crossing a
 * Navamsa or Dasamsa boundary, a cusp, an avastha band. Every life-area
 * verdict is therefore recomputed from the same birth data shifted ±N clock
 * minutes; a verdict that reads differently at either end is flagged
 * "uncertain: depends on the exact birth time" wherever it is shown — the
 * reading, the cards and the PDF — so the reader knows which conclusions the
 * birth record has to carry.
 *
 * Only charts built from birth data can be checked; a manual chart has no
 * birth moment to shift.
 */

export const STABILITY_MINUTES = 10;

/**
 * Gate 0: a verdict that changes within ±10 minutes is held one step less
 * firmly. Numeric confidences are left as they are.
 */
export function stableConfidence<T>(confidence: T, flag: StabilityFlag | null | undefined): T {
  if (!flag) return confidence;
  if (confidence === "High") return "Medium" as T;
  if (confidence === "Medium") return "Low" as T;
  return confidence;
}

export interface StabilityFlag {
  key: string;
  now: string;
  earlier: string;
  later: string;
  /** One sentence for a tooltip or the PDF. */
  text: string;
}

export interface VerdictStability {
  minutes: number;
  /** Life-area verdicts that change within ±minutes, keyed by reading-part key. */
  flags: Record<string, StabilityFlag>;
  /** Set when the Lagna sign itself changes within ±minutes. */
  lagna: { now: string; earlier: string; later: string } | null;
}

const cache = new WeakMap<AutoInputState, { key: string; value: VerdictStability | null }>();

function verdicts(input: AutoInputState, ayanamsha: AyanamshaId, nodeMode: NodeMode, now: Date) {
  const rc = buildPartnerContext(input, ayanamsha, nodeMode, now);
  if (!rc) return null;
  const out: Record<string, string> = {};
  for (const p of buildReading(rc, { withTiming: false })) if (p.verdict) out[p.key] = p.verdict.word;
  return { verdicts: out, lagna: SIGNS[rc.chart.ascendant.sign] };
}

/** Pure; memoised per input object, so every caller on a page shares one run. */
export function verdictStability(
  input: AutoInputState,
  ayanamsha: AyanamshaId,
  nodeMode: NodeMode,
  now: Date,
  minutes = STABILITY_MINUTES
): VerdictStability | null {
  const key = `${ayanamsha}|${nodeMode}|${minutes}`;
  const hit = cache.get(input);
  if (hit && hit.key === key) return hit.value;

  let value: VerdictStability | null = null;
  if (input.dateISO && input.time && input.place) {
    const at = (m: number) => verdicts({ ...input, ...shiftLocalCivil(input.dateISO, input.time, m) }, ayanamsha, nodeMode, now);
    const base = at(0);
    const early = at(-minutes);
    const late = at(minutes);
    if (base && early && late) {
      const flags: Record<string, StabilityFlag> = {};
      for (const [k, word] of Object.entries(base.verdicts)) {
        const e = early.verdicts[k] ?? word;
        const l = late.verdicts[k] ?? word;
        if (e === word && l === word) continue;
        const sides = [
          e !== word ? `${minutes} minutes earlier it reads "${e}"` : null,
          l !== word ? `${minutes} minutes later it reads "${l}"` : null,
        ].filter(Boolean);
        flags[k] = {
          key: k,
          now: word,
          earlier: e,
          later: l,
          text: `Uncertain: depends on the exact birth time. With the birth time ${sides.join(", and ")}.`,
        };
      }
      value = {
        minutes,
        flags,
        lagna:
          early.lagna !== base.lagna || late.lagna !== base.lagna
            ? { now: base.lagna, earlier: early.lagna, later: late.lagna }
            : null,
      };
    }
  }
  cache.set(input, { key, value });
  return value;
}
