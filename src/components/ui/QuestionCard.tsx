"use client";

import { useEffect, useRef, useState } from "react";
import { MousePointerClick, X } from "lucide-react";
import { ORGANS } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import { Button } from "./Button";
import { CheckDraw } from "./motion/numbers";

/** Choose an answer, or find a structure by clicking it on the 3D model. */
export type CheckQuestion = {
  q: string;
  explain: string;
} & ({ kind: "choice"; options: string[]; answer: number } | { kind: "find"; target: string | string[] });

const accepts = (target: string | string[], id: string) => (Array.isArray(target) ? target.includes(id) : target === id);

/**
 * One knowledge check with immediate feedback. `onAnswer` reports the first try only, so a
 * score stays honest while the learner can keep looking. Right and wrong are shown with an
 * icon and words as well as colour.
 */
export function QuestionCard({ question, onAnswer, onNext, nextLabel = "Next question" }: { question: CheckQuestion; onAnswer?: (correct: boolean) => void; onNext?: () => void; nextLabel?: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [found, setFound] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const report = useRef(onAnswer);
  useEffect(() => {
    report.current = onAnswer;
  });
  const done = question.kind === "choice" ? picked !== null : found;
  const right = question.kind === "choice" ? picked === question.answer : found && !wrong;

  useEffect(() => {
    if (question.kind !== "find" || found) return;
    let first = true;
    useAnatomyStore.getState().select(null);
    return useAnatomyStore.subscribe((s, p) => {
      if (!s.selectedId || s.selectedId === p.selectedId) return;
      const ok = accepts(question.target, s.selectedId);
      if (first) report.current?.(ok);
      first = false;
      if (ok) setFound(true);
      else setWrong(s.selectedId);
    });
  }, [question, found]);

  return (
    <div className="rounded-card border border-line bg-ink-850/60 p-3.5">
      <p className="mb-2.5 text-[13.5px] leading-snug text-slate-100">{question.q}</p>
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
                  report.current?.(i === question.answer);
                }}
                className={`flex min-h-10 items-center gap-2.5 rounded-control border px-3 py-2 text-left text-[13px] leading-snug transition-colors ${
                  state === "correct"
                    ? "border-success/50 bg-success/10 text-emerald-100"
                    : state === "wrong"
                      ? "border-error/50 bg-error/10 text-rose-100"
                      : "border-line text-slate-300 enabled:hover:border-line-strong enabled:hover:text-slate-50 disabled:opacity-60"
                }`}
              >
                {state === "correct" ? (
                  <CheckDraw size={14} label="Correct answer" />
                ) : state === "wrong" ? (
                  <X size={14} aria-label="Your answer" className="shrink-0" />
                ) : (
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                )}
                {o}
              </button>
            );
          })}
        </div>
      ) : (
        !done && (
          <p className="flex items-center gap-2 text-[13px] text-slate-400">
            <MousePointerClick size={14} aria-hidden /> Click it on the 3D model. Drag to rotate if it is hidden.
          </p>
        )
      )}
      <div role="status" className="text-[13px] leading-relaxed">
        {!done && wrong && <p className="mt-2 text-rose-200">That is the {ORGANS[wrong]?.name.toLowerCase() ?? "wrong structure"}. Look again and try another structure.</p>}
        {done && (
          <p className="mt-2.5 text-slate-300">
            <span className={right ? "text-emerald-200" : "text-rose-200"}>{right ? "Correct. " : found ? "Found it. " : "Not quite. "}</span>
            {question.explain}
          </p>
        )}
      </div>
      {done && onNext && (
        <div className="mt-3">
          <Button size="sm" variant="primary" onClick={onNext}>
            {nextLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
