"use client";

import Link from "next/link";
import { ArrowUpRight, FlaskConical } from "lucide-react";
import { topicForOrgan } from "@/lib/research/anatomy";
import { ErrorNotice, SkeletonHandoff } from "@/components/ui/feedback";
import { useMedicalData, type MedicalDataState } from "@/lib/medical/useMedicalData";
import type { HealthTopic, ResearchArticle } from "@/lib/medical/types";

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
            className="font-mono text-[10px] uppercase tracking-wider text-slate-600 hover:text-slate-300"
          >
            {state.data.source.name}
          </a>
        )}
      </h5>
      <div aria-live="polite" aria-busy={state.status === "loading"}>
        <SkeletonHandoff loading={state.status === "loading" || state.status === "idle"} rows={2}>
          {state.status === "error" && (
            <ErrorNotice what={state.error} fix="Check your connection and try again. Everything stored in HUMANX still works without it." onRetry={retry} />
          )}
          {state.status === "ready" &&
            (state.data.items.length ? (
              <>
                {children(state.data.items)}
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">Source: {state.data.source.attribution}.</p>
              </>
            ) : (
              <p className="text-[12.5px] leading-relaxed text-slate-400">{empty}</p>
            ))}
        </SkeletonHandoff>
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

      <ResearchLabLink href={topicForOrgan(organId) ? `/research?topic=${topicForOrgan(organId)!.id}` : null} />
      <SourceBlock title="Recent research reviews" state={research.state} retry={research.retry} empty="No PubMed reviews matched this structure.">
        {(items) => (
          <ul className="flex flex-col gap-2.5">
            {items.map((a) => (
              <li key={a.pmid}>
                <Link href={`/research/paper/pmid-${a.pmid}`} className="text-[12.5px] leading-snug text-slate-200 hover:text-accent">
                  {a.title}
                </Link>
                <p className="mt-0.5 font-mono text-[10.5px] tracking-wide text-slate-600">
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

/** Opens the structure's research topic in the Research Lab (only where HUMANX maps it to a MeSH heading). */
export function ResearchLabLink({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <Link href={href} className="mb-4 flex items-center gap-2 rounded-control border border-accent/30 bg-accent-soft/40 px-3 py-2 text-[12.5px] text-cyan-50 hover:bg-accent-soft">
      <FlaskConical size={13} aria-hidden /> Investigate the research in the Research Lab
    </Link>
  );
}
