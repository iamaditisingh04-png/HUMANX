"use client";

import { create } from "zustand";
import { breathState, cardiacState, manualBreathStep, muscleState, RANGES, signalState, type BreathState, type CardiacState, type MuscleState, type SignalState } from "./engine";

export type SimId = "heartbeat" | "circulation" | "breathing" | "neural" | "muscle";
export type PathwayId = "motor" | "sensory" | "reflex" | "vagal";
export type MuscleId = "biceps" | "quadriceps";
export type Level = "beginner" | "advanced";

/** Settings the UI changes (React state). Per-frame values live in `simRuntime` instead. */
interface SimSettings {
  sim: SimId;
  running: boolean;
  speed: number;
  heartRate: number;
  breathRate: number;
  breathMode: "auto" | "manual";
  pathway: PathwayId;
  muscle: MuscleId;
  level: Level;
  /** Circulation: index of the highlighted step when following the pathway (null = free flow). */
  followStep: number | null;
  /** Bumped by Reset so the runtime clears its clock. */
  resetNonce: number;
  set: (patch: Partial<Omit<SimSettings, "set" | "reset">>) => void;
  reset: () => void;
}

const DEFAULTS = {
  running: true,
  speed: RANGES.speed.default,
  heartRate: RANGES.heartRate.default,
  breathRate: RANGES.breathRate.default,
  breathMode: "auto" as const,
  followStep: null,
};

export const useSimStore = create<SimSettings>((set) => ({
  sim: "heartbeat",
  pathway: "motor",
  muscle: "biceps",
  level: "beginner",
  resetNonce: 0,
  ...DEFAULTS,
  set: (patch) => set(patch),
  reset: () => set((s) => ({ ...DEFAULTS, resetNonce: s.resetNonce + 1 })),
}));

/**
 * Mutable per-frame simulation state, advanced by <SimDriver/> inside the canvas and read by
 * the 3D layers and the HUD without React re-renders. Each process keeps its own clock so a
 * rate change doesn't make the cycle jump.
 */
export const simRuntime = {
  time: 0,
  /** Beats and breaths elapsed (fractional), so changing a rate never makes the cycle jump. */
  beats: 0,
  breaths: 0,
  manualInhale: false,
  manualVolume: 0,
  effectiveHeartRate: RANGES.heartRate.default as number,
  /** 0..1 flash when the neural impulse crosses a synapse (set by the 3D neural layer). */
  synapsePulse: 0,
  cardiac: cardiacState(0, RANGES.heartRate.default) as CardiacState,
  breath: breathState(0, RANGES.breathRate.default) as BreathState,
  signal: signalState(0) as SignalState,
  muscle: muscleState(0) as MuscleState,
};

/** Advance all models by `dt` seconds of simulated time. */
export function stepSimulation(dt: number) {
  const s = useSimStore.getState();
  const r = simRuntime;
  r.time += dt;
  r.signal = signalState(r.time);
  r.muscle = muscleState(r.time);
  // Vagal pathway demo: acetylcholine at the SA node briefly slows the rate (simplified: up to −18 %).
  const vagal = s.sim === "neural" && s.pathway === "vagal" ? r.signal.response : 0;
  r.effectiveHeartRate = s.heartRate * (1 - 0.18 * vagal);
  // Advance each process in its own cycle units: a rate change keeps the current phase.
  r.beats += (dt * r.effectiveHeartRate) / 60;
  r.cardiac = cardiacState((r.beats * 60) / r.effectiveHeartRate, r.effectiveHeartRate);
  if (s.breathMode === "manual") {
    r.manualVolume = manualBreathStep(r.manualVolume, r.manualInhale, dt);
    r.breath = { phase: r.manualInhale ? "inhale" : "exhale", volume: r.manualVolume, breath: r.breath.breath, cycleSeconds: 0 };
  } else {
    r.breaths += (dt * s.breathRate) / 60;
    r.breath = breathState((r.breaths * 60) / s.breathRate, s.breathRate);
    r.manualVolume = r.breath.volume;
  }
}

export function resetRuntime() {
  Object.assign(simRuntime, { time: 0, beats: 0, breaths: 0, manualInhale: false, manualVolume: 0 });
  stepSimulation(0);
}
