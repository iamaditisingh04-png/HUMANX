"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Box, Layers, Play, Stethoscope, Timer, Zap, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { ProgressBar } from "@/components/ui/feedback";
import { DepthCarousel } from "@/components/ui/motion/DepthCarousel";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { Pills } from "@/components/ui/Pills";
import { SYSTEM_BY_ID } from "@/data/systems";
import { membersOfBase } from "@/data/topics";
import { ORGANS } from "@/data/organs";
import { revealItem, stagger } from "@/lib/motion";
import type { SystemId } from "@/types/anatomy";
import { useArenaStore } from "../arenaStore";
import { BANK } from "../bank/all";
import { dayKey, MODES, poolFor, STAGE_PASS, type Setup } from "../engine";
import { levelFor } from "../scoring";
import { ARENA_SYSTEMS, streak } from "../stats";
import { CATEGORIES, DIFFICULTIES, type Category, type Difficulty } from "../types";
import { runTitle } from "./RunView";

type Playable = "quick" | "explorer" | "timed" | "mastery" | "clinical";
const ORDER: Playable[] = ["explorer", "quick", "mastery", "timed", "clinical"];
const ICON: Record<Playable, LucideIcon> = { explorer: Box, quick: Zap, mastery: Layers, timed: Timer, clinical: Stethoscope };

const inModel = (s: SystemId) => Object.values(ORGANS).filter((o) => o.system === s && o.id !== "spinal_cord").map((o) => o.id);
const PREVIEW: Record<Playable, (system: SystemId) => string[]> = {
  quick: () => [],
  timed: () => [],
  explorer: () => ["lung", "heart", "kidney", "femur"].flatMap(membersOfBase),
  clinical: () => ["lung", "liver", "stomach"].flatMap(membersOfBase),
  mastery: (s) => inModel(s),
};

/** Three dots: stages passed. */
function Stages({ done }: { done: number }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`${done} of 3 stages passed`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`h-2 w-2 rounded-full ${i < done ? "bg-accent-strong" : "border border-slate-600"}`} />
      ))}
    </span>
  );
}

export function Hub({ onStart, onResume, onPreview, onOpenAttempt }: { onStart: (s: Setup) => void; onResume: () => void; onPreview: (ids: string[]) => void; onOpenAttempt: (id: string) => void }) {
  const s = useArenaStore();
  const [mode, setMode] = useState<Playable>("explorer");
  const [difficulty, setDifficulty] = useState<Difficulty | "mixed">("beginner");
  const [subject, setSubject] = useState<Category | "any">("any");
  const [system, setSystem] = useState<SystemId>("cardiovascular");
  const now = new Date();
  const today = dayKey(now);
  const level = levelFor(s.xp);
  const days = streak(s.days, now);
  const run = s.run;

  const reached = s.stages[system] ?? 0;
  // Once all three are passed, the last one can be played again.
  const stage = Math.min(2, reached);
  // There are no beginner cases: reasoning about disease starts at the intermediate level.
  const level3 = mode === "clinical" && difficulty === "beginner" ? "mixed" : difficulty;
  const setup: Setup = {
    mode,
    difficulty: level3 === "mixed" ? null : level3,
    category: mode === "quick" && subject !== "any" ? subject : null,
    system: mode === "mastery" ? system : null,
    stage: mode === "mastery" ? stage : 0,
  };
  const pool = poolFor(setup).length;

  const begin = async (next: Setup) => {
    if (run && !(await confirmAction({ title: "Start a new challenge?", body: `Your unfinished ${runTitle(run)} will end. XP from its answers stays.`, confirm: "Start the new one", cancel: "Keep the unfinished one" }))) return;
    onStart(next);
  };
  const choose = (m: Playable, sys = system) => {
    setMode(m);
    onPreview(PREVIEW[m](sys));
  };

  const daily = s.daily[today];
  const dailyOpen = run?.mode === "daily" && run.day === today;
  const dailyAttempt = [...s.attempts].reverse().find((a) => a.mode === "daily" && dayKey(new Date(a.at)) === today);

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col gap-9">
      <motion.section variants={revealItem} aria-label="Your level" className="flex items-end gap-6">
        <div>
          <p className="text-[13px] text-slate-400">Level</p>
          <Odometer value={level.level} className="font-display text-[52px] font-light leading-none text-medical" />
        </div>
        <div className="flex-1 pb-1.5">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="text-slate-200">
              <Odometer value={s.xp} /> XP
            </span>
            <span className="text-slate-400">{level.needed - level.into} to the next level</span>
          </div>
          <ProgressBar value={level.into} max={level.needed} label={`Progress to level ${level.level + 1}`} className="mt-2" />
          <p className="mt-2 text-[12.5px] text-slate-400">{days > 1 ? `${days} days in a row` : days === 1 ? "1 day in your streak" : "Finish a challenge to start a daily streak"}</p>
        </div>
      </motion.section>

      {run && (
        <motion.section variants={revealItem} aria-label="Unfinished challenge" className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-accent-soft p-4">
          <div>
            <p className="text-[14.5px] text-medical">{runTitle(run)}</p>
            <p className="mt-0.5 text-[13px] text-slate-300">
              {run.mode === "timed" ? `${run.answers.length} answered` : `${run.answers.length} of ${run.ids.length} answered`}. Continue where you left off.
            </p>
          </div>
          <Button variant="primary" icon={Play} magnetic onClick={onResume}>
            Continue
          </Button>
        </motion.section>
      )}

      <motion.section variants={revealItem} aria-labelledby="hx-modes">
        <h2 id="hx-modes" className="mb-4 font-display text-[20px] text-medical">
          Choose a challenge
        </h2>
        <DepthCarousel
          items={ORDER}
          keyOf={(m) => m}
          label="Challenge modes"
          cardWidth={290}
          onChange={(i) => choose(ORDER[i])}
          render={(m) => {
            const Icon = ICON[m];
            return (
              <div className="flex h-[196px] select-none flex-col rounded-card bg-ink-850 p-5">
                <div className="flex items-center justify-between">
                  <Icon size={20} strokeWidth={1.5} aria-hidden className="text-accent" />
                  <span className="text-[12.5px] text-slate-400">{MODES[m].length}</span>
                </div>
                <h3 className="mt-4 font-display text-[21px] text-medical">{MODES[m].title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-300">{MODES[m].about}</p>
              </div>
            );
          }}
        />

        <div className="mt-6 flex flex-col gap-4">
          {mode === "mastery" ? (
            <div role="radiogroup" aria-label="Body system" className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
              {ARENA_SYSTEMS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={k === system}
                  onClick={() => {
                    setSystem(k);
                    choose("mastery", k);
                  }}
                  className={`flex min-h-11 items-center justify-between gap-3 rounded-control px-3 text-left text-[13.5px] transition-colors ${k === system ? "bg-accent-soft text-medical shadow-[inset_0_0_0_1px_rgba(56,191,199,0.45)]" : "text-slate-300 hover:bg-white/[0.04] hover:text-slate-50"}`}
                >
                  {SYSTEM_BY_ID[k].name}
                  <Stages done={s.stages[k] ?? 0} />
                </button>
              ))}
            </div>
          ) : (
            <div>
              <Pills
                label="Difficulty"
                value={level3}
                onChange={setDifficulty}
                items={[...DIFFICULTIES.map((d) => ({ key: d.key as Difficulty | "mixed", label: d.label, title: d.about, disabled: mode === "clinical" && d.key === "beginner" })), { key: "mixed" as const, label: "Mixed" }]}
              />
              <p className="mt-2 text-[12.5px] text-slate-400">{mode === "clinical" ? "Cases start at the intermediate level." : (DIFFICULTIES.find((d) => d.key === level3)?.about ?? "Questions from all three levels")}</p>
            </div>
          )}
          {mode === "quick" && (
            <div>
              <p className="mb-2 text-[13px] text-slate-300">Subject</p>
              <Pills wrap label="Subject" value={subject} onChange={setSubject} items={[{ key: "any" as Category | "any", label: "Any subject" }, ...CATEGORIES.map((c) => ({ key: c.key as Category | "any", label: c.label, title: c.about, disabled: poolFor({ mode: "quick", difficulty: setup.difficulty, category: c.key }).length === 0 }))]} />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="primary" size="lg" magnetic iconEnd={ArrowRight} disabledReason={pool ? undefined : "There are no questions for this subject at this level. Choose another level."} onClick={() => void begin(setup)}>
              {mode === "mastery" ? (reached >= 3 ? "Play stage 3 again" : `Start stage ${stage + 1}`) : `Start ${MODES[mode].title}`}
            </Button>
            {pool > 0 && (
              <p className="text-[12.5px] text-slate-400">
                {mode === "mastery" ? `${DIFFICULTIES[stage].label} questions. ${STAGE_PASS} of 5 right to pass.` : pool < MODES[mode].size ? `${pool} questions available` : `Drawn from ${pool} questions`}
              </p>
            )}
          </div>
          {mode === "mastery" && system === "nervous" && <p className="text-[12.5px] text-slate-400">The 3D model has only part of the brain, so this system uses written questions only.</p>}
          {mode === "mastery" && system === "reproductive" && <p className="text-[12.5px] text-slate-400">This system covers both bodies. HUMANX opens the female or the male model when a question needs it.</p>}
        </div>
      </motion.section>

      <motion.section variants={revealItem} aria-labelledby="hx-daily" className="border-t border-line pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 id="hx-daily" className="flex items-center gap-2 font-display text-[20px] text-medical">
              Daily Challenge {daily && <CheckDraw size={17} label="Finished today" />}
            </h2>
            <p className="mt-1 text-[13px] text-slate-300">{daily ? `Finished today: ${daily.right} of ${daily.total} right.` : MODES.daily.about}</p>
          </div>
          {daily ? (
            dailyAttempt && <Button onClick={() => onOpenAttempt(dailyAttempt.id)}>See your result</Button>
          ) : dailyOpen ? (
            <Button icon={Play} onClick={onResume}>
              Continue
            </Button>
          ) : (
            <Button onClick={() => void begin({ mode: "daily", difficulty: null })}>Play today’s six</Button>
          )}
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">The date picks six of the same {BANK.length} questions used everywhere in the arena. None are written daily, so some will come back.</p>
      </motion.section>
    </motion.div>
  );
}
