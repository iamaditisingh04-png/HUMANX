"use client";

import { track } from "@/features/progress/recorder";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { baseLower, baseOf, membersOfBase } from "@/data/topics";
import { answerText, grade, type Given } from "@/features/challenge-arena/engine";
import type { Answer } from "@/features/challenge-arena/record";
import { STAGE_DIRECTION } from "@/features/challenge-arena/stage";
import { Question } from "@/features/challenge-arena/ui/Questions";
import { useBody } from "@/features/challenge-arena/useArenaStage";
import { useAnatomyStore } from "@/lib/store";
import { checkFor } from "../check";
import { useImmersiveStore } from "../immersiveStore";
import { Panel } from "./Panel";

/**
 * Three questions on the structure in view, from the Challenge Arena's bank and graded by its
 * engine: where it is, what it does, what surrounds it. "Find it" questions are answered on the
 * body itself. Nothing here changes the arena record.
 */
export function CheckPanel({ sheet }: { sheet: boolean }) {
  const selected = useAnatomyStore((s) => s.selectedId);
  // The structure is fixed when the check opens; answering a "find" changes the selection.
  const [base] = useState(() => (selected ? baseOf(selected) : null));
  const [round, setRound] = useState(0);
  const items = useMemo(() => (base ? checkFor(base, `${base}-${round}-${Date.now()}`) : []), [base, round]);
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const body = useBody();
  const item = items[at];
  const answer = answers[at] ?? null;
  const loaded = useAnatomyStore((s) => s.loadedIds);

  // A "find" question clears the way and hides the answer; afterwards the answer is shown.
  useEffect(() => {
    if (!item || !loaded.length) return;
    const q = item.q;
    const s = useAnatomyStore.getState();
    if (q.type === "find") {
      if (!answer) {
        useAnatomyStore.setState({ hiddenIds: new Set(q.hide), hiddenSystems: new Set(), isolatedId: null, layerMode: "dissected", selectedId: null });
        s.setHighlight([]);
        s.sendCamera({ type: "frame", organIds: q.frame, direction: STAGE_DIRECTION });
      } else s.setHighlight(q.target.filter((id) => loaded.includes(id)));
    }
  }, [item, answer, loaded]);

  // Leaving the check goes back to the structure.
  useEffect(
    () => () => {
      if (!base) return;
      const id = membersOfBase(base).find((m) => useAnatomyStore.getState().loadedIds.includes(m));
      useAnatomyStore.setState({ hiddenIds: new Set(), isolatedId: null });
      if (id) useAnatomyStore.getState().select(id);
    },
    [base],
  );

  if (!base || !items.length)
    return (
      <Panel title="Spatial check" sheet={sheet}>
        <p className="text-[13.5px] text-slate-300">Select a structure first. The check asks where it is, what it does and what surrounds it.</p>
      </Panel>
    );

  const onAnswer = (given: Given) => {
    if (answers[at]) return;
    const ok = grade(item.q, given);
    setAnswers((a) => [...a.slice(0, at), { q: item.q.id, ok, given, xp: 0 }]);
    if (given !== null) track({ kind: "answered", ref: item.q.id, correct: ok, world: "immersive" });
  };
  const done = answers.length === items.length && at === items.length - 1 && answer;
  const right = answers.filter((a) => a.ok).length;

  return (
    <Panel title={`Check: the ${baseLower(membersOfBase(base)[0])}`} sheet={sheet}>
      <ol aria-label="Questions" className="mb-3 flex gap-1.5">
        {items.map((it, i) => (
          <li key={it.q.id} className="flex-1">
            <span className={`block h-[3px] rounded-full ${answers[i] ? (answers[i].ok ? "bg-success" : "bg-warning") : i === at ? "bg-accent-strong" : "bg-white/10"}`} />
            <span className={`mt-1 block text-[11px] ${i === at ? "text-slate-200" : "text-slate-500"}`}>{it.label}</span>
          </li>
        ))}
      </ol>
      <p className="mb-3 text-[14px] leading-relaxed text-slate-50">{item.q.q}</p>
      <Question q={item.q} seed={`${base}-${round}-${at}`} answer={answer} onAnswer={onAnswer} body={body} onSkip={() => onAnswer(null)} />
      {answer && (
        <div role="status" className={`mt-3 rounded-control border p-3 ${answer.ok ? "border-success/35 bg-success/[0.06]" : "border-warning/35 bg-warning/[0.06]"}`}>
          <p className="flex items-center gap-1.5 text-[13.5px] text-slate-50">
            {answer.ok ? <Check size={15} className="text-success" /> : <X size={15} className="text-warning" />}
            {answer.ok ? "Correct." : `Not quite. The answer: ${answerText(item.q)}.`}
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">{item.q.explain}</p>
          <a href={item.q.source.url} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[12px] text-slate-400 hover:text-slate-100">
            Source: {item.q.source.label} <ArrowUpRight size={12} />
          </a>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        {done ? (
          <>
            <p className="text-[13.5px] text-slate-200">
              {right} of {items.length} right.
            </p>
            <Button
              size="sm"
              icon={RotateCcw}
              onClick={() => {
                setRound((r) => r + 1);
                setAt(0);
                setAnswers([]);
              }}
            >
              New questions
            </Button>
          </>
        ) : (
          answer && (
            <Button size="sm" variant="primary" onClick={() => setAt((i) => i + 1)}>
              Next question
            </Button>
          )
        )}
      </div>
    </Panel>
  );
}
