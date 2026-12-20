"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Route, Wind } from "lucide-react";
import { spring } from "@/lib/motion";
import { RANGES } from "../engine";
import { CIRCULATION_STEPS, MUSCLES, PATHWAYS, SIMS } from "../content";
import { simRuntime, useSimStore, type MuscleId, type SimId } from "../simStore";

const kicker = "font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500";

/** The five simulations. */
export function SimSelector() {
  const sim = useSimStore((s) => s.sim);
  const set = useSimStore((s) => s.set);
  return (
    <nav aria-label="Simulations">
      <p className={`${kicker} mb-2 px-1`}>Simulations</p>
      <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {SIMS.map((s) => {
          const active = s.id === sim;
          return (
            <li key={s.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={active}
                // On narrow screens the list scrolls sideways: keep the active simulation in view.
                ref={(el) => {
                  if (active && el) el.scrollIntoView({ block: "nearest", inline: "nearest" });
                }}
                onClick={() => set({ sim: s.id as SimId, followStep: null })}
                className={`group relative flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors ${
                  active ? "text-slate-50" : "text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hx-sim-active"
                    transition={spring.snap}
                    className="absolute inset-0 -z-0 rounded-control border border-white/[0.07] bg-white/[0.04]"
                    style={{ boxShadow: `inset 2px 0 0 ${s.accent}` }}
                  />
                )}
                <span className="relative font-mono text-[10.5px] tabular-nums" style={{ color: active ? s.accent : undefined }}>
                  {s.index}
                </span>
                <span className="relative flex min-w-0 flex-col">
                  <span className="text-[13px] leading-tight">{s.title}</span>
                  <span className="hidden truncate text-[11px] text-slate-500 lg:block">{s.short}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Per-simulation choices: circulation walkthrough, neural pathway, muscle, breathing mode. */
export function SubControls() {
  const s = useSimStore();
  if (s.sim === "circulation") return <FollowPathway />;
  if (s.sim === "neural")
    return (
      <Choice
        title="Pathway"
        items={PATHWAYS.map((p) => ({ id: p.id, title: p.title, sub: p.short }))}
        value={s.pathway}
        onChange={(id) => s.set({ pathway: id as typeof s.pathway })}
      />
    );
  if (s.sim === "muscle")
    return (
      <Choice
        title="Muscle"
        items={Object.values(MUSCLES).map((m) => ({ id: m.id, title: m.title, sub: m.innervation }))}
        value={s.muscle}
        onChange={(id) => s.set({ muscle: id as MuscleId })}
      />
    );
  if (s.sim === "breathing") return <BreathMode />;
  return null;
}

function Choice({ title, items, value, onChange }: { title: string; items: { id: string; title: string; sub: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label={title}>
      <p className={`${kicker} mb-2 px-1`}>{title}</p>
      <div className="flex flex-col gap-1">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            role="radio"
            aria-checked={value === it.id}
            onClick={() => onChange(it.id)}
            className={`rounded-control border px-3 py-2 text-left transition-colors ${
              value === it.id ? "border-[#9386d8]/40 bg-[#9386d8]/[0.07] text-slate-50" : "border-line text-slate-400 hover:border-line-strong hover:text-slate-200"
            }`}
          >
            <span className="block text-[12.5px]">{it.title}</span>
            <span className="block text-[11px] text-slate-500">{it.sub}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function FollowPathway() {
  const step = useSimStore((s) => s.followStep);
  const set = useSimStore((s) => s.set);
  const n = CIRCULATION_STEPS.length;
  const cur = step !== null ? CIRCULATION_STEPS[step] : null;
  return (
    <div>
      <p className={`${kicker} mb-2 px-1`}>Follow the pathway</p>
      {cur === null ? (
        <button
          type="button"
          onClick={() => set({ followStep: 0 })}
          className="flex w-full items-center gap-2 rounded-control border border-line px-3 py-2.5 text-left text-[12.5px] text-slate-200 transition-colors hover:border-line-strong"
        >
          <Route size={14} className="text-[#d2544c]" /> Step through the circuit
        </button>
      ) : (
        <div className="rounded-control border border-line bg-ink-950/50 p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[10.5px] tabular-nums text-slate-500">
              {step! + 1} / {n}
            </span>
            <span
              className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
                cur.blood === "oxy" ? "text-[#e48a82]" : cur.blood === "deoxy" ? "text-[#97a6ec]" : "text-slate-300"
              }`}
            >
              {cur.blood === "oxy" ? "Oxygenated" : cur.blood === "deoxy" ? "Deoxygenated" : "Exchange"}
            </span>
          </div>
          <p className="text-[13px] text-slate-50" aria-live="polite">
            {cur.title}
          </p>
          <p className="mt-1 text-[11.5px] leading-snug text-slate-400">{cur.text}</p>
          <div className="mt-3 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous step"
              onClick={() => set({ followStep: (step! - 1 + n) % n })}
              className="grid h-8 w-8 place-items-center rounded-control border border-line text-slate-300 hover:border-line-strong"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              aria-label="Next step"
              onClick={() => set({ followStep: (step! + 1) % n })}
              className="grid h-8 w-8 place-items-center rounded-control border border-line text-slate-300 hover:border-line-strong"
            >
              <ChevronRight size={14} />
            </button>
            <button type="button" onClick={() => set({ followStep: null })} className="ml-auto text-[11px] text-slate-500 hover:text-slate-300">
              Show whole circuit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function BreathMode() {
  const mode = useSimStore((s) => s.breathMode);
  const set = useSimStore((s) => s.set);
  const holding = useRef(false);
  const press = (on: boolean) => {
    holding.current = on;
    simRuntime.manualInhale = on;
  };
  useEffect(() => () => void (simRuntime.manualInhale = false), []);
  return (
    <div>
      <p className={`${kicker} mb-2 px-1`}>Breathing control</p>
      <div className="mb-2 flex rounded-control border border-line p-0.5" role="radiogroup" aria-label="Breathing control">
        {(["auto", "manual"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => {
              simRuntime.manualVolume = simRuntime.breath.volume;
              set({ breathMode: m });
            }}
            className={`flex-1 rounded-control px-2 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] ${mode === m ? "bg-white/[0.08] text-slate-50" : "text-slate-500 hover:text-slate-300"}`}
          >
            {m === "auto" ? "Automatic" : "Manual"}
          </button>
        ))}
      </div>
      {mode === "manual" && (
        <>
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              press(true);
            }}
            onPointerUp={() => press(false)}
            onPointerCancel={() => press(false)}
            onKeyDown={(e) => {
              if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                e.preventDefault();
                press(true);
              }
            }}
            onKeyUp={(e) => {
              if (e.key === " " || e.key === "Enter") press(false);
            }}
            onBlur={() => press(false)}
            className="flex w-full select-none items-center justify-center gap-2 rounded-control border border-[#65d6e8]/40 bg-[#65d6e8]/[0.08] px-3 py-3 text-[12.5px] text-slate-50 transition-colors active:bg-[#65d6e8]/20"
          >
            <Wind size={14} /> Hold to breathe in
          </button>
          <p className="mt-1.5 px-1 text-[11px] leading-snug text-slate-500">Hold the button (or Space) to contract the diaphragm; release to let the lungs recoil.</p>
        </>
      )}
    </div>
  );
}

function Slider({
  id,
  label,
  unit,
  value,
  range,
  onChange,
  note,
}: {
  id: string;
  label: string;
  unit: string;
  value: number;
  range: { min: number; max: number; step: number; normal: [number, number] };
  onChange: (v: number) => void;
  note: string;
}) {
  const pct = (v: number) => ((v - range.min) / (range.max - range.min)) * 100;
  const zone = value < range.normal[0] ? "below" : value > range.normal[1] ? "above" : "within";
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
          {label}
        </label>
        <span className="font-mono text-[11px] tabular-nums text-slate-200">
          {value} <span className="text-slate-500">{unit}</span>
        </span>
      </div>
      <div className="relative">
        <span
          className="pointer-events-none absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-emerald-300/15"
          style={{ left: `${pct(range.normal[0])}%`, width: `${pct(range.normal[1]) - pct(range.normal[0])}%` }}
          aria-hidden
        />
        <input
          id={id}
          type="range"
          min={range.min}
          max={range.max}
          step={range.step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-describedby={`${id}-note`}
          className="hx-range relative w-full"
        />
      </div>
      <p id={`${id}-note`} className="mt-1 text-[10.5px] leading-snug text-slate-500">
        {note}{" "}
        <span className={zone === "within" ? "text-emerald-200/70" : "text-amber-100/70"}>
          {zone === "within" ? "Within" : zone === "below" ? "Below" : "Above"} the typical resting adult range ({range.normal[0]}–{range.normal[1]}).
        </span>
      </p>
    </div>
  );
}

/** Play/pause, reset, speed and the parameters relevant to the active simulation. */
export function ControlDock() {
  const s = useSimStore();
  const showHeart = s.sim === "heartbeat" || s.sim === "circulation" || (s.sim === "neural" && s.pathway === "vagal");
  const showBreath = s.sim === "breathing" && s.breathMode === "auto";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={spring.snap}
          onClick={() => s.set({ running: !s.running })}
          aria-label={s.running ? "Pause simulation" : "Resume simulation"}
          className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-white/[0.06] text-slate-50 hover:bg-white/10"
        >
          {s.running ? <Pause size={15} /> : <Play size={15} className="translate-x-px" />}
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={spring.snap}
          onClick={() => s.reset()}
          aria-label="Reset simulation"
          title="Reset rates, speed and the simulation clock"
          className="grid h-9 w-9 place-items-center rounded-full border border-line text-slate-300 hover:border-line-strong hover:text-slate-100"
        >
          <RotateCcw size={14} />
        </motion.button>
        <div className="ml-2 flex rounded-control border border-line p-0.5" role="radiogroup" aria-label="Animation speed">
          {RANGES.speed.options.map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={s.speed === v}
              onClick={() => s.set({ speed: v })}
              className={`rounded-control px-2 py-1 font-mono text-[10.5px] tabular-nums ${s.speed === v ? "bg-white/[0.08] text-slate-50" : "text-slate-500 hover:text-slate-300"}`}
            >
              {v}×
            </button>
          ))}
        </div>
        <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-[0.16em] text-slate-600 sm:block">{s.running ? "Running" : "Paused"}</span>
      </div>
      <p className="-mt-2 text-[10.5px] leading-snug text-slate-500">
        Speed slows the whole animation for study; it does not change the simulated rates.
      </p>
      {showHeart && (
        <Slider
          id="hr"
          label="Simulated heart rate"
          unit="bpm"
          value={s.heartRate}
          range={RANGES.heartRate}
          onChange={(v) => s.set({ heartRate: v })}
          note="Higher rates shorten each cycle, mostly by cutting diastole (filling time)."
        />
      )}
      {showBreath && (
        <Slider
          id="br"
          label="Simulated breathing rate"
          unit="/min"
          value={s.breathRate}
          range={RANGES.breathRate}
          onChange={(v) => s.set({ breathRate: v })}
          note="Breaths per minute; each breath keeps a ≈ 1 : 2 inhale-to-exhale timing."
        />
      )}
    </div>
  );
}
