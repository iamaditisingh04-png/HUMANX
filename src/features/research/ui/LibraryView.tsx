"use client";

import { useState } from "react";
import Link from "next/link";
import { BookMarked, FolderPlus, Highlighter, History, Route, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/feedback";
import { confirmAction } from "@/components/ui/confirm";
import { SYSTEMS } from "@/data/systems";
import { PATHS } from "@/features/progress/paths";
import { useAccount } from "@/features/progress/account";
import { TOPIC_BY_ID } from "@/lib/research/anatomy";
import type { SystemId } from "@/types/anatomy";
import { bySystem, LIMIT, type SavedPaper } from "../library";
import { useResearch } from "../store";
import { formatAuthors, formatDate } from "./PaperCard";

const systemName = (s: SystemId | null) => (s ? (SYSTEMS.find((x) => x.id === s)?.name ?? s) : "Not organised yet");

/** Learning paths that check this body system. */
const pathsFor = (s: SystemId) => PATHS.filter((p) => p.stages.some((st) => st.activities.some((a) => a.type === "check" && a.systems?.includes(s))));

function SystemSelect({ value, onChange, label }: { value: SystemId | null; onChange: (s: SystemId | null) => void; label: string }) {
  return (
    <select aria-label={label} value={value ?? ""} onChange={(e) => onChange((e.target.value || null) as SystemId | null)} className="h-8 rounded-control border border-line bg-ink-950 px-2 text-[12px] text-slate-200">
      <option value="">No body system</option>
      {SYSTEMS.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}

function SavedItem({ p }: { p: SavedPaper }) {
  const edit = useResearch((s) => s.edit);
  const unsave = useResearch((s) => s.unsave);
  const collections = useResearch((s) => s.collections);
  const toggle = useResearch((s) => s.toggleInCollection);
  const [note, setNote] = useState(p.note);
  const topic = p.topic ? TOPIC_BY_ID.get(p.topic) : null;
  return (
    <li className="rounded-card border border-line bg-ink-900/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={p.kind === "book" ? p.sourceUrl : `/research/paper/${p.id}`} className="text-[14px] font-medium leading-snug text-slate-50 hover:text-cyan-100">
            {p.title}
          </Link>
          <p className="mt-0.5 text-[12px] text-slate-400">{[formatAuthors(p.authors), p.journal, formatDate(p.date)].filter(Boolean).join(" · ")}</p>
          {topic && <p className="mt-0.5 text-[11.5px] text-slate-500">Saved from the topic {topic.label}</p>}
        </div>
        <button type="button" onClick={() => unsave(p.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-control text-slate-500 hover:bg-white/[0.05] hover:text-red-200" aria-label={`Remove “${p.title}” from your library`}>
          <Trash2 size={14} />
        </button>
      </div>
      <label className="mt-3 block">
        <span className="text-[11.5px] text-slate-500">Private note (only you can see it)</span>
        <textarea
          value={note}
          maxLength={LIMIT.note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== p.note && edit(p.id, { note })}
          rows={2}
          placeholder="What this paper shows, how you'll use it…"
          className="mt-1 w-full resize-y rounded-control border border-line bg-ink-950 p-2 text-[13px] text-slate-100 placeholder:text-slate-600 focus:border-accent/50 focus:outline-none"
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <SystemSelect label="Body system for this paper" value={p.system} onChange={(system) => edit(p.id, { system })} />
        {collections.map((c) => (
          <label key={c.id} className="flex items-center gap-1 text-[12px] text-slate-300">
            <input type="checkbox" checked={c.paperIds.includes(p.id)} onChange={() => toggle(c.id, p.id)} className="accent-[var(--color-accent)]" /> {c.name}
          </label>
        ))}
      </div>
    </li>
  );
}

function Collections() {
  const collections = useResearch((s) => s.collections);
  const papers = useResearch((s) => s.papers);
  const create = useResearch((s) => s.createCollection);
  const remove = useResearch((s) => s.deleteCollection);
  const [name, setName] = useState("");
  const [system, setSystem] = useState<SystemId | null>(null);
  return (
    <section aria-labelledby="coll-h" className="flex flex-col gap-3">
      <h3 id="coll-h" className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500">
        Collections
      </h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            create(name, system);
            setName("");
          }
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMIT.name} placeholder="New collection, e.g. Heart failure reading" aria-label="Collection name" className="h-8 min-w-[200px] flex-1 rounded-control border border-line bg-ink-950 px-2.5 text-[12.5px] text-slate-100 placeholder:text-slate-600" />
        <SystemSelect label="Body system for the new collection" value={system} onChange={setSystem} />
        <Button size="sm" type="submit" icon={FolderPlus} disabled={!name.trim()}>
          Create
        </Button>
      </form>
      {collections.length === 0 ? (
        <p className="text-[12px] text-slate-600">Group saved papers by topic or body system. Add papers to a collection from the list below.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {collections.map((c) => (
            <li key={c.id} className="rounded-control border border-line p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-medium text-slate-100">{c.name}</p>
                  <p className="text-[11.5px] text-slate-500">
                    {c.system ? `${systemName(c.system)} · ` : ""}
                    {c.paperIds.length} {c.paperIds.length === 1 ? "paper" : "papers"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete the collection ${c.name}`}
                  onClick={async () => {
                    if (await confirmAction({ title: `Delete “${c.name}”?`, body: "The papers stay in your library.", confirm: "Delete collection", tone: "danger" })) remove(c.id);
                  }}
                  className="grid h-7 w-7 place-items-center rounded-xs text-slate-500 hover:text-red-200"
                >
                  <X size={13} />
                </button>
              </div>
              <ul className="mt-2 flex flex-col gap-1">
                {c.paperIds.slice(0, 6).map((id) => (
                  <li key={id} className="line-clamp-1 text-[12px] text-slate-300">
                    <Link href={`/research/paper/${id}`} className="hover:text-cyan-100">
                      {papers[id]?.title ?? id}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function LibraryView() {
  const lib = useResearch();
  const signedIn = useAccount((s) => s.status === "signed-in");
  const groups = bySystem(lib);
  const count = Object.keys(lib.papers).length;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-8">
        <p className="text-[12px] text-slate-500">
          {signedIn
            ? lib.sync === "failed"
              ? "Saved in this browser. Your account copy could not be updated; it will try again after your next change."
              : "Saved in this browser and in your account, visible only to you."
            : "Saved in this browser only. Sign in to keep your library on every device."}
        </p>
        <Collections />
        <section aria-labelledby="saved-h" className="flex flex-col gap-4">
          <h3 id="saved-h" className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500">
            Saved papers ({count})
          </h3>
          {count === 0 ? (
            <EmptyState icon={BookMarked} title="No saved papers yet">
              Save papers from search results or while reading. You can add private notes and organise them by body system.
            </EmptyState>
          ) : (
            groups.map((g) => (
              <div key={g.system ?? "none"} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-[13.5px] text-slate-200">{systemName(g.system)}</h4>
                  {g.system &&
                    pathsFor(g.system).map((path) => (
                      <Link key={path.id} href={`/learning?path=${path.id}`} className="inline-flex items-center gap-1 text-[12px] text-cyan-200/80 hover:text-cyan-100">
                        <Route size={12} aria-hidden /> Learning path: {path.title}
                      </Link>
                    ))}
                </div>
                <ul className="flex flex-col gap-2">
                  {g.papers.map((p) => (
                    <SavedItem key={p.id} p={p} />
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      </div>
      <aside className="flex flex-col gap-6">
        <section aria-labelledby="pass-h">
          <h3 id="pass-h" className="mb-2 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500">
            <Highlighter size={12} aria-hidden /> Bookmarked passages
          </h3>
          {lib.passages.length === 0 ? (
            <p className="text-[12px] text-slate-600">Select text while reading a paper to bookmark it.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {lib.passages.slice(0, 30).map((p) => (
                <li key={p.id} className="rounded-control border border-line p-2.5">
                  <blockquote className="border-l-2 border-accent/40 pl-2 text-[12.5px] leading-relaxed text-slate-200">{p.text}</blockquote>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    <Link href={`/research/paper/${p.paperId}`} className="hover:text-cyan-100">
                      {p.paperTitle}
                    </Link>
                    {p.section ? ` · ${p.section}` : ""}
                  </p>
                  <button type="button" onClick={() => lib.removePassage(p.id)} className="mt-1 text-[11px] text-slate-500 hover:text-red-200">
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="hist-h">
          <h3 id="hist-h" className="mb-2 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500">
            <History size={12} aria-hidden /> Reading history
          </h3>
          {lib.reading.length === 0 ? (
            <p className="text-[12px] text-slate-600">Papers you open appear here.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {lib.reading.slice(0, 15).map((r) => (
                <li key={r.paperId} className="text-[12px] leading-snug">
                  <Link href={`/research/paper/${r.paperId}`} className="line-clamp-2 text-slate-300 hover:text-cyan-100">
                    {r.title}
                  </Link>
                  <span className="text-[11px] text-slate-600">{new Date(r.at).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
          {(lib.reading.length > 0 || lib.searches.length > 0) && (
            <button
              type="button"
              onClick={async () => {
                if (await confirmAction({ title: "Clear your research history?", body: "Reading history, past searches and recent topics are removed. Saved papers, notes and collections stay.", confirm: "Clear history", tone: "danger" })) lib.clearHistory();
              }}
              className="mt-3 text-[11.5px] text-slate-500 hover:text-red-200"
            >
              Clear history
            </button>
          )}
        </section>
      </aside>
    </div>
  );
}
