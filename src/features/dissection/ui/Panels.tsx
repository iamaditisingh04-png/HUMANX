"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, ExternalLink, GraduationCap, MousePointerClick, Pause, Play, X } from "lucide-react";
import Link from "next/link";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { ease, spring } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { key, makeQuestion, TOPIC_LABEL, type Question, type Topic } from "../content/questions";
import { SEQUENCES, SEQUENCE_BY_ID } from "../content/sequences";
import { notesFor, type Source } from "../content/structures";
import { useLabStore, type Level, type Panel } from "../labStore";

const h = "mb-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-500";
const TABS: { id: Panel; label: string }[] = [
  { id: "inspect", label: "Inspect" },
  { id: "guide", label: "Guided" },
  { id: "check", label: "Quiz" },
];

/** Right-hand panel: structure inspector, guided dissections and knowledge checks. */
export function SidePanel() {
  const panel = useLabStore((s) => s.panel);
  const { set } = useLabStore.getState();
  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 flex border-b border-line bg-ink-950/95 px-3 backdrop-blur" role="tablist" aria-label="Learning panels">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`lab-tab-${t.id}`}
            aria-selected={panel === t.id}
            aria-controls="lab-panel"
            onClick={() => set({ panel: t.id })}
            className={`relative px-3 py-3 text-[12.5px] transition-colors ${panel === t.id ? "text-slate-50" : "text-slate-500 hover:text-slate-200"}`}
          >
            {t.label}
            {panel === t.id && <motion.span layoutId="hx-lab-tab" transition={spring.soft} className="absolute inset-x-2 bottom-0 h-px bg-accent" />}
          </button>
        ))}
      </div>
      <div id="lab-panel" role="tabpanel" aria-labelledby={`lab-tab-${panel}`} className="p-4 lg:p-5">
        {panel === "inspect" && <Inspector />}
        {panel === "guide" && <GuidePanel />}
        {panel === "check" && <CheckPanel />}
      </div>
    </div>
  );
}

function LevelSwitch() {
  const level = useLabStore((s) => s.level);
  const { set } = useLabStore.getState();
  return (
    <div className="flex w-fit rounded-[6px] border border-line p-0.5" role="radiogroup" aria-label="Explanation level">
      {(["beginner", "advanced"] as Level[]).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={level === l}
          onClick={() => set({ level: l })}
          className={`relative rounded-[4px] px-2.5 py-1 text-[11px] capitalize transition-colors ${level === l ? "text-slate-50" : "text-slate-500 hover:text-slate-300"}`}
        >
          {level === l && <motion.span layoutId="hx-lab-level" className="absolute inset-0 rounded-[4px] bg-white/[0.08]" />}
          <span className="relative">{l}</span>
        </button>
      ))}
    </div>
  );
}

function Sources({ items }: { items: Source[] }) {
  return (
    <section>
      <h3 className={h}>{items.length > 1 ? "Sources" : "Source"}</h3>
      <ul className="flex flex-col gap-1">
        {items.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 text-[11.5px] leading-snug text-slate-400 hover:text-slate-200">
              <ExternalLink size={11} className="mt-0.5 shrink-0" /> {s.title} (CC BY 4.0)
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Inspector() {
  const id = useAnatomyStore((s) => s.selectedId);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const level = useLabStore((s) => s.level);
  const organ = id ? ORGANS[id] : null;
  const notes = id ? notesFor(id) : null;
  if (!organ || !id) {
    return (
      <div className="flex flex-col items-start gap-3">
        <MousePointerClick size={16} className="text-slate-500" />
        <p className="text-[13px] text-slate-300">Select a structure to examine it</p>
        <p className="text-[12px] leading-relaxed text-slate-500">Click the model, or open a layer and choose a structure by name. Remove the skin first to reach what lies beneath it.</p>
      </div>
    );
  }
  const system = SYSTEM_BY_ID[organ.system];
  return (
    <motion.article key={id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: ease.out }} className="flex flex-col gap-5">
      <header>
        <p className="mb-1 flex items-center gap-1.5 text-[11.5px] text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: system.color }} />
          {system.name} system · {organ.kind}
        </p>
        <h2 className="font-display text-[25px] leading-tight text-medical">{organ.name}</h2>
      </header>
      {notes && (
        <section className="flex flex-col gap-3">
          <LevelSwitch />
          <p className="text-[13px] leading-relaxed text-slate-200">{notes[level]}</p>
        </section>
      )}
      <section>
        <h3 className={h}>Location</h3>
        <p className="text-[12.5px] leading-relaxed text-slate-300">{organ.location}</p>
      </section>
      {notes && (
        <section>
          <h3 className={h}>Neighbours</h3>
          <p className="text-[12.5px] leading-relaxed text-slate-300">{notes.relations}</p>
        </section>
      )}
      <section>
        <h3 className={h}>Function</h3>
        <ul className="flex flex-col gap-1">
          {organ.functions.map((f) => (
            <li key={f} className="flex gap-2.5 text-[12.5px] leading-snug text-slate-300">
              <span className="mt-[8px] h-px w-2 shrink-0 bg-accent" /> {f}
            </li>
          ))}
        </ul>
      </section>
      {notes && (
        <section>
          <h3 className={h}>Terminology</h3>
          <dl className="flex flex-col gap-1.5">
            {notes.terms.map((t) => (
              <div key={t.term} className="text-[12px] leading-snug">
                <dt className="inline text-slate-100">{t.term}: </dt>
                <dd className="inline text-slate-400">{t.def}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section>
        <h3 className={h}>Related structures</h3>
        {organ.related.some((r) => loadedIds.includes(r)) ? (
          <div className="flex flex-wrap gap-1.5">
            {organ.related
              .filter((r) => loadedIds.includes(r))
              .map((r) => (
                <button key={r} type="button" onClick={() => useAnatomyStore.getState().select(r)} className="rounded-[4px] border border-line px-2 py-1 text-[11.5px] text-slate-400 hover:border-accent/40 hover:text-slate-100">
                  {ORGANS[r].name}
                </button>
              ))}
          </div>
        ) : (
          <p className="text-[12px] text-slate-500">None listed.</p>
        )}
      </section>
      {notes?.modelNote && <p className="rounded-[6px] border border-amber-200/15 bg-amber-200/[0.03] p-3 text-[11.5px] leading-snug text-slate-400">In this model: {notes.modelNote}</p>}
      {notes && <Sources items={[notes.source]} />}
      <Link href={`/explorer?focus=${encodeURIComponent(id)}`} className="inline-flex items-center gap-1 text-[12px] text-cyan-200/80 hover:text-cyan-100">
        Clinical relevance in the Body Explorer <ArrowUpRight size={12} />
      </Link>
    </motion.article>
  );
}

/** One question. "Find" questions listen for the structure the student clicks on the model. */
function QuestionCard({ question, onNext }: { question: Question; onNext?: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [found, setFound] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const { recordAnswer } = useLabStore.getState();
  const done = question.kind === "choice" ? picked !== null : found;
  const right = question.kind === "choice" ? picked === question.answer : found;

  useEffect(() => {
    if (question.kind !== "find" || found) return;
    let first = true;
    useAnatomyStore.getState().select(null);
    return useAnatomyStore.subscribe((s, p) => {
      if (!s.selectedId || s.selectedId === p.selectedId) return;
      const ok = s.selectedId === question.target;
      // Only the first try counts towards the score; the student can keep looking.
      if (first) recordAnswer(ok);
      first = false;
      if (ok) setFound(true);
      else setWrong(s.selectedId);
    });
  }, [question, found, recordAnswer]);

  return (
    <div className="rounded-[8px] border border-line bg-ink-900/50 p-3.5">
      <p className="mb-2.5 text-[13px] leading-snug text-slate-100">{question.q}</p>
      {question.kind === "choice" ? (
        <div className="flex flex-col gap-1.5">
          {question.options.map((o, i) => {
            const state = !done ? "idle" : i === question.answer ? "correct" : i === picked ? "wrong" : "idle";
            return (
              <button
                key={o}
                type="button"
                disabled={done}
                onClick={() => {
                  setPicked(i);
                  recordAnswer(i === question.answer);
                }}
                className={`flex items-center gap-2 rounded-[5px] border px-2.5 py-2 text-left text-[12px] transition-colors ${
                  state === "correct"
                    ? "border-emerald-300/40 bg-emerald-300/10 text-emerald-100"
                    : state === "wrong"
                      ? "border-rose-300/40 bg-rose-300/10 text-rose-100"
                      : "border-line text-slate-300 enabled:hover:border-line-strong enabled:hover:text-slate-100"
                }`}
              >
                {state === "correct" ? <Check size={12} className="shrink-0" /> : state === "wrong" ? <X size={12} className="shrink-0" /> : <span className="h-3 w-3 shrink-0 rounded-full border border-slate-600" />}
                {o}
              </button>
            );
          })}
        </div>
      ) : (
        !done && (
          <p className="flex items-center gap-2 text-[12px] text-slate-400">
            <MousePointerClick size={13} /> Click it on the 3D model. Drag to rotate if it is hidden.
          </p>
        )
      )}
      <div role="status" className="text-[12px] leading-relaxed">
        {!done && wrong && <p className="mt-2 text-rose-200/90">That is the {ORGANS[wrong]?.name.toLowerCase() ?? "wrong structure"}. Try again.</p>}
        {done && (
          <p className="mt-2.5 text-slate-300">
            <span className={right ? "text-emerald-200" : "text-rose-200"}>{right ? "Correct. " : "Not quite. "}</span>
            {question.explain}
          </p>
        )}
      </div>
      {done && onNext && (
        <button type="button" onClick={onNext} className="mt-3 rounded-[6px] border border-accent/40 bg-accent-soft px-3 py-1.5 text-[12px] text-cyan-50 hover:border-accent/70">
          Next question
        </button>
      )}
    </div>
  );
}

function GuidePanel() {
  const guide = useLabStore((s) => s.guide);
  return guide ? <ActiveGuide key={guide.id} /> : <GuideList />;
}

function GuideList() {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const progress = useLabStore((s) => s.progress);
  const { startGuide } = useLabStore.getState();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12.5px] leading-relaxed text-slate-400">Each guide removes structures step by step and explains how they fit together. Your own dissection comes back when you exit.</p>
      <ul className="flex flex-col gap-2">
        {SEQUENCES.map((s) => {
          const ok = s.requires.every((id) => loadedIds.includes(id));
          const reached = Math.min(progress.guides[s.id] ?? 0, s.steps.length);
          const complete = progress.completed.includes(s.id);
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!ok}
                onClick={() => startGuide(s.id)}
                className="group w-full rounded-[8px] border border-line bg-ink-900/40 p-3.5 text-left transition-colors enabled:hover:border-accent/40 disabled:opacity-40"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-[13.5px] text-slate-100">{s.title}</span>
                  {complete && <Check size={14} aria-label="Completed" className="mt-0.5 shrink-0 text-emerald-200" />}
                </span>
                <span className="mt-1 block text-[12px] leading-snug text-slate-400">{s.objective}</span>
                <span className="mt-2 block text-[11px] text-slate-500">
                  {complete ? "Completed" : reached ? `Reached step ${reached} of ${s.steps.length}` : `${s.steps.length} steps`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ActiveGuide() {
  const guide = useLabStore((s) => s.guide)!;
  const staging = useLabStore((s) => s.staging);
  const { goStep, pauseGuide, resumeGuide, exitGuide } = useLabStore.getState();
  const seq = SEQUENCE_BY_ID[guide.id];
  const step = seq.steps[guide.step];
  const last = guide.step === seq.steps.length - 1;
  const btn = "flex h-9 items-center justify-center gap-1.5 rounded-[6px] border border-line px-3 text-[12px] text-slate-300 transition-colors enabled:hover:border-line-strong enabled:hover:text-slate-50 disabled:opacity-35";

  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="flex items-center gap-1.5 text-[11.5px] text-slate-400">
          <GraduationCap size={13} /> {seq.title}
        </p>
        {guide.step === 0 && <p className="mt-2 text-[12.5px] leading-relaxed text-slate-300">Objective: {seq.objective}</p>}
        <div className="mt-3 flex gap-1" role="progressbar" aria-label="Guide progress" aria-valuemin={1} aria-valuemax={seq.steps.length} aria-valuenow={guide.step + 1}>
          {seq.steps.map((s, i) => (
            <span key={s.title} className={`h-[3px] flex-1 rounded-full transition-colors ${i <= guide.step ? "bg-accent" : "bg-white/10"}`} />
          ))}
        </div>
      </header>

      <AnimatePresence mode="wait">
        <motion.div key={guide.step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: ease.out }} className="flex flex-col gap-4">
          <div>
            <p className="text-[11px] text-slate-500">
              Step {guide.step + 1} of {seq.steps.length}
            </p>
            <h2 className="mt-0.5 font-display text-[20px] leading-snug text-medical">{step.title}</h2>
          </div>
          <p className="text-[13px] leading-relaxed text-slate-200">{step.text}</p>
          <p className="border-l border-accent/40 pl-3 text-[12.5px] leading-relaxed text-slate-300">{step.relation}</p>
          {step.question && !guide.paused && <QuestionCard question={step.question} />}
        </motion.div>
      </AnimatePresence>

      {guide.paused && (
        <p role="status" className="rounded-[6px] border border-amber-200/20 bg-amber-200/[0.04] p-3 text-[12px] leading-snug text-amber-100/80">
          Paused. Dissect freely from here, then resume to return to this step.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={btn} disabled={guide.step === 0} onClick={() => goStep(guide.step - 1, seq.steps.length)}>
          <ChevronLeft size={14} /> Previous
        </button>
        {last ? (
          <button type="button" className={`${btn} !border-accent/40 bg-accent-soft !text-cyan-50`} onClick={exitGuide}>
            Finish <Check size={14} />
          </button>
        ) : (
          <button type="button" className={`${btn} !border-accent/40 bg-accent-soft !text-cyan-50`} onClick={() => goStep(guide.step + 1, seq.steps.length)}>
            Next <ChevronRight size={14} />
          </button>
        )}
        <button type="button" className={btn} onClick={() => (guide.paused ? resumeGuide() : pauseGuide(staging))}>
          {guide.paused ? <Play size={13} /> : <Pause size={13} />} {guide.paused ? "Resume" : "Pause"}
        </button>
        <button type="button" className={btn} onClick={exitGuide}>
          <X size={13} /> Exit
        </button>
      </div>
      <p className="text-[11.5px] leading-snug text-slate-500">Not shown: {seq.gaps}</p>
      <Sources items={seq.sources} />
    </div>
  );
}

function CheckPanel() {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [n, setN] = useState(0);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);

  const ask = (t: Topic) => {
    const lab = useLabStore.getState();
    // A question needs its own view, so a running guide is paused first.
    if (lab.guide && !lab.guide.paused) lab.pauseGuide(lab.staging);
    const q = makeQuestion(t, loadedIds, question ? key(question) : undefined);
    setTopic(t);
    setQuestion(q);
    setN((x) => x + 1);
    useAnatomyStore.getState().select(null);
    lab.set({ staging: q.stage ?? null, mode: "dissect" });
    if (q.frame) useAnatomyStore.getState().sendCamera({ type: "frame", organIds: q.frame.filter((id) => loadedIds.includes(id)), direction: [0, 0.05, 1], zoom: 1.15, lift: 0.05 });
  };

  // Leaving the quiz gives the student's own dissection back.
  useEffect(() => () => {
    const lab = useLabStore.getState();
    if (!lab.guide || lab.guide.paused) lab.set({ staging: null });
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[12.5px] leading-relaxed text-slate-400">Pick a type of question. The model sets itself up, and your dissection returns when you leave this tab.</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Question type">
        {(Object.keys(TOPIC_LABEL) as Topic[]).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={topic === t}
            disabled={!loadedIds.length}
            onClick={() => ask(t)}
            className={`rounded-[6px] border px-2.5 py-1.5 text-[12px] transition-colors disabled:opacity-40 ${topic === t ? "border-accent/50 bg-accent-soft text-cyan-50" : "border-line text-slate-400 hover:border-line-strong hover:text-slate-100"}`}
          >
            {TOPIC_LABEL[t]}
          </button>
        ))}
      </div>
      {question && topic && <QuestionCard key={n} question={question} onNext={() => ask(topic)} />}
    </div>
  );
}
