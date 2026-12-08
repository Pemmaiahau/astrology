"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useChart } from "@/components/context/ChartContext";
import { ashtottariApplicability, ashtottariDasha, type AshtottariPeriod } from "@/utils/astrology/ashtottari";
import { PLANET_NAMES, SIGNS, NAKSHATRAS } from "@/utils/astrology/constants";
import { kalachakraDasha } from "@/utils/astrology/kalachakra";
import { narayanaDasha } from "@/utils/astrology/narayana";
import { isDayBirth } from "@/utils/astrology/shadbala";

type SystemId = "ashtottari" | "narayana" | "kalachakra";

const SYSTEMS: { id: SystemId; label: string }[] = [
  { id: "ashtottari", label: "Ashtottari" },
  { id: "narayana", label: "Narayana" },
  { id: "kalachakra", label: "Kalachakra" },
];

function fmt(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function Row({ label, sub, start, end, now, onClick, open, expandable, indent = false }: {
  label: string; sub?: string; start: Date; end: Date; now: Date;
  onClick?: () => void; open?: boolean; expandable?: boolean; indent?: boolean;
}) {
  const active = now >= start && now < end;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-inset ${indent ? "ml-4" : ""} ${
        active ? "bg-primary-wash-2 ring-1 ring-inset ring-primary-ring" : ""
      }`}
    >
      {expandable ? (
        open ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-eyebrow" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
      ) : (
        <span className="w-3.5" />
      )}
      <span className={`font-semibold ${active ? "text-heading" : "text-fg-2"}`}>{label}</span>
      {sub && <span className="hidden text-xs text-fg-subtle sm:inline">{sub}</span>}
      <span className="ml-auto font-mono text-xs text-fg-muted">
        {fmt(start)} → {fmt(end)}
      </span>
      {active && <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-heading">now</span>}
    </button>
  );
}

function AshtottariMd({ md, now }: { md: AshtottariPeriod; now: Date }) {
  const [open, setOpen] = useState(now >= md.start && now < md.end);
  return (
    <div>
      <Row label={PLANET_NAMES[md.lord]} sub={`${Math.round((md.end.getTime() - md.start.getTime()) / (365.25 * 86400000))} years`} start={md.start} end={md.end} now={now} expandable open={open} onClick={() => setOpen(!open)} />
      {open && (
        <div className="border-l border-line-soft pl-2">
          {md.children?.map((ad, i) => (
            <Row key={i} label={`${PLANET_NAMES[md.lord]} – ${PLANET_NAMES[ad.lord]}`} start={ad.start} end={ad.end} now={now} indent />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Ashtottari, Narayana and Kalachakra beside the Vimshottari tree. Each is
 * built only when its tab is opened. Vimshottari stays the timing spine of
 * the readings; these are here to be compared against it.
 */
export default function OtherDashas() {
  const { chart, now } = useChart();
  const [sys, setSys] = useState<SystemId>("ashtottari");
  const moon = chart?.planets.find((p) => p.id === "Mo");
  const data = useMemo(() => {
    if (!chart?.birthUtc || !moon) return null;
    if (sys === "ashtottari") {
      return { sys, tree: ashtottariDasha(moon.longitude, chart.birthUtc), app: ashtottariApplicability(chart, isDayBirth(chart)) } as const;
    }
    if (sys === "narayana") return { sys, info: narayanaDasha(chart, chart.birthUtc) } as const;
    return { sys, periods: kalachakraDasha(moon.longitude, chart.birthUtc) } as const;
  }, [chart, moon, sys]);

  if (!chart?.birthUtc || !moon || !data) return null;

  return (
    <section className="space-y-3 rounded-xl border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-serif text-base font-bold text-heading">Other dasha systems</h3>
        {SYSTEMS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSys(s.id)}
            aria-pressed={sys === s.id}
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition ${sys === s.id ? "bg-primary-soft text-heading ring-primary-ring" : "bg-inset text-fg-2 ring-transparent hover:bg-primary-wash"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {data.sys === "ashtottari" && (
        <>
          <p className="text-xs leading-relaxed text-fg-muted">
            108-year nakshatra dasha (BPHS), eight lords without Ketu, counted from Ardra with Abhijit as the 28th nakshatra.{" "}
            <span className={data.app.rahuRule || data.app.pakshaRule ? "font-semibold text-good-2" : ""}>
              {data.app.rahuRule || data.app.pakshaRule ? "Applies to this chart: " : "Not indicated for this chart by BPHS's tests: "}
            </span>
            {data.app.detail}
          </p>
          <div className="space-y-0.5">
            {data.tree.map((md, i) => (
              <AshtottariMd key={i} md={md} now={now} />
            ))}
          </div>
        </>
      )}

      {data.sys === "narayana" && (
        <>
          <p className="text-xs leading-relaxed text-fg-muted">
            Jaimini&apos;s phalita dasha (PVR Narasimha Rao&apos;s rules). It opens from {SIGNS[data.info.opening.sign]}, stronger than{" "}
            {SIGNS[data.info.opening.over]} by {data.info.opening.reason}, and runs {data.info.forward ? "zodiacally" : "in reverse"} ({data.info.directionReason}).
            Mahadashas only; antardasha rules differ between authorities.
          </p>
          <div className="space-y-0.5">
            {data.info.periods.map((p, i) => (
              <Row key={i} label={SIGNS[p.sign]} sub={`${p.years} yr · lord ${PLANET_NAMES[p.lord]}${p.cycle === 2 ? " · 2nd cycle" : ""}`} start={p.start} end={p.end} now={now} />
            ))}
          </div>
        </>
      )}

      {data.sys === "kalachakra" && (
        <>
          <p className="text-xs leading-relaxed text-fg-muted">
            Nakshatra-pada sign dasha (BPHS). It opens in the Moon&apos;s pada, {NAKSHATRAS[data.periods[0].nakshatra]} pada {data.periods[0].pada + 1} (
            {data.periods[0].savya ? "savya" : "apasavya"}), and continues into the following padas. Named leaps (gati) are marked. Mahadashas only.
          </p>
          <div className="space-y-0.5">
            {data.periods.map((p, i) => (
              <Row
                key={i}
                label={SIGNS[p.sign]}
                sub={`${p.years} yr · ${NAKSHATRAS[p.nakshatra]} ${p.pada + 1}${p.gati ? ` · ${p.gati} gati` : ""}`}
                start={p.start}
                end={p.end}
                now={now}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
