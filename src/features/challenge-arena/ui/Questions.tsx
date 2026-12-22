"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { motion, Reorder, useDragControls } from "framer-motion";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, GripVertical, MousePointerClick, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CheckDraw } from "@/components/ui/motion/numbers";
import { PulseRing } from "@/components/ui/motion/Pulse";
import { spring } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { choicesFor, type Given } from "../engine";
import type { Answer } from "../record";
import type { ArenaQuestion, Of } from "../types";
import { candidates, type useBody } from "../useArenaStage";

interface Props<Q> {
  q: Q;
  choices: string[];
  /** Null while the question is open. */
  answer: Answer | null;
  onAnswer: (given: Given) => void;
}

function GiveUp({ onAnswer }: { onAnswer: (given: Given) => void }) {
  return (
    <button type="button" onClick={() => onAnswer(null)} className="min-h-9 text-[13px] text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-slate-100">
      I don’t know, show the answer
    </button>
  );
}

/** Options with number keys. The choice is the answer, so one press is enough. */
function Options({ q, choices, answer, onAnswer }: Props<Of<"choice"> | Of<"truefalse"> | Of<"identify">>) {
  const right = q.type === "truefalse" ? (q.answer ? "True" : "False") : q.options[0];
  useEffect(() => {
    if (answer) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest("input, textarea, select, [role=dialog], dialog")) return;
      const picked = choices[Number(e.key) - 1];
      if (picked) onAnswer(picked);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [answer, choices, onAnswer]);

  return (
    <ul className="flex flex-col gap-2">
      {choices.map((o, i) => {
        const state = !answer ? "open" : o === right ? "right" : o === answer.given ? "wrong" : "rest";
        return (
          <li key={o}>
            <motion.button
              type="button"
              disabled={!!answer}
              aria-pressed={answer ? o === answer.given : undefined}
              onClick={() => onAnswer(o)}
              whileTap={answer ? undefined : { scale: 0.98 }}
              animate={{ opacity: state === "rest" ? 0.5 : 1 }}
              transition={spring.snap}
              className={`relative flex min-h-12 w-full items-center gap-3 rounded-control border px-3.5 py-2.5 text-left text-[14px] leading-snug transition-colors duration-200 ${
                { open: "border-line-strong bg-ink-900 text-slate-100 hover:border-accent/60 hover:bg-accent-soft", right: "border-success/60 bg-success/10 text-slate-50", wrong: "border-error/60 bg-error/10 text-slate-100", rest: "border-line bg-ink-900 text-slate-300" }[state]
              }`}
            >
              <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-xs border border-line-strong text-[12px] tabular-nums text-slate-400">
                {state === "right" ? <CheckDraw size={14} /> : state === "wrong" ? <X size={14} className="text-error" /> : i + 1}
              </span>
              <span className="flex-1">{o}</span>
              {state === "right" && <span className="text-[12px] text-emerald-200">Right answer</span>}
              {state === "wrong" && <span className="text-[12px] text-rose-200">Your answer</span>}
              {answer && o === answer.given && <PulseRing trigger={1} className="rounded-control" />}
            </motion.button>
          </li>
        );
      })}
    </ul>
  );
}

/** Pick on the body, then confirm. Nothing is named until the answer is checked. */
function Find({ q, answer, onAnswer }: Props<Of<"find">>) {
  const picked = useAnatomyStore((s) => s.selectedId);
  const ids = useAnatomyStore((s) => s.loadedIds);
  const options = useMemo(() => (ids.length ? candidates(q.hide) : []), [ids, q]);
  if (answer) return null;
  const at = options.indexOf(picked ?? "");
  const step = (by: number) => useAnatomyStore.getState().select(options[(at < 0 ? (by > 0 ? 0 : options.length - 1) : at + by + options.length) % options.length]);
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-slate-300">
        <MousePointerClick size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
        <span>
          Click the structure on the body, then check your answer. Drag to turn the body, scroll or pinch to zoom.
        </span>
      </p>
      <div className="flex items-center gap-2">
        <Button size="sm" icon={ChevronLeft} onClick={() => step(-1)} aria-label="Select the previous structure">
          Previous
        </Button>
        <Button size="sm" iconEnd={ChevronRight} onClick={() => step(1)} aria-label="Select the next structure">
          Next
        </Button>
        <span role="status" className="text-[12.5px] text-slate-400">
          {at < 0 ? "Or step through the structures" : `Structure ${at + 1} of ${options.length} selected`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="primary" magnetic disabled={!picked} onClick={() => picked && onAnswer(picked)}>
          Check this structure
        </Button>
        <GiveUp onAnswer={onAnswer} />
      </div>
    </div>
  );
}

function Match({ q, choices, answer, onAnswer }: Props<Of<"match">>) {
  const id = useId();
  const [picked, setPicked] = useState<(string | undefined)[]>(() => q.pairs.map(() => undefined));
  const used = (o: string, i: number) => picked.some((p, j) => p === o && j !== i);
  const given = answer && Array.isArray(answer.given) ? answer.given : picked;
  return (
    <div>
      <ul className="flex flex-col gap-3.5">
        {q.pairs.map((p, i) => {
          const ok = given[i] === p.right;
          return (
            <li key={p.left}>
              <label htmlFor={answer ? undefined : `${id}-${i}`} className="mb-1.5 flex items-center gap-2 text-[14px] font-medium text-slate-100">
                {answer && (ok ? <CheckDraw size={14} label="Right" /> : <X size={14} aria-label="Wrong" className="text-error" />)}
                {p.left}
              </label>
              {answer ? (
                <p className="text-[13.5px] leading-relaxed text-slate-300">
                  {p.right}
                  {!ok && given[i] && <span className="mt-0.5 block text-[12.5px] text-rose-200">You chose: {given[i]}</span>}
                </p>
              ) : (
                <>
                <select
                  id={`${id}-${i}`}
                  value={picked[i] ?? ""}
                  onChange={(e) => setPicked((s) => s.map((x, j) => (j === i ? e.target.value || undefined : x)))}
                  className={`h-11 w-full rounded-control border bg-ink-950 px-3 text-[13.5px] text-slate-100 focus:border-accent/60 focus:outline-none ${picked[i] ? "border-accent-strong/60" : "border-line-strong"}`}
                >
                  <option value="">Choose a match</option>
                  {choices.map((o) => (
                    <option key={o} value={o}>
                      {o}
                      {used(o, i) ? " (used)" : ""}
                    </option>
                  ))}
                </select>
                {(picked[i]?.length ?? 0) > 45 && <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">{picked[i]}</p>}
                </>
              )}
            </li>
          );
        })}
      </ul>
      {!answer && (
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button variant="primary" magnetic disabled={picked.some((p) => !p)} onClick={() => onAnswer(picked as string[])}>
            Check matches
          </Button>
          <GiveUp onAnswer={onAnswer} />
        </div>
      )}
    </div>
  );
}

/** Dragged by its handle only, so a finger elsewhere on the card still scrolls the page. */
function Card({ value, open, className, children }: { value: string; open: boolean; className: string; children: ReactNode }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={value} as="li" drag={open ? "y" : false} dragListener={false} dragControls={controls} whileDrag={{ scale: 1.03, boxShadow: "0 14px 34px rgba(0,0,0,0.5)", zIndex: 2 }} transition={spring.soft} className={className}>
      {open && (
        <span aria-hidden onPointerDown={(e) => controls.start(e)} className="grid h-11 w-8 shrink-0 cursor-grab touch-none select-none place-items-center text-slate-500 hover:text-slate-200 active:cursor-grabbing">
          <GripVertical size={15} />
        </span>
      )}
      {children}
    </Reorder.Item>
  );
}

function Order({ q, choices, answer, onAnswer }: Props<Of<"order">>) {
  const [order, setOrder] = useState(() => (answer && Array.isArray(answer.given) ? answer.given : choices));
  const move = (i: number, by: number) => {
    const next = [...order];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setOrder(next);
  };
  return (
    <div>
      {!answer && <p className="mb-2.5 text-[13px] text-slate-400">First step at the top. Drag a card by its handle, or use the arrows.</p>}
      <Reorder.Group axis="y" values={order} onReorder={answer ? () => {} : setOrder} as="ol" className="flex flex-col gap-2">
        {order.map((t, i) => {
          const ok = t === q.steps[i];
          return (
            <Card
              key={t}
              value={t}
              open={!answer}
              className={`relative flex min-h-12 items-center gap-2 rounded-control border bg-ink-900 pr-1 text-[13.5px] ${answer ? "pl-3" : "pl-1"} ${
                answer ? (ok ? "border-success/50 text-slate-100" : "border-error/50 text-slate-100") : "border-line-strong text-slate-100"
              }`}
            >
              {answer && (ok ? <CheckDraw size={14} label="In the right place" /> : <X size={14} aria-label="In the wrong place" className="shrink-0 text-error" />)}
              <span className="tabular-nums text-slate-500">{i + 1}</span>
              <span className="min-w-0 flex-1 py-2 leading-snug">{t}</span>
              {!answer && (
                <span className="flex shrink-0">
                  <button type="button" aria-label={`Move “${t}” up`} disabled={i === 0} onClick={() => move(i, -1)} className="grid h-11 w-9 place-items-center text-slate-400 hover:text-slate-50 disabled:opacity-25">
                    <ArrowUp size={15} />
                  </button>
                  <button type="button" aria-label={`Move “${t}” down`} disabled={i === order.length - 1} onClick={() => move(i, 1)} className="grid h-11 w-9 place-items-center text-slate-400 hover:text-slate-50 disabled:opacity-25">
                    <ArrowDown size={15} />
                  </button>
                </span>
              )}
            </Card>
          );
        })}
      </Reorder.Group>
      {answer && !answer.ok && (
        <div className="mt-4">
          <p className="text-[13px] font-medium text-slate-200">The right order</p>
          <ol className="mt-1.5 flex list-decimal flex-col gap-1 pl-5 text-[13.5px] leading-relaxed text-slate-300 marker:text-slate-500">
            {q.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {!answer && (
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button variant="primary" magnetic onClick={() => onAnswer(order)}>
            Check my order
          </Button>
          <GiveUp onAnswer={onAnswer} />
        </div>
      )}
    </div>
  );
}

function Short({ q, answer, onAnswer }: Props<Of<"short">>) {
  const [text, setText] = useState("");
  if (answer) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onAnswer(text.trim());
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={60}
        autoComplete="off"
        autoFocus
        aria-label={q.q}
        placeholder="Type your answer"
        className="h-12 w-full rounded-control border border-line-strong bg-ink-950 px-3.5 text-[15px] text-slate-100 placeholder:text-slate-500 focus:border-accent/60 focus:outline-none"
      />
      <p className="mt-2 text-[12.5px] text-slate-400">A small spelling slip is fine.</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="primary" magnetic disabled={!text.trim()}>
          Check my answer
        </Button>
        <GiveUp onAnswer={onAnswer} />
      </div>
    </form>
  );
}

export function Question({ q, seed, answer, onAnswer, body, onSkip }: { q: ArenaQuestion; seed: string; answer: Answer | null; onAnswer: (given: Given) => void; body: ReturnType<typeof useBody>; onSkip: () => void }) {
  const choices = useMemo(() => choicesFor(q, seed), [q, seed]);
  if ((q.type === "find" || q.type === "identify") && !answer && body !== "ready")
    return body === "loading" ? (
      <p role="status" className="text-[13.5px] text-slate-400">
        Loading the 3D body. The question starts when it is ready.
      </p>
    ) : (
      <div role="alert" className="rounded-control border border-warning/35 bg-warning/[0.07] p-3.5">
        <p className="text-[13.5px] text-slate-100">The anatomical model could not be shown, so this question can’t be asked fairly.</p>
        <p className="mb-3 mt-1 text-[13px] text-slate-400">Skip it, and it won’t count. Reloading the page may bring the model back.</p>
        <Button onClick={onSkip}>Skip this question</Button>
      </div>
    );
  switch (q.type) {
    case "find":
      return <Find q={q} choices={choices} answer={answer} onAnswer={onAnswer} />;
    case "match":
      return <Match q={q} choices={choices} answer={answer} onAnswer={onAnswer} />;
    case "order":
      return <Order q={q} choices={choices} answer={answer} onAnswer={onAnswer} />;
    case "short":
      return <Short q={q} choices={choices} answer={answer} onAnswer={onAnswer} />;
    default:
      return <Options q={q} choices={choices} answer={answer} onAnswer={onAnswer} />;
  }
}
