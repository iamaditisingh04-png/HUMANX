"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/feedback";
import { SearchField } from "@/components/ui/SearchField";
import { useScrollMemory } from "@/lib/useScrollMemory";
import { TopNav } from "@/components/layout/TopNav";
import { DISEASES } from "@/data/diseases";
import { getOrgan } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import { useMedicalData } from "@/lib/medical/useMedicalData";
import type { HealthTopic, ResearchArticle } from "@/lib/medical/types";
import { ExternalLink, SourceBlock } from "@/features/organ-inspector/ExternalReferences";

const SUGGESTIONS = ["Asthma", "Heart failure", "Kidney stones", "Cirrhosis", "Stroke", "Osteoporosis"];

/** Disease / topic search across MedlinePlus and PubMed, with HUMANX's curated entries as the local fallback. */
export function MedicalLibrary() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLElement>(null);
  useScrollMemory(scroller, "library");

  const q = encodeURIComponent(query);
  const topics = useMedicalData<HealthTopic>(query ? `/api/medical/topics?q=${q}` : null, 0);
  const research = useMedicalData<ResearchArticle>(query ? `/api/medical/research?q=${q}` : null, 0);

  // Curated local entries always work offline.
  const local = useMemo(() => {
    const t = query.toLowerCase();
    if (!t) return [];
    return DISEASES.filter((d) => d.name.toLowerCase().includes(t) || d.summary.toLowerCase().includes(t) || d.category.toLowerCase().includes(t));
  }, [query]);

  const search = (term: string) => {
    const v = term.trim();
    setInput(v);
    // Same rule as the server, explained here so the typed text is kept and can be corrected.
    if (!/^[\p{L}\p{N} ,.'-]{2,80}$/u.test(v)) {
      setError(v.length < 2 ? "Type at least two letters, for example “asthma”." : "Use only letters, numbers, spaces, commas, full stops, apostrophes and hyphens.");
      return;
    }
    setError(null);
    setQuery(v);
  };

  const openInExplorer = (organId: string) => {
    useAnatomyStore.getState().select(organId);
    router.push(`/explorer?focus=${encodeURIComponent(organId)}`);
  };

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main ref={scroller} className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1080px] px-5 py-8 sm:px-8 sm:py-10">
          <p className="section-label mb-2 flex items-center gap-2">
            <BookOpen size={12} /> Medical library
          </p>
          <h1 className="font-display text-[28px] font-medium tracking-tight text-slate-50">Search diseases and anatomy topics</h1>
          <p className="mt-2 max-w-[640px] text-[13px] leading-relaxed text-slate-400">
            Live results from MedlinePlus and PubMed (U.S. National Library of Medicine), alongside HUMANX&apos;s curated entries.
            Educational use only — not medical advice.
          </p>

          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search(input);
            }}
            className="mt-6 flex max-w-[640px] flex-wrap items-start gap-2"
          >
            <SearchField
              label="Disease or anatomy topic"
              value={input}
              onChange={(v) => {
                setInput(v);
                setError(null);
              }}
              example="asthma, hepatitis or scoliosis"
              helper="One or two words work best. Press Enter to search."
              error={error}
              className="min-w-[240px] flex-1"
            />
            <div className="pt-[26px]">
              <Button type="submit" variant="primary">
                Search
              </Button>
            </div>
          </form>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => search(s)} className="rounded-xs border border-line px-2 py-1 text-[11.5px] text-slate-400 hover:border-line-strong hover:text-slate-100">
                {s}
              </button>
            ))}
          </div>

          {!query && (
            <div className="mt-8 border-t border-line pt-3">
              <EmptyState title="Three sources in one search" action={<Button size="sm" onClick={() => search("Asthma")}>Try it with asthma</Button>}>
                You will see plain-language topics from MedlinePlus, recent reviews from PubMed, and HUMANX entries that link straight to the affected structure.
              </EmptyState>
            </div>
          )}
          {query && (
            <div className="mt-10 grid gap-x-10 gap-y-8 lg:grid-cols-[1fr_1fr_280px]">
              <section aria-label="MedlinePlus results">
                <SourceBlock title="Health topics" state={topics.state} retry={topics.retry} empty={`MedlinePlus has no health topics for “${query}”.`}>
                  {(items) => (
                    <ul className="flex flex-col gap-4">
                      {items.map((t) => (
                        <li key={t.url}>
                          <ExternalLink href={t.url}>{t.title}</ExternalLink>
                          {t.altTitles.length > 0 && <p className="mt-0.5 text-[10.5px] text-slate-600">Also: {t.altTitles.join(", ")}</p>}
                          {t.summary && <p className="mt-1 text-[12px] leading-relaxed text-slate-400">{t.summary}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </SourceBlock>
              </section>

              <section aria-label="PubMed results">
                <SourceBlock title="Research reviews" state={research.state} retry={research.retry} empty={`No PubMed reviews matched “${query}”.`}>
                  {(items) => (
                    <ul className="flex flex-col gap-3">
                      {items.map((a) => (
                        <li key={a.pmid}>
                          <ExternalLink href={a.url}>{a.title}</ExternalLink>
                          <p className="mt-0.5 font-mono text-[10.5px] tracking-wide text-slate-600">
                            {[a.authors, a.journal, a.year].filter(Boolean).join(" · ")} · PMID {a.pmid}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </SourceBlock>
              </section>

              <section aria-label="HUMANX curated entries">
                <h5 className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-400">
                  In HUMANX <span className="font-mono text-[10px] uppercase tracking-wider text-slate-600">Local</span>
                </h5>
                {local.length ? (
                  <ul className="flex flex-col gap-3">
                    {local.map((d) => (
                      <li key={d.id} className="border-b border-line pb-3 last:border-b-0">
                        <p className="text-[12.5px] text-slate-200">{d.name}</p>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{d.summary}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {d.affectedOrganIds.filter((id) => getOrgan(id)).map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => openInExplorer(id)}
                              className="rounded-xs border border-line px-1.5 py-0.5 text-[10.5px] text-slate-400 hover:border-accent/40 hover:text-slate-100"
                            >
                              {getOrgan(id)!.name} →
                            </button>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11.5px] text-slate-500">No curated entries match.</p>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
