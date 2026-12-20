"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowUp, CheckCircle2, CircleHelp, FlaskConical, GraduationCap, HeartPulse, Shapes, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { useAnatomyStore } from "@/lib/store";
import { getOrgan } from "@/data/organs";
import { getProfile } from "@/data/diseaseProfiles";
import { useTutorStore, type TutorAnswer, type TutorMessage } from "./tutorStore";
import { demoAnswer, suggestions } from "./demoTutor";

type Backend = { status: "checking" } | { status: "live" } | { status: "demo"; reason: string };

function useBackend(open: boolean): Backend {
  const [backend, setBackend] = useState<Backend>({ status: "checking" });
  useEffect(() => {
    if (!open || backend.status !== "checking") return;
    fetch("/api/tutor")
      .then((r) => r.json() as Promise<{ live: boolean; reason?: string }>)
      .then((b) => setBackend(b.live ? { status: "live" } : { status: "demo", reason: b.reason ?? "No AI backend is configured." }))
      .catch(() => setBackend({ status: "demo", reason: "The tutor service could not be reached." }));
  }, [open, backend.status]);
  return backend;
}

function Answer({ answer }: { answer: TutorAnswer }) {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="font-display text-[14px] font-medium leading-snug text-slate-50">{answer.title}</p>
      {answer.safetyNote && (
        <p className="flex items-start gap-2 rounded-control border border-amber-300/25 bg-warning-surface/80 px-2.5 py-2 text-[12px] leading-snug text-amber-100/90">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          {answer.safetyNote}
        </p>
      )}
      {answer.sections.map((s) => (
        <div key={s.heading}>
          <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400">{s.heading}</p>
          <ul className="flex flex-col gap-1">
            {s.points.map((p) => (
              <li key={p} className="flex gap-2 text-[12.5px] leading-relaxed text-slate-200">
                <span className="mt-[9px] h-px w-2 shrink-0 bg-accent" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {answer.established.length > 0 && (
        <div className="rounded-control border border-emerald-400/20 bg-emerald-400/[0.04] px-2.5 py-2">
          <p className="mb-1 flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-emerald-200/80">
            <CheckCircle2 size={11} /> Established
          </p>
          {answer.established.map((e) => (
            <p key={e} className="text-[11.5px] leading-snug text-slate-300">
              {e}
            </p>
          ))}
        </div>
      )}
      {answer.uncertain.length > 0 && (
        <div className="rounded-control border border-amber-300/20 bg-amber-300/[0.03] px-2.5 py-2">
          <p className="mb-1 flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-amber-200/80">
            <CircleHelp size={11} /> Uncertain or limited
          </p>
          <ul className="flex flex-col gap-1">
            {answer.uncertain.map((u) => (
              <li key={u} className="text-[11.5px] leading-snug text-slate-400">
                {u}
              </li>
            ))}
          </ul>
        </div>
      )}
      {answer.sources.length > 0 && (
        <p className="text-[11px] leading-relaxed text-slate-500">
          Sources:{" "}
          {answer.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && " · "}
              <a href={s.url} target="_blank" rel="noreferrer" className="text-slate-300 underline decoration-slate-600 underline-offset-2 hover:text-accent">
                {s.label}
              </a>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function Message({ m }: { m: TutorMessage }) {
  if (m.role === "user") {
    return <p className="ml-8 self-end rounded-control bg-violet-soft px-3 py-2 text-[12.5px] leading-snug text-slate-100">{m.text}</p>;
  }
  return (
    <div className="rounded-control border border-line bg-ink-900/70 px-3 py-2.5">
      <p
        className={`mb-2 inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${
          m.mode === "live" ? "bg-violet-soft text-violet-bright" : "bg-amber-300/10 text-amber-200/90"
        }`}
      >
        {m.mode === "live" ? (
          <>
            <Sparkles size={10} /> AI-generated
          </>
        ) : (
          <>
            <FlaskConical size={10} /> Demo · not AI
          </>
        )}
      </p>
      {m.pending && <p className="animate-pulse text-[12px] text-slate-500">Thinking…</p>}
      {m.error && <p className="text-[12px] text-amber-200/90">{m.error}</p>}
      {m.answer && <Answer answer={m.answer} />}
    </div>
  );
}

/** Slide-over tutor available on every page. Context = selected structure + current disease. */
export function TutorPanel() {
  const open = useTutorStore((s) => s.open);
  const level = useTutorStore((s) => s.level);
  const diseaseId = useTutorStore((s) => s.diseaseId);
  const messages = useTutorStore((s) => s.messages);
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const { setOpen, setLevel, push, update, clear } = useTutorStore.getState();
  const backend = useBackend(open);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const organ = getOrgan(selectedId);
  const disease = getProfile(diseaseId);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const ask = async (question: string) => {
    const q = question.trim().slice(0, 500);
    if (!q) return;
    setInput("");
    push({ role: "user", text: q });
    const ctx = { organId: selectedId, diseaseId, level };
    if (backend.status !== "live") {
      push({ role: "tutor", mode: "demo", answer: demoAnswer(q, ctx) });
      return;
    }
    const id = push({ role: "tutor", mode: "live", pending: true });
    try {
      const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, ...ctx }) });
      const body = (await res.json().catch(() => null)) as { answer?: TutorAnswer; error?: string } | null;
      if (!res.ok || !body?.answer) throw new Error(body?.error ?? `Request failed (${res.status})`);
      update(id, { pending: false, answer: body.answer });
    } catch (err) {
      // Never present a local answer as AI output: label the fallback as demo.
      update(id, { pending: false, mode: "demo", error: `AI tutor unavailable (${(err as Error).message}). Showing the local demo answer instead.`, answer: demoAnswer(q, ctx) });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 40, opacity: 0, clipPath: "inset(0 0 0 100%)" }}
          animate={{ x: 0, opacity: 1, clipPath: "inset(0 0 0 0%)" }}
          exit={{ x: 24, opacity: 0, clipPath: "inset(0 0 0 100%)" }}
          transition={{ type: "spring", stiffness: 260, damping: 32, mass: 0.9 }}
          aria-label="Anatomy tutor"
          role="dialog"
          className="fixed bottom-0 right-0 top-11 z-40 flex w-full flex-col border-l border-line-strong bg-ink-900/[0.97] shadow-[-16px_0_40px_rgba(0,0,0,0.45)] backdrop-blur sm:w-[400px]"
        >
          <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <div className="flex items-center gap-2">
              <GraduationCap size={15} className="text-violet-bright" />
              <h2 className="font-display text-[14px] font-medium text-slate-100">Anatomy Tutor</h2>
              {backend.status === "live" ? (
                <span className="rounded-xs bg-violet-soft px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-violet-bright">Live AI</span>
              ) : backend.status === "demo" ? (
                <span className="rounded-xs bg-amber-300/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-amber-200/90">Demo mode</span>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button type="button" onClick={() => {
                  clear();
                  toast("Conversation cleared", { tone: "info", action: { label: "Undo", run: () => useTutorStore.setState({ messages }) } });
                }} aria-label="Clear conversation" className="p-1 text-slate-500 hover:text-slate-200">
                  <Trash2 size={13} />
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close tutor" className="p-1 text-slate-500 hover:text-slate-200">
                <X size={15} />
              </button>
            </div>
          </header>

          {backend.status === "demo" && (
            <p className="border-b border-line bg-amber-300/[0.04] px-4 py-2 text-[11px] leading-snug text-amber-100/80">
              <b className="font-semibold">Local demonstration — not AI.</b> {backend.reason} Answers are assembled from HUMANX&apos;s built-in reference data.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2 text-[11px]">
            <span className="text-slate-500">Context:</span>
            <span className={`flex items-center gap-1 rounded-xs border px-1.5 py-0.5 ${organ ? "border-accent/40 text-slate-200" : "border-line text-slate-600"}`}>
              <Shapes size={10} /> {organ ? organ.name : "No structure selected"}
            </span>
            {disease && (
              <span className="flex items-center gap-1 rounded-xs border border-red-400/30 px-1.5 py-0.5 text-slate-200">
                <HeartPulse size={10} /> {disease.name}
              </span>
            )}
            <div role="group" aria-label="Explanation level" className="ml-auto flex rounded-control border border-line p-0.5">
              {(["beginner", "advanced"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={level === l}
                  onClick={() => setLevel(l)}
                  className={`rounded-xs px-2 py-0.5 capitalize ${level === l ? "bg-violet-soft text-slate-50" : "text-slate-500 hover:text-slate-200"}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div ref={listRef} className="thin-scroll flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3" aria-live="polite">
            {messages.length === 0 && (
              <div className="text-[12.5px] leading-relaxed text-slate-400">
                <p>Ask about any structure or condition. The tutor uses what you have selected as context.</p>
                <p className="mt-2 text-[11.5px] text-slate-500">It explains anatomy for learning. It won&apos;t diagnose anyone or recommend personal treatment.</p>
              </div>
            )}
            {messages.map((m) => (
              <Message key={m.id} m={m} />
            ))}
          </div>

          <div className="border-t border-line px-4 pb-3 pt-2.5">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {suggestions(selectedId, diseaseId).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void ask(s)}
                  className="rounded-xs border border-line px-2 py-1 text-left text-[11px] text-slate-400 hover:border-violet/60 hover:text-slate-100"
                >
                  {s}
                </button>
              ))}
            </div>
            <label htmlFor="hx-tutor-q" className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
              Your question
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask(input);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void ask(input);
                  }
                }}
                rows={2}
                maxLength={500}
                id="hx-tutor-q"
                placeholder="e.g. How do the lungs pass oxygen to the blood?"
                className="thin-scroll min-h-[40px] flex-1 resize-none rounded-control border border-line bg-ink-950 px-2.5 py-2 text-[12.5px] text-slate-100 placeholder:text-slate-600 focus:border-accent/50 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Ask"
                className="grid h-10 w-10 place-items-center rounded-control border border-violet/50 bg-violet-soft text-slate-50 hover:border-violet disabled:opacity-40"
              >
                <ArrowUp size={15} />
              </button>
            </form>
            <p className="mt-2 text-[10.5px] leading-snug text-slate-600">Educational use only — not medical advice or diagnosis.</p>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
