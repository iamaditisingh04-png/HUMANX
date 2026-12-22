"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, BookMarked, Check, Columns3, ExternalLink, Highlighter, Scale, Users } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { ErrorNotice, SkeletonText } from "@/components/ui/feedback";
import { toast } from "@/components/ui/toast";
import { call } from "@/features/courses/client";
import { topicsOfPaper, tutorTopicOf } from "@/lib/research/anatomy";
import { usePageTopic } from "@/features/ai-tutor/usePageTopic";
import { DESIGN, DESIGN_CAVEAT, designsOf, noticeSummary } from "@/lib/research/evidence";
import { indexedPopulation } from "@/lib/research/sections";
import { PROVIDERS, type PaperResponse, type Reference } from "@/lib/research/types";
import { LIMIT } from "../library";
import { recordResearch, useVisibleFor } from "../activity";
import { loadResearch, useResearch } from "../store";
import { Assistant } from "./Assistant";
import { Exercises } from "./Exercises";
import { formatAuthors, formatDate, Identifiers, PaperBadges } from "./PaperCard";
import { TopicLinks } from "./TopicLinks";

function Panel({ title, icon: Icon, children }: { title: string; icon?: typeof Scale; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-ink-900/60 p-4">
      <h3 className="mb-2 flex items-center gap-2 text-[13px] font-medium text-slate-100">
        {Icon && <Icon size={14} aria-hidden className="text-cyan-200/70" />} {title}
      </h3>
      {children}
    </section>
  );
}

function Evidence({ data }: { data: PaperResponse }) {
  const p = data.paper;
  const designs = designsOf(p);
  const notice = noticeSummary(p);
  const pop = indexedPopulation(p);
  return (
    <Panel title="Evidence context" icon={Scale}>
      <dl className="flex flex-col gap-3 text-[12.5px]">
        <div>
          <dt className="text-slate-500">Status</dt>
          <dd className={notice.level === "retracted" ? "text-red-200" : notice.level ? "text-amber-200" : "text-slate-200"}>{notice.text ?? "No retraction, correction or expression of concern is listed in the record."}</dd>
          {p.notices.map((n, i) =>
            n.url ? (
              <dd key={i}>
                <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-[11.5px] text-cyan-200/80 hover:text-cyan-100">
                  {n.reference ?? "The notice"}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </dd>
            ) : null,
          )}
        </div>
        <div>
          <dt className="text-slate-500">Study design, from indexing</dt>
          {designs.length ? (
            designs.map((d) => (
              <dd key={d} className="mt-1">
                <span className="text-slate-100">{DESIGN[d].label}.</span> <span className="text-slate-400">{DESIGN[d].about}</span>
              </dd>
            ))
          ) : (
            <dd className="text-slate-400">The record names no study design. Read the methods.</dd>
          )}
          <dd className="mt-1.5 text-[11.5px] text-slate-500">Publication types: {p.pubTypes.join(", ") || "none listed"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Who or what was studied (MeSH check tags)</dt>
          <dd className="text-slate-200">{pop ? pop.join(", ") : "Not indexed."}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Sample size</dt>
          <dd className="text-slate-400">Not a field in the source records. Look for it in the abstract or methods; the assistant can point to it if the abstract states it.</dd>
        </div>
        <div>
          <dt className="text-slate-500">Conflicts of interest</dt>
          <dd className="text-slate-200">{p.coi ?? <span className="text-slate-400">No statement in the record. That does not mean there are none.</span>}</dd>
        </div>
        {p.citedBy !== null && (
          <div>
            <dt className="text-slate-500">Cited by (Europe PMC)</dt>
            <dd className="text-slate-200">
              {p.citedBy.toLocaleString()} <span className="text-[11.5px] text-slate-500">Citations show attention, not quality.</span>
            </dd>
          </div>
        )}
      </dl>
      <p className="mt-3 border-t border-line pt-2.5 text-[11.5px] leading-relaxed text-slate-500">{DESIGN_CAVEAT} HUMANX gives no credibility score.</p>
    </Panel>
  );
}

function References({ id }: { id: string }) {
  const [state, setState] = useState<{ references: Reference[]; total: number } | { error: string } | "loading" | null>(null);
  const load = async () => {
    setState("loading");
    const r = await call<{ references: Reference[]; total: number }>(`/api/research/paper/${id}/references`);
    setState(r.ok ? r.data : { error: r.error });
  };
  if (!state)
    return (
      <Button size="sm" onClick={() => void load()}>
        Show the reference list
      </Button>
    );
  if (state === "loading") return <SkeletonText rows={4} />;
  if ("error" in state) return <ErrorNotice what={state.error} fix="Try again in a moment." onRetry={() => void load()} />;
  if (!state.references.length) return <p className="text-[12.5px] text-slate-500">Europe PMC has no reference list for this paper.</p>;
  return (
    <div>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[12.5px] leading-snug text-slate-300">
        {state.references.map((r, i) => (
          <li key={i}>
            {r.id ? (
              <Link href={`/research/paper/${r.id}`} className="text-slate-100 hover:text-cyan-100">
                {r.title ?? "Untitled reference"}
              </Link>
            ) : (
              <span className="text-slate-200">{r.title ?? "Untitled reference"}</span>
            )}
            <span className="text-slate-500"> {[r.authors, r.journal, r.year].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ol>
      {state.total > state.references.length && <p className="mt-2 text-[11.5px] text-slate-500">Showing {state.references.length} of {state.total}.</p>}
      <p className="mt-2 text-[11px] text-slate-600">Reference list as indexed by {PROVIDERS["Europe PMC"].attribution}.</p>
    </div>
  );
}

/** Bookmarks the text selected inside the reading column. */
function useSelection(root: React.RefObject<HTMLElement | null>) {
  const [sel, setSel] = useState<{ text: string; section: string } | null>(null);
  useEffect(() => {
    const on = () => {
      const s = window.getSelection();
      const text = s?.toString().replace(/\s+/g, " ").trim() ?? "";
      const node = s?.anchorNode instanceof Element ? s.anchorNode : s?.anchorNode?.parentElement;
      if (!text || text.length < 12 || !node || !root.current?.contains(node)) return setSel(null);
      setSel({ text: text.slice(0, LIMIT.passage), section: node.closest("[data-section]")?.getAttribute("data-section") ?? "" });
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, [root]);
  return [sel, () => setSel(null)] as const;
}

export function PaperReader({ id }: { id: string }) {
  const [data, setData] = useState<PaperResponse | null>(null);
  const [error, setError] = useState<{ text: string; status: number } | null>(null);
  const saved = useResearch((s) => s.papers[id]);
  const comparing = useResearch((s) => s.compare.includes(id));
  const allPassages = useResearch((s) => s.passages);
  const passages = useMemo(() => allPassages.filter((p) => p.paperId === id), [allPassages, id]);
  const { save, unsave, edit, toggleCompare, read, addPassage, removePassage } = useResearch.getState();
  const reading = useRef<HTMLDivElement>(null);
  const [sel, clearSel] = useSelection(reading);
  const [note, setNote] = useState("");

  const load = async () => {
    setError(null);
    const r = await call<PaperResponse>(`/api/research/paper/${id}`);
    if (r.ok) {
      setData(r.data);
      read(id, r.data.paper.title);
    } else setError({ text: r.error, status: r.status });
  };
  useEffect(() => {
    loadResearch();
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => setNote(saved?.note ?? ""), [saved?.note]);

  const p = data?.paper;
  const notice = p ? noticeSummary(p) : null;
  const topics = p ? topicsOfPaper(p.mesh) : [];
  // The tutor reads "this" as the paper's main indexed structure or condition.
  const topic = tutorTopicOf(topics[0]?.topic);
  usePageTopic(topic);
  // Learning record: opening is activity; 45 s with the abstract on screen counts as reviewing it.
  useEffect(() => {
    if (p) recordResearch("paper_opened", p.id, topic);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);
  useVisibleFor(p?.id ?? null, !!p?.abstract?.length, 45, () => p && recordResearch("abstract_reviewed", p.id, topic));
  const [allAuthors, setAllAuthors] = useState(false);

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-4 py-8 sm:px-6">
          <Link href="/research" className="inline-flex items-center gap-1.5 self-start text-[12.5px] text-slate-400 hover:text-slate-100">
            <ArrowLeft size={14} aria-hidden /> Research Lab
          </Link>
          {error && <ErrorNotice what={error.text} fix={error.status === 404 ? "Check the link, or search for the paper again." : "The research sources may be busy. Try again in a moment."} onRetry={error.status === 404 ? undefined : () => void load()} />}
          {!data && !error && (
            <div className="max-w-[760px]">
              <SkeletonText rows={8} />
            </div>
          )}
          {p && data && (
            <>
              {notice?.level === "retracted" && (
                <div role="alert" className="flex items-start gap-2 rounded-control border border-error/50 bg-error/10 p-3 text-[13px] text-red-100">
                  <AlertTriangle size={15} aria-hidden className="mt-0.5 shrink-0" /> {notice.text}
                </div>
              )}
              <header className="flex flex-col gap-2.5">
                <PaperBadges paper={p} />
                <h1 className="max-w-[880px] font-display text-[26px] leading-tight text-slate-50">{p.title}</h1>
                {p.authors.length > 0 && (
                  <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-slate-300">
                    <Users size={13} aria-hidden className="text-slate-500" />
                    {allAuthors ? p.authors.join(", ") : formatAuthors(p.authors, p.authorsTotal)}
                    {p.authors.length > 3 && (
                      <button type="button" onClick={() => setAllAuthors(!allAuthors)} className="text-[12px] text-cyan-200/80 hover:text-cyan-100">
                        {allAuthors ? "Fewer" : "All authors"}
                      </button>
                    )}
                  </p>
                )}
                <p className="text-[13px] italic text-slate-400">{[p.journal ?? p.book, formatDate(p.date)].filter(Boolean).join(" · ")}</p>
                <Identifiers paper={p} />
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Button size="sm" icon={saved ? Check : BookMarked} variant={saved ? "primary" : "secondary"} onClick={() => (saved ? unsave(id) : save(p, topics[0]?.topic.id ?? null, topics[0]?.topic.system ?? null))}>
                    {saved ? "Saved" : "Save to library"}
                  </Button>
                  {p.kind !== "book" && (
                    <Button size="sm" icon={Columns3} onClick={() => toggleCompare(id)}>
                      {comparing ? "In comparison" : "Add to comparison"}
                    </Button>
                  )}
                  <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line px-2.5 text-[12px] text-slate-200 hover:border-accent/40">
                    <ExternalLink size={13} aria-hidden /> Read at {p.sourceUrl.includes("pubmed") ? "PubMed" : p.sourceUrl.includes("ncbi.nlm.nih.gov/books") ? "NCBI Bookshelf" : "Europe PMC"}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-600">Record from {p.providers.map((x) => PROVIDERS[x].attribution).join(" and ")}</p>
              </header>

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
                <div ref={reading} className="flex min-w-0 flex-col gap-6">
                  {sel && (
                    <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 self-start rounded-control border border-accent/40 bg-ink-900/95 px-3 py-2 shadow-lg backdrop-blur">
                      <span className="text-[12px] text-slate-300">{sel.text.length} characters selected</span>
                      <Button
                        size="sm"
                        variant="primary"
                        icon={Highlighter}
                        onClick={() => {
                          addPassage({ paperId: id, paperTitle: p.title, section: sel.section, text: sel.text, note: "" });
                          window.getSelection()?.removeAllRanges();
                          clearSel();
                          toast("Passage bookmarked in your library.");
                        }}
                      >
                        Bookmark passage
                      </Button>
                    </div>
                  )}
                  <section aria-labelledby="abs-h" data-section="Abstract" className="measure">
                    <h2 id="abs-h" className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-200/60">
                      Abstract
                    </h2>
                    {p.abstract ? (
                      <div className="flex flex-col gap-3">
                        {p.abstract.map((a, i) => (
                          <p key={i} className="text-[15px] leading-[1.75] text-slate-200">
                            {a.label && <span className="mr-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">{a.label}</span>}
                            {a.text}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[13.5px] text-slate-400">{p.kind === "book" ? "NCBI Bookshelf gives no summary through its API. Read the chapter on Bookshelf." : "The sources have no abstract for this record."}</p>
                    )}
                  </section>

                  <section aria-labelledby="ft-h">
                    <h2 id="ft-h" className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-200/60">
                      Full text
                    </h2>
                    {data.fullText ? (
                      <>
                        <nav aria-label="Sections" className="mb-4 flex flex-wrap gap-1.5">
                          {data.fullText.sections.map((s, i) => (
                            <a key={i} href={`#sec-${i}`} className="rounded-xs border border-line px-2 py-0.5 text-[12px] text-slate-300 hover:border-accent/40 hover:text-cyan-50">
                              {s.title}
                            </a>
                          ))}
                        </nav>
                        <div className="flex flex-col gap-7">
                          {data.fullText.sections.map((s, i) => (
                            <section key={i} id={`sec-${i}`} data-section={s.title} className="measure scroll-mt-4">
                              <h3 className="mb-2 text-[17px] font-medium text-slate-50">{s.title}</h3>
                              {s.paragraphs.map((para, j) => (
                                <div key={j}>
                                  {para.heading && <h4 className="mb-1 mt-3 text-[14px] text-slate-200">{para.heading}</h4>}
                                  <p className="mb-3 text-[14.5px] leading-[1.75] text-slate-300">{para.text}</p>
                                </div>
                              ))}
                            </section>
                          ))}
                        </div>
                        <p className="mt-4 rounded-control border border-line p-3 text-[11.5px] leading-relaxed text-slate-500">
                          Text from {data.fullText.source}, shown under its licence{p.license ? ` (${p.license.toUpperCase()})` : ""}. Figures and tables are left out; see the original.
                          {data.fullText.licenseText ? ` Licence statement: ${data.fullText.licenseText}` : ""}
                        </p>
                      </>
                    ) : (
                      <p className="rounded-control border border-line p-3 text-[13px] text-slate-400">{data.fullTextNote}</p>
                    )}
                  </section>

                  {p.kind !== "book" && (
                    <section aria-labelledby="ref-h">
                      <h2 id="ref-h" className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-200/60">
                        References
                      </h2>
                      {p.hasReferences ? <References id={id} /> : <p className="text-[12.5px] text-slate-500">No reference list is indexed for this paper.</p>}
                    </section>
                  )}
                </div>

                <aside className="flex flex-col gap-4" aria-label="Working with this paper">
                  <Evidence data={data} />
                  <Panel title="In the HUMANX body">
                    {topics.length ? (
                      <div className="flex flex-col gap-2">
                        {topics.slice(0, 3).map(({ topic, major }) => (
                          <TopicLinks key={topic.id} topic={topic} why={`Indexed under MeSH “${topic.mesh}”${major ? " (a main topic)" : ""}:`} />
                        ))}
                        {topics.every(({ topic }) => !topic.organ && !topic.disease) && (
                          <p className="text-[12.5px] text-slate-400">Indexed under {topics.map((t) => t.topic.label).join(", ")}, which HUMANX does not model as one structure.</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-slate-400">This record is not indexed under a heading HUMANX maps to a structure, so no 3D link is offered.</p>
                    )}
                  </Panel>
                  <Panel title="Your notes">
                    {saved ? (
                      <textarea
                        value={note}
                        maxLength={LIMIT.note}
                        onChange={(e) => setNote(e.target.value)}
                        onBlur={() => {
                          if (note === saved.note) return;
                          // The first note on a paper is recorded as activity; its text never leaves the library.
                          if (!saved.note.trim() && note.trim() && p) recordResearch("research_notes_created", p.id, topic);
                          edit(id, { note });
                        }}
                        rows={4}
                        aria-label="Private note on this paper"
                        placeholder="Only you can see this."
                        className="w-full resize-y rounded-control border border-line bg-ink-950 p-2 text-[13px] text-slate-100 placeholder:text-slate-600 focus:border-accent/50 focus:outline-none"
                      />
                    ) : (
                      <p className="text-[12.5px] text-slate-400">Save this paper to add private notes.</p>
                    )}
                    <p className="mt-3 text-[11.5px] text-slate-500">Select text in the abstract or full text to bookmark a passage.</p>
                    {passages.length > 0 && (
                      <ul className="mt-2 flex flex-col gap-2">
                        {passages.map((ps) => (
                          <li key={ps.id} className="text-[12px]">
                            <blockquote className="border-l-2 border-accent/40 pl-2 text-slate-300">{ps.text}</blockquote>
                            <button type="button" onClick={() => removePassage(ps.id)} className="mt-0.5 text-[11px] text-slate-500 hover:text-red-200">
                              Remove{ps.section ? ` · from ${ps.section}` : ""}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                  {p.kind !== "book" && <Assistant paperIds={[id]} mode="paper" />}
                  {p.kind !== "book" && <Exercises paper={p} topic={topic} />}
                </aside>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
