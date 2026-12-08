"use client";

import { HeartHandshake, Plus, Trash2, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { useChart } from "@/components/context/ChartContext";
import CitySearch from "@/components/inputs/CitySearch";
import { FullReasoning } from "@/components/panels/interpretation/BriefView";
import { buildCoupleReport, CONCERN_LABELS, type Block, type ChildInput, type Concern, type CoupleInput, type CoupleReport, type CoupleSection, type Item } from "@/data/interpretations/couple/couple";
import { buildPartnerContext } from "@/data/interpretations/couple/partner";
import type { GeoPlace } from "@/utils/astrology/types";
import { DATE_MAX, DATE_MIN } from "@/utils/astrology/validate";

/**
 * Married Life: two birth charts read together, with the wedding date,
 * children and other facts of the marriage.
 *
 * Self-contained by design. The two charts are computed here and held only in
 * this component's state — never in ChartContext, never in localStorage and
 * never sent to the chart log — so no other tab changes, and the inputs are
 * gone after a refresh. The ayanamsha and node settings are read from the
 * header so both charts match the main chart's conventions.
 */

const LABEL = "mb-1 block text-[11px] font-medium uppercase tracking-wider text-eyebrow";
const FIELD =
  "w-full rounded-lg border border-line-2 bg-surface-2 px-3 py-2 text-sm text-fg-strong placeholder-fg-subtle outline-none focus:border-primary-border focus:ring-1 focus:ring-primary-ring-soft";

interface PartnerDraft {
  name: string;
  dateISO: string;
  time: string;
  place: GeoPlace | null;
}
const EMPTY: PartnerDraft = { name: "", dateISO: "", time: "", place: null };
const ready = (p: PartnerDraft) => Boolean(p.dateISO && p.time && p.place);

function PartnerForm({ title, value, onChange, onUseMain, canUseMain }: {
  title: string; value: PartnerDraft; onChange: (p: PartnerDraft) => void; onUseMain: () => void; canUseMain: boolean;
}) {
  return (
    <fieldset className="space-y-2 rounded-lg border border-line-soft p-3">
      <div className="flex items-center gap-2">
        <legend className="font-serif text-sm font-bold text-heading">{title}</legend>
        {canUseMain && (
          <button type="button" onClick={onUseMain} className="ml-auto flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-fg-muted ring-1 ring-inset ring-line-2 transition hover:bg-inset hover:text-fg-2" title="Copy the birth details of the chart cast on the left">
            <UserRound className="h-3 w-3" /> Use the main chart
          </button>
        )}
      </div>
      <div>
        <label className={LABEL}>Name (optional)</label>
        <input type="text" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} className={FIELD} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={LABEL}>Date of birth</label>
          <input type="date" min={DATE_MIN} max={DATE_MAX} value={value.dateISO} onChange={(e) => onChange({ ...value, dateISO: e.target.value })} className={FIELD} />
        </div>
        <div>
          <label className={LABEL}>Time of birth</label>
          <input type="time" step="60" value={value.time} onChange={(e) => onChange({ ...value, time: e.target.value })} className={FIELD} />
        </div>
      </div>
      <div>
        <label className={LABEL}>Place of birth</label>
        <CitySearch value={value.place} onSelect={(p) => onChange({ ...value, place: p })} />
      </div>
    </fieldset>
  );
}

function ItemView({ item }: { item: Item }) {
  if (typeof item === "string") return <li>{item}</li>;
  return (
    <li>
      {item.text}
      <ul className="mt-1 list-[circle] space-y-1 pl-5 marker:text-fg-subtle">
        {item.sub.map((x, i) => <li key={i}>{x}</li>)}
      </ul>
    </li>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case "h":
      return <p className="mt-2 text-sm font-semibold text-heading-2">{b.text}</p>;
    case "p":
      return <p className="text-sm leading-relaxed text-fg">{b.text}</p>;
    case "ul":
      return (
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-fg marker:text-fg-subtle">
          {b.items.map((it, i) => <ItemView key={i} item={it} />)}
        </ul>
      );
    case "ol":
      return (
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-fg marker:text-fg-subtle">
          {b.items.map((it, i) => <ItemView key={i} item={it} />)}
        </ol>
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {b.head.map((x, i) => <th key={i} className="border-b border-line px-2 py-1.5 text-left text-xs font-semibold text-fg-muted">{x}</th>)}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className={r[0] === "Total" ? "font-semibold" : ""}>
                  {r.map((c, j) => <td key={j} className={`border-b border-line-soft px-2 py-1.5 align-top text-fg ${j === 1 ? "whitespace-nowrap font-mono text-xs" : ""}`}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

function SectionView({ s, n }: { s: CoupleSection; n: number }) {
  const body = <div className="space-y-2.5">{s.blocks.map((b, i) => <BlockView key={i} b={b} />)}</div>;
  return (
    <section className="space-y-2">
      <h4 className="font-serif text-[15px] font-bold text-heading">{n}. {s.title}</h4>
      {s.reasoning ? <FullReasoning label="Show the full reasoning">{body}</FullReasoning> : body}
    </section>
  );
}

function ReportView({ report }: { report: CoupleReport }) {
  return (
    <article className="space-y-5 rounded-xl border border-line bg-surface p-4">
      <header className="space-y-1 border-b border-line-soft pb-3">
        <h3 className="font-serif text-lg font-bold text-heading">{report.title}</h3>
        <p className="text-[11px] text-fg-subtle">{report.note}</p>
      </header>
      {report.sections.map((s, i) => <SectionView key={s.key} s={s} n={i + 1} />)}
    </article>
  );
}

export default function CouplePanel() {
  const { ayanamsha, nodeMode, now, committed } = useChart();
  const [husband, setHusband] = useState<PartnerDraft>(EMPTY);
  const [wife, setWife] = useState<PartnerDraft>(EMPTY);
  const [marriageDate, setMarriageDate] = useState("");
  const [marriageTime, setMarriageTime] = useState("");
  const [marriagePlace, setMarriagePlace] = useState<GeoPlace | null>(null);
  const [metISO, setMetISO] = useState("");
  const [kind, setKind] = useState<"" | "love" | "arranged">("");
  const [children, setChildren] = useState<ChildInput[]>([]);
  const [apart, setApart] = useState<{ fromISO: string; toISO?: string }[]>([]);
  const [concerns, setConcerns] = useState<Concern[]>([]);
  const [submitted, setSubmitted] = useState<CoupleInput | null>(null);

  const main = committed?.kind === "auto" ? committed.data : null;
  const copyMain = (set: (p: PartnerDraft) => void) => main && set({ name: main.name ?? "", dateISO: main.dateISO, time: main.time, place: main.place });

  const result = useMemo<{ report?: CoupleReport; error?: string } | null>(() => {
    if (!submitted) return null;
    try {
      const h = buildPartnerContext(submitted.husband, ayanamsha, nodeMode, now);
      const w = buildPartnerContext(submitted.wife, ayanamsha, nodeMode, now);
      if (!h || !w) return { error: "One of the two charts could not be cast — check the date, time and place." };
      return { report: buildCoupleReport({ husband: h, wife: w }, submitted, nodeMode) };
    } catch (err) {
      return { error: `The analysis failed: ${err instanceof Error ? err.message : String(err)}.` };
    }
  }, [submitted, ayanamsha, nodeMode, now]);

  const canRun = ready(husband) && ready(wife);
  const run = () => {
    if (!canRun) return;
    setSubmitted({
      husband: { ...husband, gender: "male" },
      wife: { ...wife, gender: "female" },
      marriage: marriageDate ? { dateISO: marriageDate, time: marriageTime || undefined, place: marriagePlace } : null,
      metISO: metISO || undefined,
      kind,
      children: children.filter((c) => c.dateISO),
      apart: apart.filter((a) => a.fromISO),
      concerns,
    });
  };


  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-xl border border-heading-border bg-primary-wash p-3">
        <h3 className="flex items-center gap-2 font-serif text-base font-bold text-heading">
          <HeartHandshake className="h-4 w-4" /> Married life — two charts read together
        </h3>
        <p className="text-xs leading-relaxed text-fg-muted">
          Enter both birth charts and what is known about the marriage. Nothing here is saved: the details are cleared when the page is
          refreshed, and the main chart on the left is not affected.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          <PartnerForm title="Husband" value={husband} onChange={setHusband} canUseMain={Boolean(main)} onUseMain={() => copyMain(setHusband)} />
          <PartnerForm title="Wife" value={wife} onChange={setWife} canUseMain={Boolean(main)} onUseMain={() => copyMain(setWife)} />
        </div>

        <fieldset className="space-y-2 rounded-lg border border-line-soft p-3">
          <legend className="font-serif text-sm font-bold text-heading">The marriage</legend>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div>
              <label className={LABEL}>Date of marriage</label>
              <input type="date" value={marriageDate} onChange={(e) => setMarriageDate(e.target.value)} className={FIELD} />
            </div>
            <div>
              <label className={LABEL}>Time (optional)</label>
              <input type="time" step="60" value={marriageTime} onChange={(e) => setMarriageTime(e.target.value)} className={FIELD} />
            </div>
            <div>
              <label className={LABEL}>Met / engaged (optional)</label>
              <input type="date" value={metISO} onChange={(e) => setMetISO(e.target.value)} className={FIELD} />
            </div>
            <div>
              <label className={LABEL}>Type (optional)</label>
              <select value={kind} onChange={(e) => setKind(e.target.value as "" | "love" | "arranged")} className={FIELD}>
                <option value="">Not stated</option>
                <option value="love">Love marriage</option>
                <option value="arranged">Arranged marriage</option>
              </select>
            </div>
          </div>
          <div>
            <label className={LABEL}>Place of marriage (optional — the wife&apos;s birthplace is used otherwise)</label>
            <CitySearch value={marriagePlace} onSelect={setMarriagePlace} />
          </div>
        </fieldset>

        <fieldset className="space-y-2 rounded-lg border border-line-soft p-3">
          <div className="flex items-center">
            <legend className="font-serif text-sm font-bold text-heading">Children</legend>
            <button type="button" onClick={() => setChildren([...children, { dateISO: "", time: "", gender: "" }])} className="ml-auto flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-fg-muted ring-1 ring-inset ring-line-2 hover:bg-inset">
              <Plus className="h-3 w-3" /> Add a child
            </button>
          </div>
          {children.length === 0 && <p className="text-xs text-fg-subtle">None entered.</p>}
          {children.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
              <div>
                <label className={LABEL}>Child {i + 1} — date of birth</label>
                <input type="date" value={c.dateISO} onChange={(e) => setChildren(children.map((x, j) => (j === i ? { ...x, dateISO: e.target.value } : x)))} className={FIELD} />
              </div>
              <div>
                <label className={LABEL}>Time (optional)</label>
                <input type="time" step="60" value={c.time ?? ""} onChange={(e) => setChildren(children.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} className={FIELD} />
              </div>
              <div>
                <label className={LABEL}>Son / daughter</label>
                <select value={c.gender ?? ""} onChange={(e) => setChildren(children.map((x, j) => (j === i ? { ...x, gender: e.target.value as ChildInput["gender"] } : x)))} className={FIELD}>
                  <option value="">Not stated</option>
                  <option value="male">Son</option>
                  <option value="female">Daughter</option>
                </select>
              </div>
              <button type="button" aria-label={`Remove child ${i + 1}`} onClick={() => setChildren(children.filter((_, j) => j !== i))} className="mb-1 rounded-md p-1.5 text-fg-subtle hover:bg-inset hover:text-bad">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </fieldset>

        <fieldset className="space-y-2 rounded-lg border border-line-soft p-3">
          <legend className="font-serif text-sm font-bold text-heading">What is going on now (optional)</legend>
          <p className="text-xs text-fg-subtle">Pick what the couple is dealing with. It steers the summary, the guidance and the direct answers; the chart evidence stays the same.</p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(CONCERN_LABELS) as Concern[]).map((c) => {
              const on = concerns.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setConcerns(on ? concerns.filter((x) => x !== c) : [...concerns, c])}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition ${on ? "bg-primary-soft text-heading ring-primary-ring" : "bg-inset text-fg-2 ring-transparent hover:bg-primary-wash"}`}
                >
                  {CONCERN_LABELS[c]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-2 rounded-lg border border-line-soft p-3">
          <div className="flex items-center">
            <legend className="font-serif text-sm font-bold text-heading">Periods lived apart (optional)</legend>
            <button type="button" onClick={() => setApart([...apart, { fromISO: "", toISO: "" }])} className="ml-auto flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-fg-muted ring-1 ring-inset ring-line-2 hover:bg-inset">
              <Plus className="h-3 w-3" /> Add a period
            </button>
          </div>
          <p className="text-xs text-fg-subtle">For example work in different cities. Used to check what both charts ran at the time.</p>
          {apart.map((a, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
              <div>
                <label className={LABEL}>From</label>
                <input type="date" value={a.fromISO} onChange={(e) => setApart(apart.map((x, j) => (j === i ? { ...x, fromISO: e.target.value } : x)))} className={FIELD} />
              </div>
              <div>
                <label className={LABEL}>To (optional)</label>
                <input type="date" value={a.toISO ?? ""} onChange={(e) => setApart(apart.map((x, j) => (j === i ? { ...x, toISO: e.target.value } : x)))} className={FIELD} />
              </div>
              <button type="button" aria-label={`Remove period ${i + 1}`} onClick={() => setApart(apart.filter((_, j) => j !== i))} className="mb-1 rounded-md p-1.5 text-fg-subtle hover:bg-inset hover:text-bad">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </fieldset>

        <button
          type="button"
          onClick={run}
          disabled={!canRun}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cta-from to-cta-to px-4 py-2.5 text-sm font-semibold text-cta-fg shadow-lg shadow-cta-shadow transition hover:from-cta-from-hover hover:to-cta-to-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          <HeartHandshake className="h-4 w-4" />
          Analyse the marriage
        </button>
        {!canRun && <p className="text-center text-[11px] text-fg-subtle">Both partners need a date, time and place of birth.</p>}
      </section>

      {result?.error && (
        <p className="rounded-lg border border-bad-ring bg-bad-soft p-3 text-sm text-bad">{result.error}</p>
      )}
      {result?.report && <ReportView key={JSON.stringify(submitted)} report={result.report} />}
    </div>
  );
}
