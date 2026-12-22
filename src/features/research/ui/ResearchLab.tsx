"use client";

import { useEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BookMarked, Columns3, Compass, FlaskConical, Search as SearchIcon } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { readSearch, searchParams, type Search } from "@/lib/research/query";
import type { ResearchTopic } from "@/lib/research/anatomy";
import { loadResearch, useResearch } from "../store";
import { CompareView } from "./CompareView";
import { Discover } from "./Discover";
import { LibraryView } from "./LibraryView";
import { SearchForm, SearchResults } from "./SearchView";

type Tab = "discover" | "search" | "library" | "compare";

/** Faint grid and an ECG-like trace: a quiet laboratory backdrop behind the header. */
function Backdrop() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[220px] w-full opacity-[0.35]" preserveAspectRatio="none" viewBox="0 0 1200 220">
      <defs>
        <pattern id="rgrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="rgba(120,200,220,0.07)" strokeWidth="1" />
        </pattern>
        <linearGradient id="rfade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id="rmask">
          <rect width="1200" height="220" fill="url(#rfade)" />
        </mask>
      </defs>
      <g mask="url(#rmask)">
        <rect width="1200" height="220" fill="url(#rgrid)" />
        <path d="M0 150 H420 l14 -8 l10 8 h18 l8 -46 l10 78 l9 -32 h36 l12 -10 l12 10 H1200" fill="none" stroke="rgba(94,234,212,0.35)" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

export function ResearchLab() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const compareCount = useResearch((s) => s.compare.length);
  const savedCount = useResearch((s) => Object.keys(s.papers).length);
  useEffect(() => loadResearch(), []);

  const search = useMemo<Search | null>(() => {
    const s = readSearch(params);
    return "error" in s ? null : s;
  }, [params]);
  const tab: Tab = (["discover", "search", "library", "compare"] as const).find((t) => t === params.get("tab")) ?? (search ? "search" : "discover");

  const go = (next: URLSearchParams) => router.push(`${path}?${next}`, { scroll: false });
  const runSearch = (s: Search) => go(searchParams(s));
  const setTab = (t: Tab) => {
    const next = t === "search" && search ? searchParams(search) : new URLSearchParams();
    if (t !== "search" && t !== "discover") next.set("tab", t);
    if (t === "search" && !search) next.set("tab", "search");
    go(next);
  };
  const openTopic = (t: ResearchTopic) => runSearch({ q: "", field: "all", topic: t.id, type: null, openAccess: false, sort: "relevance" });

  const tabs: { key: Tab; label: string; icon: typeof Compass; count?: number }[] = [
    { key: "discover", label: "Discover", icon: Compass },
    { key: "search", label: "Search", icon: SearchIcon },
    { key: "library", label: "Library", icon: BookMarked, count: savedCount },
    { key: "compare", label: "Compare", icon: Columns3, count: compareCount },
  ];

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll relative flex-1 overflow-y-auto">
        <Backdrop />
        <div className="relative mx-auto flex max-w-[1180px] flex-col gap-7 px-4 py-9 sm:px-6">
          <header className="flex flex-col gap-2">
            <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/60">
              <FlaskConical size={12} aria-hidden /> Research Lab
            </p>
            <h1 className="font-display text-[32px] leading-tight text-medical">The science behind the body</h1>
            <p className="measure text-[13.5px] leading-relaxed text-slate-400">
              Search published biomedical research from Europe PMC, PubMed and NCBI Bookshelf, read it beside the 3D anatomy, and question the evidence. What a source reports, a simplified explanation and AI interpretation are always kept apart.
            </p>
          </header>
          <div role="tablist" aria-label="Research Lab" className="flex flex-wrap gap-1 border-b border-line">
            {tabs.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`-mb-px flex h-10 items-center gap-2 border-b-2 px-3 text-[13px] ${tab === t.key ? "border-accent text-slate-50" : "border-transparent text-slate-400 hover:text-slate-200"}`}
              >
                <t.icon size={14} aria-hidden /> {t.label}
                {!!t.count && <span className="rounded-full bg-white/[0.06] px-1.5 text-[11px] tabular-nums text-slate-300">{t.count}</span>}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="hx-enter" key={tab}>
            {tab === "discover" && <Discover onTopic={openTopic} onSearch={(p) => go(new URLSearchParams(p))} />}
            {tab === "search" && (
              <div className="flex flex-col gap-5">
                <SearchForm search={search} onSubmit={runSearch} />
                {search ? <SearchResults search={search} /> : <p className="text-[13px] text-slate-500">Search by topic, structure, disease, process, keyword, title or author.</p>}
              </div>
            )}
            {tab === "library" && <LibraryView />}
            {tab === "compare" && <CompareView />}
          </div>
          <p className="border-t border-line pt-4 text-[11.5px] leading-relaxed text-slate-600">
            For learning and research only, not medical advice. HUMANX does not host papers: records and abstracts are retrieved from the sources named on each item, and full texts are shown only when open access under an open licence.
          </p>
        </div>
      </main>
    </div>
  );
}
