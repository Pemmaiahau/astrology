"use client";

import { useState } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { useChart } from "@/components/context/ChartContext";
import { logChartExport } from "@/utils/log/chartLog";
import { verdictStability } from "@/data/interpretations/stability";

/**
 * Two downloads with two readers in mind:
 * - Markdown: the whole technical export (every computed layer), the file to
 *   hand to an AI assistant or another astrologer.
 * - PDF: the client reading: the Rashi chart and the Interpretation tab
 *   written up in plain language (`utils/export/readingReport.ts`), with no
 *   calculation tables.
 *
 * The builder and the two gated report modules are imported at click time
 * rather than at module scope. Between them they pull in the divisional,
 * Shadbala and interpretation layers — none of which the entry form needs to
 * render — and the two gated modules alone are ~150 KB of source that a
 * session which never opens the gate must not pay for. Splitting here keeps
 * the input card's cost unchanged for every visitor and moves the whole export
 * into a chunk fetched only when someone actually asks for the file.
 */
export default function DownloadReport() {
  const ctx = useChart();
  const [busy, setBusy] = useState<"md" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { chart } = ctx;
  if (!chart) return null;

  async function download(format: "md" | "pdf") {
    if (!chart) return;
    setBusy(format);
    setError(null);
    try {
      if (format === "pdf") {
        await downloadReading();
        return;
      }
      const { buildMarkdownReport, markdownReportFilename } = await import(
        "@/utils/export/markdownReport"
      );

      const {
        ayanamsha, nodeMode, dashaTree, activeDasha, transits, sadeSati,
        ashtakavarga, yogas, strengths, vargas, jaimini, shadbala, bhavaBala,
        advancedUnlocked, now,
      } = ctx;

      // Built here, not inside the builder, so the gated modules stay out of
      // the export chunk for sessions that cannot open those sections.
      let speculation = null;
      let intimacy = null;
      if (advancedUnlocked) {
        const [{ buildSpeculationReport }, { buildIntimacyReport }] = await Promise.all([
          import("@/data/interpretations/speculation"),
          import("@/data/interpretations/intimacy"),
        ]);
        speculation = buildSpeculationReport(
          chart, vargas, jaimini, shadbala, strengths, ashtakavarga, yogas, bhavaBala
        );
        intimacy = buildIntimacyReport(
          chart, vargas, jaimini, shadbala, strengths, yogas, ashtakavarga, bhavaBala
        );
      }

      // Export-only expert layers (Sookshma, Yogini/Chara dasha, special
      // points, extended yogas, full gochara). They scan ephemerides over
      // years, so they run here, on demand, never on the context cascade.
      const { buildExpertLayers } = await import("@/utils/export/expertLayers");
      const expert = buildExpertLayers({
        chart, ayanamsha, nodeMode, now, dashaTree, activeDasha, ashtakavarga, jaimini,
      });

      const markdown = buildMarkdownReport({
        chart, ayanamsha, nodeMode, dashaTree, activeDasha, transits, sadeSati,
        ashtakavarga, yogas, vargas, jaimini, shadbala, bhavaBala,
        speculation, intimacy, expert, generatedAt: now,
      });

      save(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), markdownReportFilename(chart));
    } catch (err) {
      setError(
        `The report could not be built: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setBusy(null);
    }
  }

  /**
   * The client reading. It reuses the context's computed layers and the same
   * builders the Interpretation tab renders, so the PDF and the tab cannot
   * disagree; nothing is recalculated here.
   */
  async function downloadReading() {
    if (!chart) return;
    const [
      { buildReadingContext },
      { buildCautionsReport },
      { buildLuckyReport },
      { computeNumerology },
      { buildReadingMarkdown, readingReportFilename },
      { buildPdfReport },
    ] = await Promise.all([
      import("@/data/interpretations/reading"),
      import("@/data/interpretations/cautions"),
      import("@/data/interpretations/lucky"),
      import("@/utils/astrology/numerology"),
      import("@/utils/export/readingReport"),
      import("@/utils/export/pdfReport"),
    ]);
    const rc = buildReadingContext({
      chart,
      ayanamsha: ctx.ayanamsha,
      now: ctx.now,
      vargas: ctx.vargas,
      jaimini: ctx.jaimini,
      shadbala: ctx.shadbala,
      bhavaBala: ctx.bhavaBala,
      av: ctx.ashtakavarga,
      strengths: ctx.strengths,
      yogas: ctx.yogas,
      extended: ctx.extendedYogas,
      special: ctx.specialPoints,
      dashaTree: ctx.dashaTree,
      confirm: ctx.confirm,
      timeAccuracy: ctx.timeAccuracy,
    });
    const cautions = buildCautionsReport(chart, ctx.strengths, ctx.shadbala, ctx.yogas, ctx.dashaTree, ctx.now, {
      extended: ctx.extendedYogas,
      special: ctx.specialPoints,
    });
    // The Lucky card's default system, so the PDF matches the tab as first shown.
    const numerology = computeNumerology(chart.meta.localDateTime?.slice(0, 10), chart.meta.name, chart.meta.gender, "chaldean");
    const lucky = buildLuckyReport(chart, ctx.strengths, ctx.shadbala, numerology);
    const stability =
      ctx.committed?.kind === "auto" ? verdictStability(ctx.committed.data, ctx.ayanamsha, ctx.nodeMode, ctx.now) : null;
    const markdown = buildReadingMarkdown({ rc, houses: ctx.houseReadings, cautions, lucky, stability });
    const file = await buildPdfReport({ markdown, chart, vargas: ctx.vargas, layout: ctx.chartLayout, charts: "rashi" });
    save(file, readingReportFilename(chart.meta.name, chart.meta.localDateTime));
  }

  function save(file: Blob, filename: string) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    // After the file is handed over, never before: a download that succeeded
    // is the event being recorded, and the call itself is non-blocking.
    logChartExport(ctx.committed);
  }

  return (
    <div className="mt-3 space-y-1.5">
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => download("pdf")}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary-border-soft bg-primary-wash px-3 py-2.5 text-sm font-semibold text-heading transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {busy === "pdf" ? "Building PDF…" : "Download PDF"}
        </button>
        <button
          type="button"
          onClick={() => download("md")}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary-border-soft bg-primary-wash px-3 py-2.5 text-sm font-semibold text-heading transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "md" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy === "md" ? "Building report…" : "Download Markdown"}
        </button>
      </div>
      <p className="text-[11px] leading-relaxed text-fg-faint">
        The PDF is your written reading: the Rashi chart (in the style selected above) and every
        life area from the Interpretation tab, in plain language. The Markdown file holds every
        computed layer and table, and is the one to hand to an AI assistant.
      </p>
      {error && <p className="text-[11px] leading-relaxed text-bad-strong">{error}</p>}
    </div>
  );
}
