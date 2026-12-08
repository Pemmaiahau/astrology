import { computeAshtakavarga } from "@/utils/astrology/ashtakavarga";
import { computeAutoChart } from "@/utils/astrology/chart";
import { vimshottariTree } from "@/utils/astrology/dasha";
import { buildConfirmContext } from "@/utils/astrology/dashaConfirm";
import { detectExtendedYogas } from "@/utils/astrology/extendedYogas";
import { computeJaimini } from "@/utils/astrology/jaimini";
import { computeBhavaBala, computeShadbala } from "@/utils/astrology/shadbala";
import { computeSpecialPoints } from "@/utils/astrology/specialPoints";
import { allStrengths } from "@/utils/astrology/strength";
import type { AutoInputState, AyanamshaId, NodeMode, PlanetId } from "@/utils/astrology/types";
import { computeVargaSet } from "@/utils/astrology/varga";
import { detectYogas } from "@/utils/astrology/yogas";
import { buildReadingContext, type ReadingContext } from "../reading";

/**
 * One partner's full reading context, built the same way ChartContext builds
 * the main chart's — but held locally by the Married Life tab, so the main
 * chart and every other tab never see it.
 */
export function buildPartnerContext(
  input: AutoInputState,
  ayanamsha: AyanamshaId,
  nodeMode: NodeMode,
  now: Date
): ReadingContext | null {
  const chart = computeAutoChart(input, ayanamsha, nodeMode);
  if (!chart || !chart.birthUtc) return null;
  const moon = chart.planets.find((p) => p.id === "Mo");
  if (!moon) return null;
  const signs: Partial<Record<PlanetId, number>> = {};
  for (const p of chart.planets) signs[p.id] = p.sign;
  const av = computeAshtakavarga(signs, chart.ascendant.sign);
  const shadbala = computeShadbala(chart);
  const jaimini = computeJaimini(chart);
  return buildReadingContext({
    chart,
    ayanamsha,
    now,
    vargas: computeVargaSet(chart),
    jaimini,
    shadbala,
    bhavaBala: shadbala ? computeBhavaBala(chart, shadbala) : null,
    av,
    strengths: allStrengths(chart, av),
    yogas: detectYogas(chart),
    extended: detectExtendedYogas(chart, jaimini),
    special: computeSpecialPoints(chart, ayanamsha),
    dashaTree: vimshottariTree(moon.longitude, chart.birthUtc),
    confirm: buildConfirmContext(chart),
  });
}
