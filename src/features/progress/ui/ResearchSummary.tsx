"use client";

import { useResearch } from "@/features/research/store";
import { listOf, type Analytics } from "../engine";
import { paperIdsOf, type LearningEvent } from "../events";

/**
 * Titles for research events come from the student's own saved library in this browser; the learning
 * record itself holds only paper ids. Unsaved papers are shown by their identifier.
 */
export function paperTitles(e: LearningEvent): string | null {
  const ids = paperIdsOf(e);
  if (!ids.length) return null;
  const papers = useResearch.getState().papers;
  if (!ids.every((id) => papers[id])) return null;
  const short = (t: string) => (t.length > 70 ? `${t.slice(0, 67).trimEnd()}…` : t);
  return listOf(ids.map((id) => `“${short(papers[id].title)}”`));
}

/** Research Lab numbers in "Activity and results": reading is activity; only the exercises are results. */
export function ResearchSummary({ r }: { r: Analytics["research"] }) {
  if (!r.papers && !r.abstracts && !r.notes && !r.comparisons && !r.checks) return null;
  return (
    <div className="mt-8 border-t border-line pt-5">
      <h3 className="text-[13px] text-slate-200">Research Lab</h3>
      <p className="text-[11.5px] text-slate-500">Reading papers is activity. Only the reading exercises measure anything, and they test reading research, not anatomy.</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-[12.5px] sm:grid-cols-3">
        <dt className="text-slate-500">Papers opened</dt>
        <dd className="tabular-nums text-slate-200">{r.papers}</dd>
        <dt className="text-slate-500">Abstracts read</dt>
        <dd className="tabular-nums text-slate-200">{r.abstracts}</dd>
        <dt className="text-slate-500">Papers with notes</dt>
        <dd className="tabular-nums text-slate-200">{r.notes}</dd>
        <dt className="text-slate-500">Comparisons</dt>
        <dd className="tabular-nums text-slate-200">{r.comparisons}</dd>
        <dt className="text-slate-500">Reading exercises</dt>
        <dd className="tabular-nums text-slate-200">
          {r.checks}
          {r.checkAverage !== null && <span className="ml-1.5 text-slate-500">({Math.round(r.checkAverage * 100)}% right on average)</span>}
        </dd>
      </dl>
    </div>
  );
}
