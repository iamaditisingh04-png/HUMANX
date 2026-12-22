"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Columns3, X } from "lucide-react";
import { EmptyState, SkeletonText } from "@/components/ui/feedback";
import { call } from "@/features/courses/client";
import { comparability, designLabels, DESIGN_CAVEAT, noticeSummary } from "@/lib/research/evidence";
import { abstractAspect, indexedPopulation, statedLimitations, type Aspect } from "@/lib/research/sections";
import type { PaperResponse } from "@/lib/research/types";
import { topicsOfPaper, tutorTopicOf } from "@/lib/research/anatomy";
import { comparisonRef } from "@/features/progress/events";
import { recordComparison, useVisibleFor } from "../activity";
import { useResearch } from "../store";
import { Assistant } from "./Assistant";
import { formatAuthors, formatDate } from "./PaperCard";

type Loaded = Record<string, PaperResponse | { error: string }>;

function Missing({ children = "Not separated in the source" }: { children?: React.ReactNode }) {
  return <span className="text-[12px] italic text-slate-600">{children}</span>;
}

/** Long source text, shortened with a way to read all of it. */
function Quote({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className={`text-[12.5px] leading-relaxed text-slate-200 ${open ? "" : "line-clamp-5"}`}>{text}</p>
      {text.length > 320 && (
        <button type="button" onClick={() => setOpen(!open)} className="text-[11.5px] text-cyan-200/80 hover:text-cyan-100">
          {open ? "Less" : "More"}
        </button>
      )}
    </div>
  );
}

const ROWS: { label: string; hint: string; cell: (r: PaperResponse) => React.ReactNode }[] = [
  { label: "Published", hint: "Date as the source gives it", cell: (r) => formatDate(r.paper.date) ?? <Missing>Not given</Missing> },
  { label: "Journal", hint: "", cell: (r) => r.paper.journal ?? <Missing>Not given</Missing> },
  {
    label: "Study design",
    hint: "From indexed publication types",
    cell: (r) => {
      const d = designLabels(r.paper);
      return d.length ? d.join(", ") : <Missing>Not indexed</Missing>;
    },
  },
  {
    label: "Who or what was studied",
    hint: "NLM's MeSH check tags",
    cell: (r) => {
      const pop = indexedPopulation(r.paper);
      return pop ? pop.join(", ") : <Missing>Not indexed</Missing>;
    },
  },
  ...(
    [
      ["question", "Research question", "Abstract: background or objective"],
      ["methods", "Methods", "Abstract: methods"],
      ["findings", "Findings", "Abstract: results"],
      ["conclusions", "Authors' conclusions", "Abstract: conclusions"],
    ] as [Aspect, string, string][]
  ).map(([aspect, label, hint]) => ({
    label,
    hint,
    cell: (r: PaperResponse) => {
      const t = abstractAspect(r.paper.abstract, aspect);
      return t ? <Quote text={t} /> : <Missing>{r.paper.abstract ? "This abstract is not divided into sections" : "No abstract in the index"}</Missing>;
    },
  })),
  {
    label: "Stated limitations",
    hint: "From the open full text, when there is one",
    cell: (r) => {
      const l = statedLimitations(r.fullText);
      return l ? (
        <div>
          <Quote text={l.text} />
          <p className="mt-1 text-[11px] text-slate-500">From “{l.where}”</p>
        </div>
      ) : (
        <Missing>{r.fullText ? "No limitations section in the full text" : "Full text not available here"}</Missing>
      );
    },
  },
  {
    label: "Notices",
    hint: "Retractions, concerns, corrections",
    cell: (r) => {
      const n = noticeSummary(r.paper);
      return n.text ? <span className={n.level === "retracted" ? "text-red-200" : "text-amber-200"}>{n.text}</span> : <Missing>None listed</Missing>;
    },
  },
  { label: "Conflicts of interest", hint: "Statement in the record", cell: (r) => (r.paper.coi ? <Quote text={r.paper.coi} /> : <Missing>No statement in the record</Missing>) },
];

export function CompareView() {
  const ids = useResearch((s) => s.compare);
  const toggle = useResearch((s) => s.toggleCompare);
  const clear = useResearch((s) => s.clearCompare);
  const [loaded, setLoaded] = useState<Loaded>({});

  useEffect(() => {
    for (const id of ids)
      if (!loaded[id])
        void call<PaperResponse>(`/api/research/paper/${id}`).then((r) => setLoaded((l) => ({ ...l, [id]: r.ok ? r.data : { error: r.error } })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  const loadedPapers = ids.map((id) => loaded[id]).filter((r): r is PaperResponse => !!r && "paper" in r).map((r) => r.paper);
  // Learning record: 30 s with 2–4 loaded papers side by side counts as a completed comparison.
  // The topic is kept only when every paper is indexed under the same HUMANX topic.
  const shared = [...new Set(loadedPapers.map((p) => tutorTopicOf(topicsOfPaper(p.mesh)[0]?.topic)))];
  useVisibleFor(loadedPapers.length >= 2 ? comparisonRef(loadedPapers.map((p) => p.id)) : null, true, 30, () =>
    recordComparison(loadedPapers.map((p) => p.id), shared.length === 1 ? shared[0] : null),
  );

  if (ids.length === 0)
    return (
      <EmptyState icon={Columns3} title="Nothing to compare yet">
        Choose “Compare” on two to four papers in your search results or while reading. The table lines up what each source reports, side by side.
      </EmptyState>
    );

  const ready = ids.map((id) => loaded[id]).filter((r): r is PaperResponse => !!r && "paper" in r);
  const notes = ready.length > 1 ? comparability(ready.map((r) => r.paper)) : [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="measure text-[12.5px] leading-relaxed text-slate-400">
          Every cell is copied from the source or its indexing. Where a source does not separate something, the cell says so rather than guessing.
        </p>
        <button type="button" onClick={clear} className="text-[12px] text-slate-500 hover:text-slate-200">
          Clear comparison
        </button>
      </div>
      {ids.length === 1 && <p className="text-[12.5px] text-amber-200">Add at least one more paper to compare.</p>}
      {notes.length > 0 && (
        <div role="note" className="rounded-control border border-warning/35 bg-warning/[0.06] p-3">
          <p className="flex items-center gap-2 text-[13px] text-amber-100">
            <AlertTriangle size={14} aria-hidden /> Compare with care
          </p>
          <ul className="mt-1.5 list-disc pl-5 text-[12.5px] leading-relaxed text-slate-300">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="thin-scroll overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-ink-900/70">
              <th scope="col" className="w-[160px] p-3 text-[11px] font-normal uppercase tracking-[0.14em] text-slate-500">
                <span className="sr-only">Aspect</span>
              </th>
              {ids.map((id) => {
                const r = loaded[id];
                return (
                  <th key={id} scope="col" className="min-w-[220px] p-3 align-top font-normal">
                    {!r ? (
                      <SkeletonText rows={2} />
                    ) : "error" in r ? (
                      <span className="text-[12.5px] text-amber-200">{r.error}</span>
                    ) : (
                      <>
                        <Link href={`/research/paper/${id}`} className="line-clamp-3 text-[13px] font-medium leading-snug text-slate-50 hover:text-cyan-100">
                          {r.paper.title}
                        </Link>
                        <span className="mt-1 block text-[11.5px] text-slate-500">{formatAuthors(r.paper.authors, r.paper.authorsTotal)}</span>
                      </>
                    )}
                    <button type="button" onClick={() => toggle(id)} className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-200">
                      <X size={11} aria-hidden /> Remove
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-b border-line/60 align-top last:border-0">
                <th scope="row" className="p-3 font-normal">
                  <span className="block text-[12.5px] text-slate-200">{row.label}</span>
                  {row.hint && <span className="block text-[11px] text-slate-600">{row.hint}</span>}
                </th>
                {ids.map((id) => {
                  const r = loaded[id];
                  return (
                    <td key={id} className="p-3 text-[12.5px] text-slate-200">
                      {r && "paper" in r ? row.cell(r) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11.5px] text-slate-500">{DESIGN_CAVEAT}</p>
      {ready.length >= 2 && <Assistant paperIds={ready.map((r) => r.paper.id)} mode="compare" />}
    </div>
  );
}
