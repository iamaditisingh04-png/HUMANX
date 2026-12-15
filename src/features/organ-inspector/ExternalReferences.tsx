"use client";

import { ArrowUpRight, RotateCw } from "lucide-react";
import { useMedicalData, type MedicalDataState } from "@/lib/medical/useMedicalData";
import type { HealthTopic, ResearchArticle } from "@/lib/medical/types";

function Skeleton({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="h-2.5 w-3/4 animate-pulse rounded-[2px] bg-white/[0.06]" />
          <div className="h-2 w-full animate-pulse rounded-[2px] bg-white/[0.04]" />
        </div>
      ))}
    </div>
  );
}

/** Shared loading / error / empty handling for one external source. */
export function SourceBlock<T>({
  title,
  state,
  retry,
  empty,
  children,
}: {
  title: string;
  state: MedicalDataState<T>;
  retry: () => void;
  empty: string;
  children: (items: T[]) => React.ReactNode;
}) {
  return (
    <div className="mb-4 last:mb-0">
      <h5 className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-400">
        {title}
        {state.status === "ready" && (
          <a
            href={state.data.source.url}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[9px] uppercase tracking-wider text-slate-600 hover:text-slate-300"
          >
            {state.data.source.name}
          </a>
        )}
      </h5>
      <div aria-live="polite" aria-busy={state.status === "loading"}>
        {(state.status === "loading" || state.status === "idle") && <Skeleton rows={2} />}
        {state.status === "error" && (
          <div className="flex items-center justify-between gap-2 rounded-[3px] border border-line px-2.5 py-2 text-[11.5px] text-slate-500">
            <span>{state.error}</span>
            <button type="button" onClick={retry} className="flex shrink-0 items-center gap-1 text-slate-400 hover:text-slate-100">
              <RotateCw size={11} /> Retry
            </button>
          </div>
        )}
        {state.status === "ready" &&
          (state.data.items.length ? (
            <>
              {children(state.data.items)}
              <p className="mt-2 text-[10px] leading-relaxed text-slate-600">Source: {state.data.source.attribution}.</p>
            </>
          ) : (
            <p className="text-[11.5px] text-slate-500">{empty}</p>
          ))}
      </div>
    </div>
  );
}

export function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="group/link inline text-[12.5px] leading-snug text-slate-200 hover:text-accent">
      {children}
      <ArrowUpRight size={11} className="ml-0.5 inline -translate-y-px text-slate-600 group-hover/link:text-accent" />
    </a>
  );
}

/** Live references from MedlinePlus and PubMed. Curated local data stays in the panel as the fallback. */
export function ExternalReferences({ organId }: { organId: string }) {
  const id = encodeURIComponent(organId);
  const topics = useMedicalData<HealthTopic>(`/api/medical/topics?organ=${id}`);
  const research = useMedicalData<ResearchArticle>(`/api/medical/research?organ=${id}`);

  return (
    <>
      <SourceBlock title="Health topics" state={topics.state} retry={topics.retry} empty="MedlinePlus has no matching health topics.">
        {(items) => (
          <ul className="flex flex-col gap-3">
            {items.slice(0, 3).map((t) => (
              <li key={t.url}>
                <ExternalLink href={t.url}>{t.title}</ExternalLink>
                {t.summary && <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-slate-500">{t.summary}</p>}
              </li>
            ))}
          </ul>
        )}
      </SourceBlock>

      <SourceBlock title="Recent research reviews" state={research.state} retry={research.retry} empty="No PubMed reviews matched this structure.">
        {(items) => (
          <ul className="flex flex-col gap-2.5">
            {items.map((a) => (
              <li key={a.pmid}>
                <ExternalLink href={a.url}>{a.title}</ExternalLink>
                <p className="mt-0.5 font-mono text-[9.5px] tracking-wide text-slate-600">
                  {[a.authors, a.journal, a.year].filter(Boolean).join(" · ")} · PMID {a.pmid}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SourceBlock>
    </>
  );
}
