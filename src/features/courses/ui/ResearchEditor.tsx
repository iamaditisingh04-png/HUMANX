"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { call } from "@/features/courses/client";
import { loadResearch, useResearch } from "@/features/research/store";
import type { Paper, SearchResponse } from "@/lib/research/types";
import { LIMITS, type Block, type ResearchRef } from "../model";
import { field } from "./Studio";

type ResearchBlock = Extract<Block, { type: "research" }>;

const area = "w-full rounded-control border border-line-strong bg-ink-950 px-3 py-2 text-[13.5px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none";

/** The fields a reading list keeps, copied from the source record. */
function refFrom(p: { id: string; title: string; authors: string[]; journal: string | null; date: string | null; sourceUrl: string }): ResearchRef {
  const authors = p.authors.length > 3 ? `${p.authors.slice(0, 3).join(", ")} et al.` : p.authors.join(", ");
  return { id: p.id, title: p.title, authors, journal: p.journal, year: /^\d{4}/.exec(p.date ?? "")?.[0] ?? null, url: p.sourceUrl, note: "" };
}

/**
 * A reading list for a lesson. Papers are only ever added from a search of the research sources or
 * from the educator's own Research Lab library, never typed in, and they are checked against the
 * source again when the course is published.
 */
export function ResearchEditor({ block: b, onChange }: { block: ResearchBlock; onChange: (b: Block) => void }) {
  const saved = useResearch((s) => s.papers);
  useEffect(() => loadResearch(), []);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Paper[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ResearchBlock>) => onChange({ ...b, ...patch });
  const has = (id: string) => b.papers.some((p) => p.id === id);
  const add = (r: ResearchRef) => !has(r.id) && b.papers.length < LIMITS.papers && set({ papers: [...b.papers, r] });
  const move = (i: number, d: -1 | 1) => {
    const papers = [...b.papers];
    [papers[i], papers[i + d]] = [papers[i + d], papers[i]];
    set({ papers });
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setBusy(true);
    setError(null);
    const r = await call<SearchResponse>(`/api/research/search?${new URLSearchParams({ q: q.trim() })}`);
    setBusy(false);
    if (r.ok) setResults(r.data.papers.filter((p) => p.kind !== "book").slice(0, 8));
    else setError(r.error);
  };
  const library = Object.values(saved).filter((p) => p.kind !== "book" && !has(p.id));

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-[12px] text-slate-400">Title</span>
        <input value={b.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Reading: how cardiac muscle regenerates" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[12px] text-slate-400">What students should do</span>
        <textarea value={b.task} maxLength={800} rows={3} onChange={(e) => set({ task: e.target.value })} placeholder="e.g. Read both abstracts. Note each study's design and population, then say whether their findings can be compared." className={area} />
      </label>

      <div>
        <p className="mb-1.5 text-[12px] text-slate-400">
          Papers ({b.papers.length} of {LIMITS.papers})
        </p>
        {b.papers.length === 0 ? (
          <p className="text-[12px] text-slate-600">Search below or add from your Research Lab library.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {b.papers.map((p, i) => (
              <li key={p.id} className="rounded-control border border-line p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <a href={`/research/paper/${p.id}`} target="_blank" rel="noopener noreferrer" className="text-[13px] leading-snug text-slate-100 hover:text-cyan-100">
                      {p.title}
                    </a>
                    <p className="text-[11.5px] text-slate-500">{[p.authors, p.journal, p.year].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" className="grid h-7 w-7 place-items-center rounded-xs text-slate-500 hover:text-slate-100 disabled:opacity-30">
                      <ArrowUp size={13} />
                    </button>
                    <button type="button" disabled={i === b.papers.length - 1} onClick={() => move(i, 1)} aria-label="Move down" className="grid h-7 w-7 place-items-center rounded-xs text-slate-500 hover:text-slate-100 disabled:opacity-30">
                      <ArrowDown size={13} />
                    </button>
                    <button type="button" onClick={() => set({ papers: b.papers.filter((x) => x.id !== p.id) })} aria-label={`Remove ${p.title}`} className="grid h-7 w-7 place-items-center rounded-xs text-slate-500 hover:text-red-200">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <input
                  value={p.note}
                  maxLength={300}
                  onChange={(e) => set({ papers: b.papers.map((x) => (x.id === p.id ? { ...x, note: e.target.value } : x)) })}
                  placeholder="Why you recommend it (optional)"
                  aria-label={`Why you recommend ${p.title}`}
                  className={`${field} mt-2`}
                />
              </li>
            ))}
          </ol>
        )}
      </div>

      <form onSubmit={search} className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} placeholder="Search Europe PMC and PubMed" aria-label="Search for papers" className={`${field} min-w-[220px] flex-1`} />
        <Button type="submit" size="sm" icon={Search} busy={busy}>
          Search
        </Button>
      </form>
      {error && <p className="text-[12px] text-amber-200">{error}</p>}
      {results && (
        <ul className="flex flex-col gap-1.5">
          {results.length === 0 && <li className="text-[12px] text-slate-500">No papers match.</li>}
          {results.map((p) => (
            <li key={p.id} className="flex items-start justify-between gap-2 rounded-control border border-line/70 p-2">
              <div className="min-w-0">
                <p className="text-[12.5px] leading-snug text-slate-200">{p.title}</p>
                <p className="text-[11px] text-slate-500">{[p.journal, p.date?.slice(0, 4), p.pubTypes.slice(0, 2).join(", ")].filter(Boolean).join(" · ")}</p>
              </div>
              <Button size="sm" icon={Plus} disabled={has(p.id) || b.papers.length >= LIMITS.papers} onClick={() => add(refFrom(p))}>
                {has(p.id) ? "Added" : "Add"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {library.length > 0 && (
        <details className="rounded-control border border-line p-2.5">
          <summary className="cursor-pointer text-[12.5px] text-slate-300">From your Research Lab library ({library.length})</summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {library.slice(0, 30).map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] leading-snug text-slate-300">{p.title}</span>
                <Button size="sm" icon={Plus} disabled={b.papers.length >= LIMITS.papers} onClick={() => add(refFrom({ ...p, authors: p.authors }))}>
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-[11.5px] text-slate-500">Titles, authors and journals come from the source records and are checked again when you publish. A paper that can no longer be found at its source stops the course from publishing.</p>
    </div>
  );
}
