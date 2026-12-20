"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { FlaskConical, Pause, Play, RotateCcw, Wind } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { Odometer } from "@/components/ui/motion/numbers";
import { PATHOLOGY, type MechanismStage, type SimulationId } from "@/data/pathology";
import { ease, prefersReducedMotion } from "@/lib/motion";
import { useLabStore } from "../labStore";
import { readouts } from "../simulation/models";
import { SPECS } from "../simulation/specs";

const MechanismCanvas = dynamic(() => import("../scene/MechanismCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-[13px] text-slate-400" role="status">
      <div className="w-56">
        Preparing the drawing
        <div className="hx-skeleton mt-3 h-px w-full" />
      </div>
    </div>
  ),
});

/** The drawing itself, opened over the body with a circular wipe. */
export function MechanismView({ sim }: { sim: SimulationId }) {
  const still = prefersReducedMotion();
  return (
    <motion.div
      className="absolute inset-0 bg-ink-900"
      initial={still ? { opacity: 0 } : { clipPath: "circle(0% at 20% 8%)" }}
      animate={still ? { opacity: 1 } : { clipPath: "circle(150% at 20% 8%)" }}
      exit={{ opacity: 0 }}
      transition={{ duration: still ? 0.15 : 0.8, ease: ease.inOut }}
    >
      <ErrorBoundary
        fallback={() => (
          <div role="alert" className="grid h-full place-items-center p-6 text-center text-[13px] leading-relaxed text-slate-300">
            <p className="max-w-sm">The drawing could not start on this device. Every stage is still described in words under Learn, How it develops. Closing other 3D tabs and reloading the page may help.</p>
          </div>
        )}
      >
        <MechanismCanvas sim={sim} />
      </ErrorBoundary>
    </motion.div>
  );
}

/** Index of the stage the slider has reached, or -1 before the first change. */
export const stageIndex = (stages: MechanismStage[], at: number) => stages.reduce((found, s, i) => (at >= s.at - 0.02 ? i : found), -1);

const PLAY_SECONDS = 14;

/** Stage slider, play, flow and reset, with the current stage in words and the model's readouts. */
export function MechanismControls({ diseaseId, sim }: { diseaseId: string; sim: SimulationId }) {
  const { mode, stage, playing, flow, annotation, quiz } = useLabStore();
  const { setStage, setPlaying, setFlow, resetView } = useLabStore.getState();
  const { stages } = PATHOLOGY[diseaseId];
  const spec = SPECS[sim];
  const shown = mode === "healthy" ? 0 : stage;
  const index = mode === "healthy" ? -1 : stageIndex(stages, stage);
  const note = spec.annotations.find((a) => a.id === annotation);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const s = useLabStore.getState();
      const next = s.stage + Math.min(0.1, (now - last) / 1000) / PLAY_SECONDS;
      last = now;
      s.setStage(Math.min(1, next));
      if (next >= 1) s.setPlaying(false);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  if (quiz)
    return (
      <div className="border-t border-line bg-ink-900 px-4 py-3 text-[13px] text-slate-300">
        Names, numbers and controls are hidden while you answer. You can still turn the drawing.
      </div>
    );

  return (
    <div className="border-t border-line bg-ink-900 px-4 pb-3 pt-3" role="group" aria-label={`${spec.title}: controls`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button size="sm" variant="primary" icon={playing ? Pause : Play} onClick={() => setPlaying(!playing)}>
          {playing ? "Pause" : stage >= 0.995 ? "Play again" : "Play stages"}
        </Button>
        <label className="flex min-w-[200px] flex-1 items-center gap-3 text-[12.5px] font-medium text-slate-300">
          Stage of change
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(shown * 100)}
            aria-valuetext={index < 0 ? "Healthy" : stages[index].title}
            onChange={(e) => {
              setPlaying(false);
              setStage(Number(e.target.value) / 100);
            }}
            className="hx-range min-w-0 flex-1"
          />
        </label>
        <Button size="sm" variant="ghost" icon={Wind} onClick={() => setFlow(!flow)}>
          {flow ? "Stop flow" : "Start flow"}
        </Button>
        <Button size="sm" variant="ghost" icon={RotateCcw} onClick={resetView}>
          Reset view
        </Button>
      </div>

      <div className="mt-2.5 flex gap-1.5" role="group" aria-label="Jump to a stage">
        {stages.map((s, i) => (
          <button
            key={s.title}
            type="button"
            aria-pressed={i === index}
            title={s.title}
            onClick={() => {
              setPlaying(false);
              setStage(s.at);
            }}
            className={`min-h-8 min-w-0 flex-1 truncate rounded-control border px-2 text-[12px] transition-colors ${
              i === index ? "border-accent-strong/60 bg-accent-soft text-slate-50" : "border-line text-slate-400 hover:border-line-strong hover:text-slate-100"
            }`}
          >
            <span className="tabular-nums">{i + 1}</span>
            <span className="hidden sm:inline">. {s.title}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-h-[62px]" aria-live={playing ? "off" : "polite"}>
          <p className="text-[13.5px] font-medium text-slate-50">{note ? note.label : index < 0 ? "Healthy" : stages[index].title}</p>
          <p className="measure mt-0.5 text-[13px] leading-relaxed text-slate-300">
            {note
              ? mode === "compare"
                ? `Healthy: ${note.healthy} Changed: ${note.affected}`
                : mode === "healthy"
                  ? note.healthy
                  : note.affected
              : index < 0
                ? spec.describes
                : stages[index].text}
          </p>
        </div>
        <dl className="flex gap-5">
          {readouts(sim, shown).map((r) => (
            <div key={r.label} className="w-[128px]" title={r.note}>
              <dd className="font-display text-[20px] text-medical">
                <Odometer value={r.value} suffix={r.suffix} />
              </dd>
              <dt className="mt-0.5 text-[11.5px] leading-snug text-slate-400">{r.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <p className="mt-2.5 flex items-start gap-2 text-[11.5px] leading-snug text-slate-500">
        <FlaskConical size={13} aria-hidden className="mt-px shrink-0 text-warning" />
        <span>
          <b className="font-medium text-amber-100/90">Educational simulation.</b> Schematic and not to scale. {spec.simplified} Numbers come from an idealised model, not from patients.
        </span>
      </p>
    </div>
  );
}
