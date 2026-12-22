"use client";

import { useEffect, useRef, useState } from "react";
import { Library, Loader2, Search as SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorNotice, SkeletonText } from "@/components/ui/feedback";
import { call } from "@/features/courses/client";
import { TOPIC_BY_ID, tutorTopicOf } from "@/lib/research/anatomy";
import { describeSearch, FIELD_LABEL, searchParams, TYPE_LABEL, type Field, type Search, type TypeFilter } from "@/lib/research/query";
import { PROVIDERS, type Paper, type ProviderStatus, type SearchResponse } from "@/lib/research/types";
import { usePageTopic } from "@/features/ai-tutor/usePageTopic";
import { useResearch } from "../store";
import { PaperCard } from "./PaperCard";
import { TopicLinks } from "./TopicLinks";

interface Results {
  papers: Paper[];
  providers: ProviderStatus[];
  next: string | null;
}

/** The search form. Submitting changes the page address, which runs the search. */
export function SearchForm({ search, onSubmit }: { search: Search | null; onSubmit: (s: Search) => void }) {
  const [q, setQ] = useState(search?.q ?? "");
  const [field, setField] = useState<Field>(search?.field ?? "all");
  const [type, setType] = useState<TypeFilter | null>(search?.type ?? null);
  const [oa, setOa] = useState(search?.openAccess ?? false);
  const [newest, setNewest] = useState(search?.sort === "newest");
  const topic = search?.topic ?? null;
  const [keepTopic, setKeepTopic] = useState(true);
  useEffect(() => {
    setQ(search?.q ?? "");
    setField(search?.field ?? "all");
    setType(search?.type ?? null);
    setOa(search?.openAccess ?? false);
    setNewest(search?.sort === "newest");
    setKeepTopic(true);
  }, [search]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ q: q.trim(), field, topic: keepTopic ? topic : null, type, openAccess: oa, sort: newest ? "newest" : "relevance" });
  };
  const topicLabel = topic ? TOPIC_BY_ID.get(topic)?.label : null;

  return (
    <form onSubmit={submit} role="search" className="flex flex-col gap-3 rounded-card border border-line bg-ink-900/50 p-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1">
          <span className="text-[12px] text-slate-400">Search the literature</span>
          <span className="relative">
            <SearchIcon size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={120}
              placeholder={field === "author" ? "e.g. Braunwald E" : "e.g. cardiac muscle regeneration"}
              className="h-10 w-full rounded-control border border-line-strong bg-ink-950 pl-9 pr-3 text-[14px] text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none"
            />
          </span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] text-slate-400">In</span>
          <select value={field} onChange={(e) => setField(e.target.value as Field)} className="h-10 rounded-control border border-line-strong bg-ink-950 px-2.5 text-[13px] text-slate-100">
            {(Object.keys(FIELD_LABEL) as Field[]).map((f) => (
              <option key={f} value={f}>
                {FIELD_LABEL[f]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="primary" icon={SearchIcon}>
          Search
        </Button>
      </div>
      {topicLabel && (
        <label className="flex items-center gap-2 text-[12.5px] text-slate-300">
          <input type="checkbox" checked={keepTopic} onChange={(e) => setKeepTopic(e.target.checked)} className="accent-[var(--color-accent)]" />
          Only papers indexed under <span className="text-cyan-100">{topicLabel}</span> (MeSH “{TOPIC_BY_ID.get(topic!)!.mesh}”)
        </label>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <fieldset className="flex flex-wrap items-center gap-1.5">
          <legend className="sr-only">Publication type</legend>
          {([null, "systematic-review", "meta-analysis", "rct", "review"] as const).map((t) => (
            <button
              key={t ?? "any"}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={`h-7 rounded-xs border px-2 text-[12px] ${type === t ? "border-accent/60 bg-accent-soft text-cyan-50" : "border-line text-slate-400 hover:text-slate-200"}`}
            >
              {t ? TYPE_LABEL[t] : "Any type"}
            </button>
          ))}
        </fieldset>
        <label className="flex items-center gap-1.5 text-[12.5px] text-slate-300">
          <input type="checkbox" checked={oa} onChange={(e) => setOa(e.target.checked)} className="accent-[var(--color-accent)]" /> Open access only
        </label>
        <label className="flex items-center gap-1.5 text-[12.5px] text-slate-300">
          <input type="checkbox" checked={newest} onChange={(e) => setNewest(e.target.checked)} className="accent-[var(--color-accent)]" /> Newest first
        </label>
      </div>
    </form>
  );
}

function ProviderLine({ providers }: { providers: ProviderStatus[] }) {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-500" aria-live="polite">
      {providers.map((p) => (
        <span key={p.provider} className={!p.ok || (p.note && p.total !== null) ? "text-amber-200" : ""}>
          {!p.ok
            ? `${p.provider} unavailable. ${p.error ?? ""}`
            : p.total === null
              ? `${p.provider}: ${p.note ?? ""}`
              : `${p.provider}: ${p.total.toLocaleString()} matches${p.note ? `. ${p.note}` : ""}`}
        </span>
      ))}
    </p>
  );
}

/** Textbook background from NCBI Bookshelf, beside the papers. */
function Books({ search }: { search: Search }) {
  const [state, setState] = useState<{ papers: Paper[] } | { error: string } | null>(null);
  const key = searchParams({ ...search, type: null, openAccess: false, sort: "relevance" }).toString();
  useEffect(() => {
    let live = true;
    setState(null);
    void call<{ papers: Paper[] }>(`/api/research/books?${key}`).then((r) => live && setState(r.ok ? r.data : { error: r.error }));
    return () => {
      live = false;
    };
  }, [key]);
  if (search.field === "author") return null;
  return (
    <aside aria-label="Textbook background" className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500">
        <Library size={13} aria-hidden /> Textbook background
      </h3>
      {!state ? (
        <SkeletonText rows={4} />
      ) : "error" in state ? (
        <p className="text-[12.5px] text-amber-200">{state.error}</p>
      ) : state.papers.length === 0 ? (
        <p className="text-[12.5px] text-slate-500">No Bookshelf chapters match.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {state.papers.map((b) => (
            <li key={b.id} className="rounded-control border border-line p-2.5">
              <a href={b.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[13px] leading-snug text-slate-100 hover:text-cyan-100">
                {b.title}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <p className="mt-0.5 text-[11.5px] italic text-slate-500">{[b.book, b.date].filter(Boolean).join(" · ")}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-slate-600">From {PROVIDERS["NCBI Bookshelf"].attribution}.</p>
    </aside>
  );
}

export function SearchResults({ search }: { search: Search }) {
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const searched = useResearch((s) => s.searched);
  const explored = useResearch((s) => s.explored);
  const key = searchParams(search).toString();
  const attempt = useRef(0);

  const run = async () => {
    const mine = ++attempt.current;
    setResults(null);
    setError(null);
    const r = await call<SearchResponse>(`/api/research/search?${key}`);
    if (mine !== attempt.current) return;
    if (r.ok) {
      setResults(r.data);
      searched(key, describeSearch(search));
      if (search.topic) explored(search.topic);
    } else setError(r.error);
  };
  useEffect(() => {
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loadMore = async () => {
    if (!results?.next) return;
    setMore(true);
    const r = await call<SearchResponse>(`/api/research/search?${key}&next=${encodeURIComponent(results.next)}`);
    setMore(false);
    if (r.ok) {
      const seen = new Set(results.papers.map((p) => p.id));
      setResults({ papers: [...results.papers, ...r.data.papers.filter((p) => !seen.has(p.id))], providers: r.data.providers, next: r.data.next });
    } else setError(r.error);
  };

  const topic = search.topic ? TOPIC_BY_ID.get(search.topic) : null;
  usePageTopic(tutorTopicOf(topic));
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
      <section aria-label="Results" className="flex min-w-0 flex-col gap-3">
        {topic && <TopicLinks topic={topic} />}
        {error && !results && <ErrorNotice what={error} fix="The research sources may be busy. Try again in a moment." onRetry={() => void run()} />}
        {!results && !error && (
          <div className="flex flex-col gap-3" role="status" aria-label="Searching">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-card border border-line p-4">
                <SkeletonText rows={4} />
              </div>
            ))}
          </div>
        )}
        {results && (
          <>
            <ProviderLine providers={results.providers} />
            {results.papers.length === 0 ? (
              <EmptyState icon={SearchIcon} title="No papers match">
                Try fewer or broader words, remove a filter, or search a topic instead.
              </EmptyState>
            ) : (
              <ul className="flex flex-col gap-3">
                {results.papers.map((p) => (
                  <li key={p.id}>
                    <PaperCard paper={p} topic={search.topic} />
                  </li>
                ))}
              </ul>
            )}
            {results.next && (
              <Button onClick={() => void loadMore()} busy={more} icon={more ? Loader2 : undefined} className="self-start">
                More results
              </Button>
            )}
            {error && <p className="text-[12.5px] text-amber-200">{error}</p>}
            <p className="text-[11px] leading-relaxed text-slate-600">
              Results from {PROVIDERS["Europe PMC"].attribution} and {PROVIDERS.PubMed.attribution}, shown alternately and merged when both list the same paper.
              Abstracts are shown as the sources provide them.
            </p>
          </>
        )}
      </section>
      <Books search={search} />
    </div>
  );
}
