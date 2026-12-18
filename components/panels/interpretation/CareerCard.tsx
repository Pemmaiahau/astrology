"use client";

import BriefView, { FullReasoning } from "./BriefView";
import { briefOfSection } from "@/data/interpretations/brief";
import { Briefcase } from "lucide-react";
import { useMemo, useState } from "react";
import { useChart } from "@/components/context/ChartContext";
import { buildCareerReport, careerTimingWindows } from "@/data/interpretations/career";
import { ageAt } from "@/utils/astrology/ageBands";
import BandNote from "./BandNote";
import RankedList from "./RankedList";
import SectionCard, { Section } from "./SectionCard";
import { careerPart } from "@/data/interpretations/reading/career";
import { useReadingContext } from "./useReadingContext";
import TimingWindows from "./TimingWindows";
import WhyList from "./WhyList";
import { useVerdictStability } from "./StabilityBadge";

/** Career & profession: ranked options, job-vs-business, timing windows. */
export default function CareerCard() {
  const { chart, vargas, jaimini, shadbala, strengths, yogas, extendedYogas, specialPoints, dashaTree, ayanamsha, ashtakavarga, now } =
    useChart();
  const [showTiming, setShowTiming] = useState(false);

  const report = useMemo(
    () => (chart ? buildCareerReport(chart, vargas, jaimini, shadbala, strengths, yogas, { extended: extendedYogas, special: specialPoints }) : null),
    [chart, vargas, jaimini, shadbala, strengths, yogas, extendedYogas, specialPoints]
  );

  // Transit scanning is the expensive part — computed only when requested.
  const timing = useMemo(
    () =>
      chart && showTiming
        ? careerTimingWindows(chart, dashaTree, ayanamsha, ashtakavarga, jaimini, now)
        : null,
    [chart, showTiming, dashaTree, ayanamsha, ashtakavarga, jaimini, now]
  );

  // The verdict comes from the chart reading's weighing (judge.ts), so the
  // card and 2 of the reading always agree.
  const rc = useReadingContext();
  const stability = useVerdictStability();
  const judged = useMemo(() => (rc ? careerPart(rc, false) : null), [rc]);

  const age = chart?.birthUtc ? ageAt(chart.birthUtc, now) : null;

  if (!chart || !report) return null;
  const brief = briefOfSection(report, timing);

  return (
    <SectionCard
      icon={Briefcase}
      title={report.title}
      headline={judged?.summary[0] ?? report.headline}
      verdict={judged?.verdict?.word}
      uncertain={stability?.flags.career}
      confidence={judged?.verdict?.confidence ?? report.confidence}
    >
      <BriefView brief={brief} topTitle="Best-fitting career directions" />
      <FullReasoning>
      {report.blocks.map((b) => (
        <Section key={b.heading} title={b.heading}>
          {b.paragraphs.map((p, i) => (
            <p key={i} className="mb-2 text-sm leading-relaxed text-fg last:mb-0">
              {p}
            </p>
          ))}
          {b.items && <RankedList words items={b.items} />}
          {b.reasons && b.reasons.length > 0 && <WhyList reasons={b.reasons} />}
        </Section>
      ))}
      </FullReasoning>

      <Section title="Best periods for career moves">
        <BandNote
          bands={["careerEntry", "careerChange"]}
          age={age}
          lead="Two different questions, so two sets of windows: the years a working life usually gets established (ages 22–30), and the years careers most often change, rise or go independent (ages 28–50). Ones that have already passed are marked — if the move happened, it most likely happened there."
        />
        {showTiming ? (
          timing && timing.length ? (
            <TimingWindows words windows={timing} title="Windows by career stage" />
          ) : (
            <p className="text-xs text-fg-muted">
              {report.hasDasha
                ? "No strongly connected period surfaces in either career band — which reads as career moves riding on transits rather than on main-period support."
                : "Timing needs a birth time and place."}
            </p>
          )
        ) : (
          <button
            type="button"
            onClick={() => setShowTiming(true)}
            className="rounded-lg border border-primary-border-soft bg-primary-wash px-3 py-1.5 text-xs font-semibold text-heading transition hover:bg-primary-wash-2"
          >
            Compute timing windows
          </button>
        )}
      </Section>

      {report.caveats.length > 0 && (
        <div className="text-[11px] leading-relaxed text-fg-subtle">
          {report.caveats.map((c, i) => (
            <p key={i}>{c}</p>
          ))}
        </div>
      )}
    </SectionCard>
  );
}
