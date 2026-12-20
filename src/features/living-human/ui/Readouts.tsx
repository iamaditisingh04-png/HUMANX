"use client";

import { useEffect, useRef } from "react";
import { CARDIAC_PHASES, cardiacTiming } from "../engine";
import { simRuntime, useSimStore } from "../simStore";
import { MUSCLES, PATHWAYS } from "../content";

/** Runs `cb` every animation frame (for DOM readouts that must not re-render React). */
export function useRaf(cb: () => void) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => {
    let id = 0;
    const loop = () => {
      ref.current();
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

const label = "font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500";

function SimTag() {
  return (
    <span className="rounded-xs border border-amber-200/20 px-1.5 py-px font-mono text-[10px] uppercase tracking-[0.16em] text-amber-100/70">
      Simulated
    </span>
  );
}

/** Stylised ECG sweep drawn on a canvas from the simulation's ECG model. */
function EcgTrace() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const buf = useRef<{ t: number; v: number }[]>([]);
  const lastT = useRef(-1);
  useRaf(() => {
    const c = canvas.current;
    if (!c) return;
    const r = simRuntime;
    if (r.time < lastT.current) buf.current = [];
    if (r.time !== lastT.current) {
      buf.current.push({ t: r.time, v: r.cardiac.ecg });
      lastT.current = r.time;
    }
    const span = 3.2;
    while (buf.current.length && buf.current[0].t < r.time - span) buf.current.shift();
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== w * dpr) {
      c.width = w * dpr;
      c.height = h * dpr;
    }
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "rgba(148,163,184,0.08)";
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 12) {
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, h);
      g.stroke();
    }
    g.beginPath();
    buf.current.forEach((p, i) => {
      const x = w - ((r.time - p.t) / span) * w;
      const y = h * 0.72 - p.v * h * 0.58;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.strokeStyle = "#e7a19b";
    g.lineWidth = 1.4;
    g.shadowColor = "rgba(231,161,155,0.6)";
    g.shadowBlur = 6;
    g.stroke();
    g.shadowBlur = 0;
  });
  return <canvas ref={canvas} className="h-12 w-full" aria-hidden />;
}

/** Heart rate, current cardiac phase, systole/diastole and a beat indicator. */
export function HeartReadout({ compact = false }: { compact?: boolean }) {
  const bpm = useRef<HTMLSpanElement>(null);
  const phase = useRef<HTMLSpanElement>(null);
  const group = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const heartRate = useSimStore((s) => s.heartRate);
  const tm = cardiacTiming(heartRate);
  const widths = [tm.atrial, tm.ivc, tm.ejection, tm.ivr, tm.filling].map((d) => (d / tm.cycle) * 100);

  useRaf(() => {
    const c = simRuntime.cardiac;
    if (bpm.current) bpm.current.textContent = String(Math.round(simRuntime.effectiveHeartRate));
    const ph = CARDIAC_PHASES.find((p) => p.id === c.phase);
    if (phase.current && ph && phase.current.textContent !== ph.label) phase.current.textContent = ph.label;
    if (group.current) {
      const g = c.group === "systole" ? "Ventricular systole" : "Diastole";
      if (group.current.textContent !== g) {
        group.current.textContent = g;
        group.current.dataset.state = c.group;
      }
    }
    if (dot.current) {
      const k = Math.max(c.ventricles, c.atria * 0.5);
      dot.current.style.transform = `scale(${1 + k * 0.6})`;
      dot.current.style.opacity = String(0.45 + k * 0.55);
    }
    if (marker.current) marker.current.style.left = `${c.progress * 100}%`;
  });

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {!compact && (
        <div className="flex items-center gap-2">
          <span className={label}>Heart rate</span>
          <SimTag />
        </div>
      )}
      <div className="flex items-end gap-3">
        <span className="relative grid h-7 w-7 place-items-center" aria-hidden>
          <span ref={dot} className="h-3 w-3 rounded-full bg-[#e07b72] shadow-[0_0_14px_#e07b72]" />
        </span>
        <span className="font-display text-[34px] font-light leading-none tabular-nums text-slate-50" ref={bpm}>
          {heartRate}
        </span>
        <span className="pb-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">bpm</span>
        <span className="ml-auto flex flex-col items-end gap-0.5 pb-0.5 text-right">
          <span
            ref={group}
            data-state="diastole"
            className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-400 data-[state=systole]:text-[#f0b0a8]"
          />
          <span ref={phase} className="text-[12px] text-slate-200" />
        </span>
      </div>
      <EcgTrace />
      <div className={compact ? "hidden" : "relative"} aria-hidden>
        <div className="flex h-1.5 overflow-hidden rounded-full">
          {widths.map((w, i) => (
            <span
              key={i}
              style={{ width: `${w}%` }}
              className={i === 1 || i === 2 ? "bg-[#d48a86]/70" : i === 0 ? "bg-[#d48a86]/35" : "bg-slate-600/40"}
            />
          ))}
        </div>
        <span ref={marker} className="absolute -top-1 h-3.5 w-px bg-slate-100 shadow-[0_0_6px_white]" />
        <div className="mt-1 flex justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-slate-600">
          <span>Atrial</span>
          <span>Ventricular systole</span>
          <span>Diastole · filling</span>
        </div>
      </div>
    </div>
  );
}

/** Breathing rate, phase and relative lung volume. */
export function BreathReadout() {
  const phase = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const rate = useSimStore((s) => s.breathRate);
  const mode = useSimStore((s) => s.breathMode);
  useRaf(() => {
    const b = simRuntime.breath;
    const text = b.phase === "inhale" ? "Inhalation · diaphragm contracts" : "Exhalation · passive recoil";
    if (phase.current && phase.current.textContent !== text) phase.current.textContent = text;
    if (bar.current) bar.current.style.transform = `scaleX(${0.04 + b.volume * 0.96})`;
  });
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className={label}>Breathing</span>
        <SimTag />
      </div>
      <div className="flex items-end gap-2">
        <span className="font-display text-[34px] font-light leading-none tabular-nums text-slate-50">{mode === "manual" ? "—" : rate}</span>
        <span className="pb-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">{mode === "manual" ? "manual control" : "breaths / min"}</span>
      </div>
      <span ref={phase} className="text-[12px] text-slate-200" aria-live="off" />
      <div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-700/40">
          <span ref={bar} className="block h-full origin-left rounded-full bg-[#65d6e8]" />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-slate-600">
          <span>End of exhalation</span>
          <span>Relative lung volume</span>
          <span>+ tidal volume</span>
        </div>
      </div>
    </div>
  );
}

const NEURAL_STAGES = ["Impulse travelling", "Crossing a synapse", "Effector responds", "Resting"];

export function NeuralReadout() {
  const pathway = useSimStore((s) => s.pathway);
  const stage = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const p = PATHWAYS.find((x) => x.id === pathway)!;
  useRaf(() => {
    const s = simRuntime.signal;
    const text = s.head <= 1 ? NEURAL_STAGES[0] : s.response > 0.02 ? NEURAL_STAGES[2] : NEURAL_STAGES[3];
    if (stage.current && stage.current.textContent !== text) stage.current.textContent = text;
    if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, s.head)})`;
  });
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className={label}>Pathway</span>
        <SimTag />
      </div>
      <span className="text-[15px] text-slate-50">{p.title}</span>
      <span ref={stage} className="text-[12px] text-[#b9c2f2]" />
      <div className="h-1 overflow-hidden rounded-full bg-slate-700/40">
        <span ref={bar} className="block h-full origin-left bg-[#97e3f0]" />
      </div>
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-600">Slowed for viewing · real signals take milliseconds</span>
      {pathway === "vagal" && <HeartMini />}
    </div>
  );
}

function HeartMini() {
  const bpm = useRef<HTMLSpanElement>(null);
  useRaf(() => {
    if (bpm.current) bpm.current.textContent = `${Math.round(simRuntime.effectiveHeartRate)} bpm`;
  });
  return (
    <span className="text-[12px] text-slate-300">
      Simulated heart rate: <span ref={bpm} className="tabular-nums text-slate-50" />
    </span>
  );
}

const MUSCLE_PHASE: Record<string, string> = {
  rest: "Relaxed",
  contracting: "Contracting · cross-bridges cycling",
  contracted: "Contracted · Ca²⁺ and ATP present",
  relaxing: "Relaxing · Ca²⁺ pumped back",
};

export function MuscleReadout() {
  const muscle = useSimStore((s) => s.muscle);
  const phase = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  useRaf(() => {
    const m = simRuntime.muscle;
    const text = MUSCLE_PHASE[m.phase];
    if (phase.current && phase.current.textContent !== text) phase.current.textContent = text;
    if (bar.current) bar.current.style.transform = `scaleX(${0.02 + m.activation * 0.98})`;
    if (pct.current) pct.current.textContent = `${Math.round(m.activation * 100)}%`;
  });
  const info = MUSCLES[muscle];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className={label}>Activation</span>
        <SimTag />
      </div>
      <div className="flex items-end gap-2">
        <span className="font-display text-[34px] font-light leading-none tabular-nums text-slate-50" ref={pct}>
          0%
        </span>
        <span className="pb-1 text-[12px] text-slate-300">{info.title}</span>
      </div>
      <span ref={phase} className="text-[12px] text-[#efc98a]" />
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-700/40">
        <span ref={bar} className="block h-full origin-left bg-[#e0b46c]" />
      </div>
      <span className="text-[11px] leading-snug text-slate-500">
        {info.joint}: {info.action}
      </span>
    </div>
  );
}

export function CirculationLegend() {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
      <span className={label}>Blood</span>
      <SimTag />
      <span className="flex items-center gap-1.5 text-[12px] text-slate-200">
        <span className="h-2 w-2 rounded-full bg-[#d2544c] shadow-[0_0_8px_#d2544c]" /> Oxygenated
      </span>
      <span className="flex items-center gap-1.5 text-[12px] text-slate-200">
        <span className="h-2 w-2 rounded-full bg-[#5f74d4] shadow-[0_0_8px_#5f74d4]" /> Deoxygenated
      </span>
      <span className="w-full text-[10.5px] leading-snug text-slate-500">
        Blue is a diagram convention (deoxygenated blood is dark red). Flow surges with each ejection; speed is not to scale.
      </span>
    </div>
  );
}
