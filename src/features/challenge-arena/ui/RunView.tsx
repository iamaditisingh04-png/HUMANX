"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ExternalLink, Pause, Play, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { StepProgress } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { toast } from "@/components/ui/toast";
import { SYSTEM_BY_ID } from "@/data/systems";
import { getTopic } from "@/data/topics";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { ease, prefersReducedMotion } from "@/lib/motion";
import { BADGE } from "../achievements";
import { useArenaStore } from "../arenaStore";
import { askAbout } from "../askAbout";
import { getQuestion } from "../bank/all";
import { answerText, givenText, is3D, MODES, TIMED_MS, type Given } from "../engine";
import { answered, isOver, questionAt, type Run } from "../record";
import { CATEGORY_LABEL, DIFFICULTIES, TYPE_LABEL } from "../types";
import type { useBody } from "../useArenaStage";
import { Question } from "./Questions";

export const clockText = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const levelLabel = (d: Run["difficulty"]) => DIFFICULTIES.find((x) => x.key === d)?.label ?? "All levels";
export const runTitle = (r: Pick<Run, "mode" | "system" | "stage"> & { ids?: string[]; answers?: { q: string }[] }) => {
  if (r.mode === "mastery" && r.system) return `${SYSTEM_BY_ID[r.system].name} system, stage ${r.stage + 1}`;
  // Every question in a practice round shares one topic: name it.
  const first = r.mode === "focus" ? getQuestion(r.ids?.[0] ?? r.answers?.[0]?.q) : undefined;
  const topic = first ? getTopic(first.topic) : null;
  return topic ? `Practice: ${topic.title}` : MODES[r.mode].title;
};

/** Counts time only while a question is open and on screen. */
function useClock(counting: boolean, onHidden: () => void) {
  const hidden = useRef(onHidden);
  useEffect(() => {
    hidden.current = onHidden;
  });
  useEffect(() => {
    if (!counting) return;
    let last = performance.now();
    const commit = () => {
      const now = performance.now();
      useArenaStore.getState().tick(now - last);
      last = now;
    };
    const timer = setInterval(() => !document.hidden && commit(), 1000);
    const visibility = () => {
      if (document.hidden) {
        commit();
        hidden.current();
      } else last = performance.now();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      if (!document.hidden) commit();
    };
  }, [counting]);
}

export function RunView({ run, body, onLeave, onFinish }: { run: Run; body: ReturnType<typeof useBody>; onLeave: () => void; onFinish: () => void }) {
  const store = useArenaStore.getState();
  const [paused, setPaused] = useState(false);
  const q = questionAt(run)!;
  const answer = answered(run) ? run.answers[run.at] : null;
  const over = isOver(run);
  const timed = run.mode === "timed";
  const heading = useRef<HTMLHeadingElement>(null);
  const proceed = useRef<HTMLDivElement>(null);

  useClock(!answer && !paused && !over && (!is3D(q) || body === "ready"), () => timed && setPaused(true));

  // Time ran out on an open question: there is nothing left to read, so go to the result.
  const outOfTime = over && !answer;
  useEffect(() => {
    if (outOfTime) onFinish();
  }, [outOfTime, onFinish]);

  // HUMANX Intelligence may refer to a question only once it has been answered.
  useEffect(() => {
    useTutorStore.setState({ challenge: answer ? { id: answer.q, given: answer.given } : null });
    return () => {
      useTutorStore.setState({ challenge: null });
    };
  }, [answer]);

  // Keyboard and screen-reader users start at the new question, then land on Continue.
  useEffect(() => {
    if (paused) return;
    if (answer) {
      proceed.current?.querySelector("button")?.focus({ preventScroll: true });
      // On a phone the explanation opens below the fold.
      proceed.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    else if (q.type !== "short") heading.current?.focus({ preventScroll: true });
  }, [answer, q, paused]);

  // Told once, when it is won. The result shows it again in full.
  const told = useRef(run.badges.length);
  useEffect(() => {
    for (const b of run.badges.slice(told.current)) toast(`Achievement unlocked: ${BADGE[b].title}`);
    told.current = run.badges.length;
  }, [run.badges]);

  const onAnswer = useCallback((given: Given) => void (!paused && useArenaStore.getState().answer(given)), [paused]);
  const end = async () => {
    if (await confirmAction({ title: "End this challenge?", body: "It won’t be counted as finished. XP from your answers so far stays.", confirm: "End challenge", cancel: "Keep going" })) {
      store.abandon();
      onLeave();
    }
  };
  const left = TIMED_MS - run.ms;
  const right = run.answers.filter((a) => a.ok).length;

  return (
    <section aria-label={runTitle(run)} className="flex min-h-full flex-col gap-5 p-4 sm:p-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[18px] leading-tight text-medical">{runTitle(run)}</h1>
          <p className="mt-0.5 text-[12.5px] text-slate-400">{run.mode === "daily" ? run.day : levelLabel(run.difficulty)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="mr-1 flex items-baseline gap-1 text-[13px] text-slate-400">
            <Odometer value={run.xp} className="text-[17px] text-medical" /> XP
          </span>
          <Button size="sm" icon={paused ? Play : Pause} onClick={() => setPaused(!paused)} disabled={!!answer && over}>
            {paused ? "Resume" : "Pause"}
          </Button>
        </div>
      </header>

      <div>
        <div className="flex items-center justify-between text-[12.5px] text-slate-400">
          <span className="tabular-nums">{timed ? `Question ${run.at + 1}, ${right} right` : `Question ${run.at + 1} of ${run.ids.length}`}</span>
          {timed ? (
            <span role="timer" aria-label={`${clockText(left)} left`} className={`font-display text-[20px] tabular-nums ${left <= 15_000 ? "text-amber-200" : "text-medical"}`}>
              {clockText(left)}
            </span>
          ) : (
            <span className="tabular-nums">{clockText(run.ms)}</span>
          )}
        </div>
        {timed ? (
          <div aria-hidden className="mt-1.5 h-[4px] overflow-hidden rounded-full bg-white/[0.08]">
            <div className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${left <= 15_000 ? "bg-warning" : "bg-accent-strong"}`} style={{ width: `${(left / TIMED_MS) * 100}%` }} />
          </div>
        ) : (
          <StepProgress steps={run.ids.map((_, i) => `Question ${i + 1}`)} current={run.at} label="Challenge progress" />
        )}
      </div>

      {paused && (
        <div className="flex flex-col items-start gap-3 py-6">
          <h2 className="font-display text-[26px] text-medical">Paused</h2>
          <p className="measure text-[13.5px] leading-relaxed text-slate-400">The clock has stopped. Your answers are saved in this browser, so you can also leave and continue later.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="primary" icon={Play} magnetic onClick={() => setPaused(false)}>
              Resume
            </Button>
            <Button onClick={onLeave}>Continue later</Button>
            <Button variant="danger" onClick={() => void end()}>
              End challenge
            </Button>
          </div>
        </div>
      )}
      {/* Hidden, not removed, so a half-finished answer survives a pause. */}
      <div hidden={paused}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={run.at} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12, transition: { duration: 0.12 } }} transition={{ duration: 0.3, ease: ease.out }} className="flex flex-col gap-5">
            <div>
              <p className="text-[12.5px] text-slate-400">
                {TYPE_LABEL[q.type]}. {CATEGORY_LABEL[q.category]}, {levelLabel(q.difficulty).toLowerCase()}.
              </p>
              {q.scene && (
                <div className="mt-3 rounded-card bg-ink-850/70 p-4">
                  <p className="text-[12px] text-amber-200">Fictional teaching case</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-slate-200">{q.scene}</p>
                </div>
              )}
              <h2 ref={heading} tabIndex={-1} className="mt-3 font-display text-[21px] leading-snug text-medical outline-none!">
                {q.q}
              </h2>
            </div>

            <Question q={q} seed={run.id} answer={answer} onAnswer={onAnswer} body={body} onSkip={() => store.skip()} />

            {answer && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: ease.out }} className="border-t border-line pt-4">
                {answer.ok === null ? (
                  <p role="status" className="text-[14px] text-slate-300">Skipped. It doesn’t count for or against you.</p>
                ) : (
                  <div role="status">
                    <p className="flex items-center gap-2 font-display text-[18px]">
                      {answer.ok ? <CheckDraw size={20} /> : <X size={18} aria-hidden className="text-error" />}
                      <span className={answer.ok ? "text-emerald-200" : "text-rose-200"}>{answer.ok ? "Correct" : "Not quite"}</span>
                      {answer.xp > 0 && <span className="text-[14px] text-slate-300">+{answer.xp} XP</span>}
                    </p>
                    {(q.type === "find" || q.type === "short") && !answer.ok && (
                      <p className="mt-2 text-[14px] text-slate-200">
                        {answer.given && `You ${q.type === "find" ? "picked" : "wrote"}: ${givenText(q, answer.given)}. `}
                        Right answer: {answerText(q)}.
                      </p>
                    )}
                    <p className="measure mt-2 text-[14px] leading-relaxed text-slate-300">{q.explain}</p>
                  </div>
                )}
                <a href={q.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-[12.5px] text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-accent">
                  Source: {q.source.label}
                  <ExternalLink size={11} aria-hidden className="ml-1 inline align-[-1px]" />
                </a>
                <div ref={proceed} className="mt-5 flex scroll-mb-5 flex-wrap items-center gap-2">
                  <Button variant="primary" size="lg" magnetic iconEnd={ArrowRight} onClick={() => (over ? onFinish() : store.next())}>
                    {over ? "See your result" : "Continue"}
                  </Button>
                  {answer.ok !== null && (
                    <Button variant="ai" size="lg" icon={Sparkles} onClick={() => askAbout({ id: q.id, given: answer.given }, answer.ok ? "Why is my answer right?" : "Why was my answer wrong?")}>
                      {answer.ok ? "Explain more" : "Ask why"}
                    </Button>
                  )}
                </div>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
