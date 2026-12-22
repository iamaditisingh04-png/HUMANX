"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TopicKey } from "@/data/topics";
import { GraduationCap, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { call } from "@/features/courses/client";
import { grade, type Given } from "@/features/challenge-arena/engine";
import type { Answer } from "@/features/challenge-arena/record";
import { Question } from "@/features/challenge-arena/ui/Questions";
import { KIND_LABEL, sourceExercises, type Exercise } from "@/lib/research/exercises";
import type { Paper } from "@/lib/research/types";
import { recordResearch } from "../activity";
import { useAiLive } from "./Assistant";

/** Reading exercises for one paper, asked and graded by the Challenge Arena's question engine. */
export function Exercises({ paper, topic }: { paper: Paper; topic: TopicKey | null }) {
  const fromSource = useMemo(() => sourceExercises(paper), [paper]);
  const ai = useAiLive();
  const [extra, setExtra] = useState<Exercise[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const all = [...fromSource, ...extra];
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const q = all[at];

  const more = async () => {
    setBusy(true);
    setNote(null);
    const r = await call<{ exercises: Exercise[]; dropped: number }>("/api/research/exercises", { method: "POST", body: { paper: paper.id } });
    setBusy(false);
    if (!r.ok) return setNote(r.error);
    setExtra(r.data.exercises);
    setNote(r.data.dropped ? `${r.data.dropped} AI question${r.data.dropped === 1 ? " was" : "s were"} left out because the quote supporting it could not be found in the abstract.` : null);
    if (r.data.exercises.length) setAt(fromSource.length);
  };

  const onAnswer = (given: Given) => {
    if (!q || answers[q.id]) return;
    setAnswers((a) => ({ ...a, [q.id]: { q: q.id, ok: given === null ? null : grade(q, given), given, xp: 0 } }));
  };
  const right = Object.values(answers).filter((a) => a.ok).length;
  const done = all.length > 0 && all.every((x) => answers[x.id]);
  // A knowledge check is recorded once, when every exercise shown has been answered ("I don't know" counts as wrong).
  const recorded = useRef(false);
  useEffect(() => {
    if (!done || recorded.current) return;
    recorded.current = true;
    recordResearch("research_knowledge_check_completed", paper.id, topic, right / all.length);
  }, [done, right, all.length, paper.id, topic]);

  return (
    <section aria-labelledby="ex-h" className="rounded-card border border-line bg-ink-900/60 p-4">
      <h3 id="ex-h" className="flex items-center gap-2 text-[14px] font-medium text-slate-50">
        <GraduationCap size={16} aria-hidden className="text-cyan-200/80" /> Practise reading this paper
      </h3>
      <p className="mb-3 mt-1 text-[12px] leading-relaxed text-slate-400">Exercises about reading research, not clinical decision-making. Answers come from the paper's own record; AI questions are marked.</p>
      {all.length === 0 ? (
        <p className="text-[12.5px] text-slate-500">This record has no labelled abstract or single indexed design to build exercises from{ai ? "; try the AI questions." : "."}</p>
      ) : q ? (
        <div className="flex flex-col gap-3">
          <p className="flex flex-wrap items-center gap-2 text-[11.5px] text-slate-500">
            <span>
              {at + 1} of {all.length} · {KIND_LABEL[q.kind]}
            </span>
            {q.by === "ai" && (
              <span className="inline-flex items-center gap-1 rounded-xs border border-violet/40 px-1.5 text-violet-bright">
                <Sparkles size={10} aria-hidden /> Written by AI from the abstract
              </span>
            )}
          </p>
          <p className="whitespace-pre-line text-[14px] leading-relaxed text-slate-100">{q.q}</p>
          <Question key={q.id} q={q} seed={q.id} answer={answers[q.id] ?? null} onAnswer={onAnswer} body="ready" onSkip={() => setAt(at + 1)} />
          {answers[q.id] && (
            <div className="rounded-control border border-line p-3 text-[12.5px] leading-relaxed text-slate-300">
              {q.explain}
              {q.quote && q.by === "ai" && <blockquote className="mt-1.5 border-l-2 border-emerald-400/40 pl-2 italic text-slate-400">From the abstract: “{q.quote}”</blockquote>}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {at > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setAt(at - 1)}>
                Previous
              </Button>
            )}
            {at < all.length - 1 && (
              <Button size="sm" onClick={() => setAt(at + 1)} disabled={!answers[q.id]}>
                Next question
              </Button>
            )}
            <span className="text-[12px] text-slate-500">
              {right} of {Object.keys(answers).length} right
            </span>
          </div>
        </div>
      ) : null}
      {ai && extra.length === 0 && (
        <Button size="sm" variant="ai" icon={Sparkles} busy={busy} onClick={() => void more()} className="mt-3">
          Add AI questions about the abstract
        </Button>
      )}
      {note && <p className="mt-2 text-[12px] text-amber-200">{note}</p>}
    </section>
  );
}
