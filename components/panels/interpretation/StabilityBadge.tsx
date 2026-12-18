"use client";

import { useMemo } from "react";
import { useChart } from "@/components/context/ChartContext";
import { verdictStability, type StabilityFlag, type VerdictStability } from "@/data/interpretations/stability";

/**
 * The ±10-minute verdict check for the current chart. Shared: the module
 * memoises per committed input, so the reading and every card reuse one run.
 * Null for a manual chart, which has no birth moment to shift.
 */
export function useVerdictStability(): VerdictStability | null {
  const { committed, ayanamsha, nodeMode, now } = useChart();
  return useMemo(
    () => (committed?.kind === "auto" ? verdictStability(committed.data, ayanamsha, nodeMode, now) : null),
    [committed, ayanamsha, nodeMode, now]
  );
}

/** "uncertain · birth time" beside a verdict that changes within ±10 minutes. */
export default function StabilityBadge({ flag }: { flag?: StabilityFlag | null }) {
  if (!flag) return null;
  return (
    <span
      className="rounded-full bg-warn-soft px-2 py-0.5 text-[10px] font-bold text-warn ring-1 ring-inset ring-warn-ring"
      title={flag.text}
    >
      uncertain · birth time
    </span>
  );
}
