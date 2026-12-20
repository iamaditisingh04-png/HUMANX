"use client";

import { useState } from "react";
import { Reorder } from "framer-motion";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CheckDraw } from "@/components/ui/motion/numbers";
import { PATHOLOGY } from "@/data/pathology";
import { spring } from "@/lib/motion";

/**
 * Put the stages of a mechanism in order. Drag a card (it lifts while held), or use its
 * up and down buttons from the keyboard or on a small screen.
 */
export function OrderCard({
  diseaseId,
  prompt,
  titles,
  shuffled,
  onAnswer,
  onNext,
  nextLabel = "Next question",
}: {
  diseaseId: string;
  prompt: string;
  titles: string[];
  shuffled: string[];
  onAnswer: (correct: boolean) => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const [order, setOrder] = useState(shuffled);
  const [checked, setChecked] = useState(false);
  const right = order.every((t, i) => t === titles[i]);
  const move = (i: number, by: number) => {
    const next = [...order];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setOrder(next);
  };

  return (
    <div className="rounded-card border border-line bg-ink-850/60 p-3.5">
      <p className="text-[13.5px] leading-snug text-slate-100">{prompt}</p>
      <p className="mb-2.5 mt-1 text-[12px] text-slate-400">Drag the cards, or use the arrows. First stage at the top.</p>
      <Reorder.Group axis="y" values={order} onReorder={checked ? () => {} : setOrder} as="ol" className="flex flex-col gap-1.5">
        {order.map((t, i) => (
          <Reorder.Item
            key={t}
            value={t}
            as="li"
            drag={checked ? false : "y"}
            whileDrag={{ scale: 1.03, boxShadow: "0 14px 34px rgba(0,0,0,0.5)", zIndex: 2 }}
            transition={spring.soft}
            className={`relative flex min-h-11 items-center gap-2 rounded-control border bg-ink-900 pl-2 pr-1 text-[13px] ${
              checked ? (t === titles[i] ? "border-success/50 text-emerald-100" : "border-error/50 text-rose-100") : "cursor-grab touch-none border-line-strong text-slate-200 active:cursor-grabbing"
            }`}
          >
            {checked ? t === titles[i] ? <CheckDraw size={14} label="In the right place" /> : <X size={14} aria-label="In the wrong place" /> : <GripVertical size={14} aria-hidden className="shrink-0 text-slate-500" />}
            <span className="tabular-nums text-slate-500">{i + 1}</span>
            <span className="min-w-0 flex-1 leading-snug">{t}</span>
            {!checked && (
              <span className="flex shrink-0">
                <button type="button" aria-label={`Move “${t}” up`} disabled={i === 0} onClick={() => move(i, -1)} className="grid h-9 w-8 place-items-center text-slate-400 hover:text-slate-50 disabled:opacity-25">
                  <ArrowUp size={14} />
                </button>
                <button type="button" aria-label={`Move “${t}” down`} disabled={i === order.length - 1} onClick={() => move(i, 1)} className="grid h-9 w-8 place-items-center text-slate-400 hover:text-slate-50 disabled:opacity-25">
                  <ArrowDown size={14} />
                </button>
              </span>
            )}
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <div role="status">
        {checked && (
          <div className="mt-3 text-[13px] leading-relaxed text-slate-300">
            <p>
              <span className={right ? "text-emerald-200" : "text-rose-200"}>{right ? "Correct order." : "Not quite. The order is:"}</span>
            </p>
            <ol className="mt-1.5 flex list-decimal flex-col gap-1 pl-5 marker:text-slate-500">
              {PATHOLOGY[diseaseId].stages.map((s) => (
                <li key={s.title}>
                  <b className="font-medium text-slate-100">{s.title}.</b> {s.text}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <div className="mt-3">
        {!checked ? (
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setChecked(true);
              onAnswer(right);
            }}
          >
            Check my order
          </Button>
        ) : (
          onNext && (
            <Button size="sm" variant="primary" onClick={onNext}>
              {nextLabel}
            </Button>
          )
        )}
      </div>
    </div>
  );
}
