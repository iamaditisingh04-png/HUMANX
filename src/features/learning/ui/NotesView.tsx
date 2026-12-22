"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Copy, NotebookPen, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import type { SystemId } from "@/types/anatomy";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { EmptyState, SkeletonText } from "@/components/ui/feedback";
import { SearchField } from "@/components/ui/SearchField";
import { toast } from "@/components/ui/toast";
import { SYSTEM_BY_ID, SYSTEMS } from "@/data/systems";
import { useBackend } from "@/features/ai-tutor/ask";
import { Sources } from "@/features/ai-tutor/ui/Answer";
import { ease, spring } from "@/lib/motion";
import { LIMITS, useLearningStore, type Note, type NoteOrigin } from "../learningStore";
import { extract } from "../progress";

const ORIGIN: Record<NoteOrigin, string> = { mine: "Your note", ai: "Written by AI", demo: "From HUMANX content", summary: "Summary of your notes" };
const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const input = "w-full rounded-control border border-line-strong bg-ink-950 px-3 text-[13.5px] text-slate-100 focus:border-accent/60 focus:outline-none";

function Editor({ note, onDone }: { note: Note | null; onDone: () => void }) {
  const id = useId();
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [system, setSystem] = useState<SystemId | "">(note?.system ?? "");
  const save = () => {
    const store = useLearningStore.getState();
    const values = { title: title.trim() || "Untitled note", body: body.trim(), system: system || null };
    if (note) store.updateNote(note.id, values);
    else if (!store.addNote({ ...values, topic: null, origin: "mine" })) return toast(`Your notebook is full (${LIMITS.notes} notes). Delete some to add more.`, { tone: "error" });
    toast(note ? "Note updated" : "Note saved");
    onDone();
  };
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim() || title.trim()) save();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          <label htmlFor={`${id}-t`} className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
            Title
          </label>
          <input id={`${id}-t`} autoFocus value={title} maxLength={LIMITS.noteTitle} onChange={(e) => setTitle(e.target.value)} className={`h-10 ${input}`} />
        </div>
        <div>
          <label htmlFor={`${id}-s`} className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
            Body system
          </label>
          <select id={`${id}-s`} value={system} onChange={(e) => setSystem(e.target.value as SystemId | "")} className={`h-10 ${input}`}>
            <option value="">General</option>
            {SYSTEMS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-b`} className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
          Note
        </label>
        <textarea id={`${id}-b`} value={body} maxLength={LIMITS.noteBody} rows={8} onChange={(e) => setBody(e.target.value)} className={`thin-scroll py-2.5 leading-relaxed ${input}`} />
        <p className="mt-1 text-[12px] text-slate-500">Keep personal health details out of your notes. They are for study only.</p>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={!body.trim() && !title.trim()}>
          Save note
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function NoteItem({ note }: { note: Note }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const { deleteNote, restoreNote } = useLearningStore.getState();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([note.title, note.body, ...note.sources.map((s) => `${s.label}: ${s.url}`)].join("\n\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("The browser blocked copying. Select the text and copy it instead.", { tone: "error" });
    }
  };
  return (
    <motion.li layout="position" exit={{ opacity: 0, height: 0 }} transition={spring.soft} className="overflow-hidden border-t border-line">
      <h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center justify-between gap-4 py-2.5 text-left">
          <span className="min-w-0">
            <span className="block truncate text-[14px] text-slate-100">{note.title}</span>
            <span className="text-[12.5px] text-slate-500">
              {ORIGIN[note.origin]} · {note.system ? SYSTEM_BY_ID[note.system].name : "General"} · {day.format(note.updatedAt)}
            </span>
          </span>
          <motion.span initial={false} animate={{ rotate: open ? 180 : 0 }} transition={spring.snap} className="shrink-0 text-slate-500">
            <ChevronDown size={15} aria-hidden />
          </motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: ease.out }} className="overflow-hidden">
            <div className="flex flex-col gap-4 pb-5">
              {editing ? (
                <Editor note={note} onDone={() => setEditing(false)} />
              ) : (
                <>
                  <p className="measure whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-300 [overflow-wrap:anywhere]">{note.body || "This note has no text yet."}</p>
                  {note.sources.length > 0 && <Sources sources={note.sources} />}
                  <div className="-ml-2.5 flex flex-wrap">
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" icon={copied ? Check : Copy} onClick={() => void copy()}>
                      {copied ? "Copied" : "Copy"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Trash2}
                      onClick={() => {
                        deleteNote(note.id);
                        toast("Note deleted", { action: { label: "Undo", run: () => restoreNote(note) } });
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

export function NotesView() {
  const notes = useLearningStore((s) => s.notes);
  const ready = useLearningStore((s) => s.ready);
  const live = useBackend((s) => s.backend.status === "live");
  const [query, setQuery] = useState("");
  const [system, setSystem] = useState<SystemId | "all" | "general">("all");
  const [adding, setAdding] = useState(false);
  const [writing, setWriting] = useState(false);
  const filterId = useId();
  if (!ready) return <SkeletonText rows={4} />;

  const q = query.trim().toLowerCase();
  const shown = notes.filter((n) => (system === "all" || (n.system ?? "general") === system) && (!q || `${n.title} ${n.body}`.toLowerCase().includes(q))).sort((a, b) => b.updatedAt - a.updatedAt);
  const toSum = shown.filter((n) => n.body && n.origin !== "summary");
  const used = [...new Set(notes.map((n) => n.system ?? "general"))];
  const where = system === "all" ? (q ? `“${query.trim()}”` : "all notes") : system === "general" ? "general notes" : SYSTEM_BY_ID[system].name.toLowerCase();

  const keep = (body: string, origin: NoteOrigin) => {
    const sources = toSum.flatMap((n) => n.sources).filter((s, i, all) => all.findIndex((x) => x.url === s.url) === i);
    const note = useLearningStore.getState().addNote({ title: `Revision summary: ${where}`, body, system: system === "all" || system === "general" ? null : system, topic: null, origin, sources: origin === "ai" ? [] : sources });
    if (note) toast("Summary saved as a note", { action: { label: "Undo", run: () => useLearningStore.getState().deleteNote(note.id) } });
    else toast(`Your notebook is full (${LIMITS.notes} notes).`, { tone: "error" });
  };
  const askAi = async () => {
    const text = toSum.map((n) => `${n.title}\n${n.body}`).join("\n\n");
    if (text.length > 16000) return toast("These notes are too long to summarise at once. Filter by system or search first.", { tone: "error" });
    const ok = await confirmAction({
      title: "Send these notes to the AI?",
      body: `The text of ${toSum.length === 1 ? "1 note" : `${toSum.length} notes`} goes to the AI provider (Anthropic) to write the summary. HUMANX does not store it on its server. Check that the notes contain nothing personal.`,
      confirm: "Send and summarise",
      cancel: "Keep them private",
      tone: "go",
    });
    if (!ok) return;
    setWriting(true);
    try {
      const res = await fetch("/api/tutor/summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const out = (await res.json().catch(() => null)) as { points?: string[]; check?: string[]; error?: string } | null;
      if (!res.ok || !out?.points) throw new Error(out?.error ?? "The AI could not write a summary.");
      keep([...out.points.map((p) => `- ${p}`), ...(out.check?.length ? ["", "Check these in your notes:", ...out.check.map((c) => `- ${c}`)] : [])].join("\n"), "ai");
    } catch (err) {
      toast(err instanceof TypeError ? "The AI service could not be reached. Your notes are unchanged." : (err as Error).message, { tone: "error" });
    } finally {
      setWriting(false);
    }
  };

  return (
    <div className="max-w-[820px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-[26px] leading-tight text-medical">Your notes</h2>
        <Button variant="primary" icon={Plus} onClick={() => setAdding(true)} disabled={adding}>
          New note
        </Button>
      </div>
      {adding && (
        <div className="mt-5 rounded-card border border-line-strong bg-ink-900 p-4">
          <Editor note={null} onDone={() => setAdding(false)} />
        </div>
      )}
      {notes.length === 0 ? (
        !adding && (
          <EmptyState icon={NotebookPen} title="No notes yet">
            Write your own, or choose “Save to notes” under any answer. Notes stay in this browser.
          </EmptyState>
        )
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <SearchField label="Search notes" value={query} onChange={setQuery} example="filtration" />
            <div>
              <label htmlFor={filterId} className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
                Body system
              </label>
              <select id={filterId} value={system} onChange={(e) => setSystem(e.target.value as typeof system)} className={`h-10 ${input}`}>
                <option value="all">All ({notes.length})</option>
                {used.map((u) => (
                  <option key={u} value={u}>
                    {u === "general" ? "General" : SYSTEM_BY_ID[u].name} ({notes.filter((n) => (n.system ?? "general") === u).length})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mb-2 mt-4 flex flex-wrap items-center gap-2">
            <p role="status" className="flex-1 text-[13px] text-slate-400">
              {shown.length === 1 ? "1 note" : `${shown.length} notes`}
            </p>
            <Button size="sm" onClick={() => keep(extract(toSum), "summary")} disabled={!toSum.length}>
              Summarise key points
            </Button>
            {live && (
              <Button size="sm" variant="ai" icon={Sparkles} busy={writing} onClick={() => void askAi()} disabled={!toSum.length}>
                {writing ? "Summarising…" : "Summarise with AI"}
              </Button>
            )}
          </div>
          {shown.length ? (
            <ul>
              <AnimatePresence initial={false}>
                {shown.map((n) => (
                  <NoteItem key={n.id} note={n} />
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="border-t border-line py-5 text-[13.5px] text-slate-400">No note matches. Clear the search or choose another system.</p>
          )}
        </>
      )}
    </div>
  );
}
