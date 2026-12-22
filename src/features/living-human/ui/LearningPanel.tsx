"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Check, ExternalLink, FlaskConical, X } from "lucide-react";
import { ease } from "@/lib/motion";
import { SIM_BY_ID, type Quiz } from "../content";
import { useSimStore, type Level, type SimId } from "../simStore";
import { track } from "@/features/progress/recorder";
import { AlveolusSchematic, SarcomereSchematic, SynapseSchematic } from "./Schematics";

/** The lesson's questions. Answering all of them is what completes the simulation in your progress. */
function KnowledgeCheck({ sim, level, quiz }: { sim: SimId; level: Level; quiz: Quiz[] }) {
  const [results, setResults] = useState<(boolean | undefined)[]>([]);
  const pick = (i: number) => (correct: boolean) => {
    track({ kind: "answered", ref: `living:${sim}:${level}:${i}`, correct, world: "living" });
    const next = Object.assign([...results], { [i]: correct });
    setResults(next);
    if (quiz.every((_, j) => next[j] !== undefined)) track({ kind: "simulation_completed", ref: sim, score: next.filter(Boolean).length / quiz.length, world: "living" });
  };
  return (
    <ol className="flex flex-col gap-2">
      {quiz.map((q, i) => (
        <QuizItem key={q.q} quiz={q} n={i + 1} onPick={pick(i)} />
      ))}
    </ol>
  );
}

const h = "mb-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500";

function QuizItem({ quiz, n, onPick }: { quiz: Quiz; n: number; onPick: (correct: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const done = picked !== null;
  return (
    <li className="rounded-control border border-line bg-ink-950/50 p-3">
      <p className="mb-2 text-[12.5px] text-slate-200">
        <span className="mr-1.5 font-mono text-[10.5px] text-slate-500">Q{n}</span>
        {quiz.q}
      </p>
      <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={`Question ${n}`}>
        {quiz.options.map((o, i) => {
          const correct = i === quiz.answer;
          const state = !done ? "idle" : correct ? "correct" : picked === i ? "wrong" : "idle";
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={picked === i}
              disabled={done}
              onClick={() => {
                if (done) return;
                setPicked(i);
                onPick(i === quiz.answer);
              }}
              className={`flex items-center gap-2 rounded-control border px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                state === "correct"
                  ? "border-emerald-300/40 bg-emerald-300/10 text-emerald-100"
                  : state === "wrong"
                    ? "border-rose-300/40 bg-rose-300/10 text-rose-100"
                    : "border-line text-slate-300 enabled:hover:border-line-strong enabled:hover:text-slate-100"
              }`}
            >
              {state === "correct" ? <Check size={12} /> : state === "wrong" ? <X size={12} /> : <span className="h-3 w-3 rounded-full border border-slate-600" />}
              {o}
            </button>
          );
        })}
      </div>
      <AnimatePresence>
        {done && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            transition={{ duration: 0.3, ease: ease.out }}
            className="mt-2 overflow-hidden text-[11.5px] leading-snug text-slate-400"
            role="status"
          >
            {picked === quiz.answer ? "Correct. " : "Not quite. "}
            {quiz.explain}
          </motion.p>
        )}
      </AnimatePresence>
    </li>
  );
}

/** Learning mode: beginner/advanced lesson, structures, terms, knowledge check, model notes and sources. */
export function LearningPanel() {
  const sim = useSimStore((s) => s.sim);
  const level = useSimStore((s) => s.level);
  const set = useSimStore((s) => s.set);
  const c = SIM_BY_ID[sim];
  const lesson = c[level];

  return (
    <div className="flex flex-col gap-6 p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-400">
          <BookOpen size={13} /> Learning mode
        </span>
        <div className="relative flex rounded-control border border-line p-0.5" role="radiogroup" aria-label="Explanation level">
          {(["beginner", "advanced"] as Level[]).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={level === l}
              onClick={() => set({ level: l })}
              className={`relative z-10 rounded-control px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
                level === l ? "text-slate-50" : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {level === l && <motion.span layoutId="hx-level" className="absolute inset-0 -z-10 rounded-control bg-white/[0.08]" />}
              {l}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${sim}-${level}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.35, ease: ease.out }}
          className="flex flex-col gap-6"
        >
          {sim === "breathing" && <AlveolusSchematic />}
          {sim === "neural" && <SynapseSchematic />}
          {sim === "muscle" && <SarcomereSchematic />}

          <section>
            <h3 className={h}>What is happening?</h3>
            <p className="text-[13px] leading-relaxed text-slate-200">{lesson.what}</p>
          </section>

          <section>
            <h3 className={h}>Structures involved</h3>
            <ul className="flex flex-col gap-1.5">
              {c.structures.map((s) => (
                <li key={s.name} className="flex items-start gap-2 text-[12px] leading-snug">
                  <span
                    className={`mt-0.5 shrink-0 rounded-xs border px-1 py-px font-mono text-[10px] uppercase tracking-[0.12em] ${
                      s.inModel ? "border-cyan-200/25 text-cyan-100/70" : "border-amber-200/25 text-amber-100/70"
                    }`}
                    title={s.inModel ? "Present as a mesh in the 3D model" : "Not in the model; shown schematically or described"}
                  >
                    {s.inModel ? "Model" : "Schematic"}
                  </span>
                  <span>
                    <span className="text-slate-100">{s.name}</span> <span className="text-slate-400">— {s.role}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className={h}>How does it work?</h3>
            <ol className="flex flex-col gap-2">
              {lesson.how.map((step, i) => (
                <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-slate-300">
                  <span className="mt-0.5 font-mono text-[10.5px] tabular-nums text-slate-600">{String(i + 1).padStart(2, "0")}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h3 className={h}>Why is it important?</h3>
            <p className="text-[12.5px] leading-relaxed text-slate-300">{lesson.why}</p>
          </section>

          <section>
            <h3 className={h}>Key terms</h3>
            <dl className="grid gap-1.5">
              {lesson.terms.map((t) => (
                <div key={t.term} className="text-[12px] leading-snug">
                  <dt className="inline text-slate-100">{t.term}: </dt>
                  <dd className="inline text-slate-400">{t.def}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h3 className={h}>Knowledge check</h3>
            <KnowledgeCheck key={`${sim}-${level}`} sim={sim} level={level} quiz={lesson.quiz} />
          </section>
        </motion.div>
      </AnimatePresence>

      <section className="rounded-control border border-amber-200/15 bg-amber-200/[0.03] p-3">
        <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-amber-100/70">
          <FlaskConical size={12} /> About this simulation
        </h3>
        <ul className="flex flex-col gap-1.5 text-[11.5px] leading-snug text-slate-400">
          {c.model.map((m) => (
            <li key={m}>{m}</li>
          ))}
          <li className="text-slate-300">Educational visualization only: simulated values, not patient measurements or diagnostic readings.</li>
        </ul>
      </section>

      <section>
        <h3 className={h}>Sources</h3>
        <ul className="flex flex-col gap-1">
          {c.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer" className="group flex items-start gap-1.5 text-[11.5px] leading-snug text-slate-400 hover:text-slate-200">
                <ExternalLink size={11} className="mt-0.5 shrink-0 text-slate-600 group-hover:text-slate-300" />
                <span>
                  {s.title} <span className="text-slate-600">— {s.publisher}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
