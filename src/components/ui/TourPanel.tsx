"use client";

import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { ease } from "@/lib/motion";
import { Button } from "./Button";
import { StepProgress } from "./feedback";

/**
 * The one guided-tour control used across HUMANX. It only presents and controls:
 * the feature that owns the tour applies each step to the real scene (selection, highlight, camera).
 *
 * Keyboard: ← → step, Space pause/resume, Esc exit. Focus moves to the new step's heading
 * when the learner used the tour's own controls, so screen readers hear each step once.
 */
export function TourPanel({
  title,
  steps,
  index,
  paused,
  onStep,
  onPause,
  onExit,
  onFinish,
  chapter,
  children,
  tools,
  nextBlocked,
  pausedNote = "Paused. Explore freely, then resume to return to this step.",
}: {
  title: string;
  steps: readonly string[];
  index: number;
  paused: boolean;
  onStep: (i: number) => void;
  onPause: (paused: boolean) => void;
  onExit: () => void;
  onFinish?: () => void;
  chapter?: string;
  children: React.ReactNode;
  tools?: React.ReactNode;
  /** Why the learner cannot move on yet (shown with Next). Also turns off jumping ahead. */
  nextBlocked?: string;
  pausedNote?: string;
}) {
  const opener = useRef<HTMLElement | null>(typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null));
  const wantFocus = useRef(true);
  const heading = useCallback((el: HTMLHeadingElement | null) => {
    if (!el || !wantFocus.current) return;
    wantFocus.current = false;
    el.focus({ preventScroll: true });
  }, []);
  const root = useRef<HTMLElement>(null);
  const last = index === steps.length - 1;

  const live = useRef({ index, paused, last, nextBlocked, onStep, onPause, onExit });
  useEffect(() => {
    live.current = { index, paused, last, nextBlocked, onStep, onPause, onExit };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t.closest?.("input, textarea, select, dialog, [role=tablist], [role=radiogroup], [role=listbox], [role=dialog]")) return;
      const s = live.current;
      if (e.key === "ArrowRight" && !s.last && !s.nextBlocked) s.onStep(s.index + 1);
      else if (e.key === "ArrowLeft" && s.index > 0) s.onStep(s.index - 1);
      else if (e.key === "Escape") s.onExit();
      else if (e.key === " " && !t.closest?.("button, a")) s.onPause(!s.paused);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation(); // the page's own arrow/Escape shortcuts wait while a tour runs
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Start: move focus into the tour. Exit: give it back to whatever opened it.
  useEffect(() => {
    const before = opener.current;
    return () => {
      requestAnimationFrame(() => {
        if (before?.isConnected) before.focus({ preventScroll: true });
        else document.querySelector<HTMLElement>("[data-tour-start]")?.focus({ preventScroll: true });
      });
    };
  }, []);
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    // The old heading is still animating out; the new one takes focus when it mounts.
    wantFocus.current = !!root.current?.contains(document.activeElement);
  }, [index]);

  return (
    <section ref={root} aria-label={`Guided tour: ${title}`} className="flex flex-col gap-3.5">
      <header>
        <div className="flex items-center justify-between gap-3 text-[12px] text-slate-400">
          <p>{chapter ?? title}</p>
          <p className="shrink-0 tabular-nums">
            {index + 1} of {steps.length}
          </p>
        </div>
        <div className="mt-1">
          <StepProgress steps={steps} current={index} onJump={nextBlocked ? undefined : onStep} label="Tour progress" />
        </div>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
          transition={{ duration: 0.28, ease: ease.out }}
        >
          <h2 ref={heading} tabIndex={-1} className="font-display text-[20px] leading-snug text-medical outline-none">
            {steps[index]}
          </h2>
          <div className="mt-2 flex flex-col gap-3 text-[13.5px] leading-relaxed text-slate-200">{children}</div>
        </motion.div>
      </AnimatePresence>

      {paused && (
        <p role="status" className="rounded-control border border-line-strong bg-white/[0.03] px-3 py-2 text-[12.5px] leading-snug text-slate-300">
          {pausedNote}
        </p>
      )}

      <div className="flex items-start gap-2">
        <Button icon={ChevronLeft} onClick={() => onStep(index - 1)} disabled={index === 0} aria-label="Previous step">
          Back
        </Button>
        <div className="min-w-0 flex-1">
          {last ? (
            <Button variant="primary" full iconEnd={Check} onClick={onFinish ?? onExit}>
              Finish
            </Button>
          ) : (
            <Button variant="primary" full iconEnd={ChevronRight} onClick={() => onStep(index + 1)} disabledReason={nextBlocked}>
              Next
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={paused ? Play : Pause} onClick={() => onPause(!paused)}>
            {paused ? "Resume" : "Pause"}
          </Button>
          {tools}
        </div>
        <Button size="sm" variant="ghost" icon={X} onClick={onExit}>
          Exit tour
        </Button>
      </div>
    </section>
  );
}
