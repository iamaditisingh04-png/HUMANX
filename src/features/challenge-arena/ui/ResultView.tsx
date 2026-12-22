"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, BookmarkCheck, BookmarkPlus, Box, ListChecks, Minus, RotateCw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Expandable } from "@/components/ui/Expandable";
import { ProgressBar } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { Pills } from "@/components/ui/Pills";
import { toast } from "@/components/ui/toast";
import { SYSTEM_BY_ID } from "@/data/systems";
import { getTopic, topicHref, type TopicKey } from "@/data/topics";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { useLearningStore } from "@/features/learning/learningStore";
import { revealItem, stagger } from "@/lib/motion";
import { useArenaStore } from "../arenaStore";
import { askAbout } from "../askAbout";
import { getQuestion } from "../bank/all";
import { answerText, givenText, STAGE_PASS, type Setup } from "../engine";
import type { Answer, Attempt } from "../record";
import { levelFor } from "../scoring";
import { suggest, toRevise } from "../stats";
import { NewBadges } from "./Badges";
import { clockText, levelLabel, runTitle } from "./RunView";

const linkButton = "inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong px-2.5 text-[12px] text-slate-200 transition-colors hover:border-accent/50 hover:text-slate-50";

export const againSetup = (a: Attempt): Setup => ({ mode: a.mode, difficulty: a.difficulty, category: a.category, system: a.system, stage: a.stage, topic: a.mode === "focus" ? getQuestion(a.answers[0]?.q)?.topic ?? null : null });

/** "Explore", "quiz me" and "save to my topics" for one topic to revise. */
function ReviseRow({ topic, misses }: { topic: TopicKey; misses: number }) {
  const t = getTopic(topic)!;
  const href = topicHref(t);
  const planned = useLearningStore((s) => s.plan.includes(topic));
  return (
    <li className="flex flex-col gap-2 py-3.5">
      <div>
        <p className="text-[14px] text-slate-100">{t.title}</p>
        <p className="text-[12.5px] text-slate-400">{misses === 1 ? "1 question missed" : `${misses} questions missed`}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {href && (
          <Link href={href} className={linkButton}>
            <Box size={13} aria-hidden /> {t.kind === "simulation" ? "Watch it" : t.kind === "disease" ? "Open the condition" : "Explore in 3D"}
          </Link>
        )}
        <Button
          size="sm"
          variant="ai"
          icon={Sparkles}
          onClick={() => {
            useTutorStore.getState().setQuiz(topic);
            useTutorStore.getState().setOpen(true);
          }}
        >
          More questions
        </Button>
        <Button
          size="sm"
          icon={planned ? BookmarkCheck : BookmarkPlus}
          onClick={() => {
            useLearningStore.getState().togglePlan(topic);
            toast(planned ? `${t.title} removed from your study topics` : `${t.title} added to your study topics`);
          }}
        >
          {planned ? "In your topics" : "Study later"}
        </Button>
      </div>
    </li>
  );
}

function ReviewRow({ a, n }: { a: Answer; n: number }) {
  const q = getQuestion(a.q);
  if (!q) return null;
  return (
    <li className="flex gap-3 py-4">
      <span className="mt-0.5 w-4 shrink-0">{a.ok === null ? <Minus size={15} aria-label="Skipped" className="text-slate-500" /> : a.ok ? <CheckDraw size={15} label="Right" /> : <X size={15} aria-label="Wrong" className="text-error" />}</span>
      <div className="min-w-0 flex-1 text-[13.5px] leading-relaxed">
        {q.scene && <p className="mb-1 text-slate-400">{q.scene}</p>}
        <p className="text-slate-100">
          {n}. {q.q}
        </p>
        {a.ok === null ? (
          <p className="mt-1 text-slate-400">Skipped, because the 3D model could not be shown.</p>
        ) : (
          <>
            {!a.ok && <p className="mt-1.5 text-rose-200">Your answer: {givenText(q, a.given)}</p>}
            <p className="mt-0.5 text-emerald-200">Right answer: {answerText(q)}</p>
            <p className="mt-1.5 text-slate-300">{q.explain}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px]">
              <a href={q.source.url} target="_blank" rel="noreferrer" className="text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-accent">
                {q.source.label}
              </a>
              <button type="button" onClick={() => askAbout({ id: q.id, given: a.given }, a.ok ? "Why is my answer right?" : "Why was my answer wrong?")} className="min-h-8 text-violet-bright hover:text-slate-50">
                {a.ok ? "Explain more" : "Ask why"}
              </button>
              <button type="button" onClick={() => askAbout({ id: q.id, given: a.given }, "Explain this question more simply")} className="min-h-8 text-violet-bright hover:text-slate-50">
                Explain it simply
              </button>
            </div>
          </>
        )}
      </div>
    </li>
  );
}

/** `fresh` right after playing: reveals play and the next step is offered. Off when opened from the history. */
export function ResultView({ attempt: a, fresh, onStart, onBack }: { attempt: Attempt; fresh: boolean; onStart: (s: Setup) => void; onBack: () => void }) {
  const record = useArenaStore();
  const level = levelFor(record.xp);
  const wrong = a.answers.filter((x) => x.ok === false).map((x) => x.q);
  const [show, setShow] = useState<"missed" | "all">(wrong.length ? "missed" : "all");
  const revise = toRevise(a);
  const next = suggest(record, a);
  const review: Setup = { mode: "review", difficulty: null, ids: wrong };
  const passed = a.mode === "mastery" && a.right >= STAGE_PASS;
  const answersXp = a.xp - a.bonuses.reduce((n, b) => n + b.xp, 0);

  const step = {
    review: { text: "Go over the questions you missed while they are fresh.", label: "Start a revision round", setup: review },
    harder: { text: "You did well at this level. Try the next one up.", label: `Play at ${a.difficulty === "beginner" ? "intermediate" : "advanced"} level`, setup: { ...againSetup(a), difficulty: a.difficulty === "beginner" ? "intermediate" : "advanced" } as Setup },
    explorer: { text: "Put the names to the body.", label: "Play Anatomy Explorer", setup: { mode: "explorer", difficulty: a.difficulty } as Setup },
    stage: next.kind === "stage" ? { text: passed ? "The next stage is open." : `Get ${STAGE_PASS} of 5 right to open the next stage.`, label: passed ? `Start stage ${next.stage + 1}` : "Try this stage again", setup: { mode: "mastery", difficulty: null, system: next.system, stage: passed ? next.stage : a.stage } as Setup } : null,
    system: next.kind === "system" ? { text: `Build up the ${SYSTEM_BY_ID[next.system].name.toLowerCase()} system.`, label: "Open its mastery stage", setup: { mode: "mastery", difficulty: null, system: next.system, stage: Math.min(2, record.stages[next.system] ?? 0) } as Setup } : null,
  }[next.kind]!;

  return (
    <motion.section aria-label="Result" variants={stagger(0.07)} initial={fresh ? "hidden" : false} animate="show" className="flex flex-col gap-8 p-4 sm:p-6">
      <motion.header variants={revealItem}>
        <p className="text-[13px] text-slate-400">
          {runTitle(a)}
          {a.mode === "quick" || a.mode === "timed" || a.mode === "explorer" ? `, ${levelLabel(a.difficulty).toLowerCase()}` : ""}
        </p>
        <h1 className="mt-2 flex items-baseline gap-3 font-display text-medical">
          <Odometer value={a.right} className="text-[64px] font-light leading-none" />
          <span className="text-[20px] text-slate-300">of {a.total} right</span>
        </h1>
        {a.mode === "mastery" && <p className={`mt-2 flex items-center gap-2 text-[14px] ${passed ? "text-emerald-200" : "text-slate-300"}`}>{passed ? <><CheckDraw size={16} /> Stage {a.stage + 1} passed</> : `You need ${STAGE_PASS} right to pass this stage.`}</p>}
        {a.best && <p className="mt-2 flex items-center gap-2 text-[14px] text-emerald-200"><CheckDraw size={16} /> Your best result in this mode and level</p>}
      </motion.header>

      <motion.dl variants={revealItem} className="grid grid-cols-3 gap-4">
        {[
          { label: "Accuracy", value: <Odometer value={(a.right / a.total) * 100} suffix="%" /> },
          { label: "Time on questions", value: clockText(a.ms) },
          { label: "XP earned", value: <Odometer value={a.xp} /> },
        ].map((x) => (
          <div key={x.label}>
            <dt className="text-[12.5px] text-slate-400">{x.label}</dt>
            <dd className="mt-1 font-display text-[24px] tabular-nums text-medical">{x.value}</dd>
          </div>
        ))}
      </motion.dl>

      <motion.div variants={revealItem}>
        <p className="text-[13px] leading-relaxed text-slate-300">
          {answersXp} XP from answers{a.bonuses.map((b) => `, ${b.xp} for “${b.label.toLowerCase()}”`).join("")}.
        </p>
        {fresh && (
          <>
            <div className="mt-3 flex items-baseline justify-between text-[13px] text-slate-400">
              <span>Level {level.level}</span>
              <span className="tabular-nums">
                {level.into} of {level.needed} XP
              </span>
            </div>
            <ProgressBar value={level.into} max={level.needed} label={`Progress to level ${level.level + 1}`} className="mt-1.5" />
          </>
        )}
      </motion.div>

      {a.badges.length > 0 && (
        <motion.div variants={revealItem}>
          <NewBadges ids={a.badges} />
        </motion.div>
      )}

      <motion.div variants={revealItem} className="flex flex-col gap-3">
        {fresh && <p className="text-[14px] text-slate-200">{step.text}</p>}
        <div className="flex flex-wrap gap-2">
          {fresh && (
            <Button variant="primary" size="lg" magnetic onClick={() => onStart(step.setup)}>
              {step.label}
            </Button>
          )}
          {wrong.length > 0 && (!fresh || next.kind !== "review") && (
            <Button size="lg" icon={ListChecks} onClick={() => onStart(review)}>
              Retry the {wrong.length === 1 ? "question" : `${wrong.length} questions`} you missed
            </Button>
          )}
          {a.mode !== "review" && (a.mode !== "daily" || fresh) && (
            <Button size="lg" icon={RotateCw} onClick={() => onStart(a.mode === "daily" ? { mode: "review", difficulty: null, ids: a.answers.map((x) => x.q) } : againSetup(a))}>
              {a.mode === "daily" ? "Practise these again" : "Play again with other questions"}
            </Button>
          )}
          <Button size="lg" variant="ghost" icon={ArrowLeft} onClick={onBack}>
            Back to the arena
          </Button>
        </div>
      </motion.div>

      {revise.length > 0 && (
        <motion.section variants={revealItem} aria-labelledby="hx-revise">
          <h2 id="hx-revise" className="font-display text-[19px] text-medical">
            Topics to revise
          </h2>
          <ul className="mt-1 divide-y divide-line">
            {revise.map((r) => (
              <ReviseRow key={r.key} topic={r.key} misses={r.misses} />
            ))}
          </ul>
        </motion.section>
      )}

      <motion.div variants={revealItem}>
        <Expandable title="Review your answers" hint={`${a.answers.length} questions`}>
          {wrong.length > 0 && wrong.length < a.answers.length && (
            <Pills label="Answers to show" value={show} onChange={setShow} items={[{ key: "missed", label: `Missed (${wrong.length})` }, { key: "all", label: `All (${a.answers.length})` }]} className="max-w-64" />
          )}
          <ol className="divide-y divide-line">{a.answers.map((x, i) => (show === "all" || x.ok === false) && <ReviewRow key={x.q} a={x} n={i + 1} />)}</ol>
        </Expandable>
      </motion.div>
    </motion.section>
  );
}
