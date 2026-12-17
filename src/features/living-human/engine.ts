/**
 * Living Human simulation models — pure functions of simulated time, no rendering.
 *
 * These are simplified EDUCATIONAL models of textbook resting physiology (OpenStax
 * Anatomy & Physiology 2e, ch. 19 and 22). They produce plausible proportions and ordering
 * of events, not measurements: nothing here is computed from a patient or a sensor.
 */

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const bump = (x: number) => Math.sin(Math.PI * clamp01(x)); // 0 → 1 → 0
const gauss = (x: number, mu: number, sigma: number) => Math.exp(-((x - mu) ** 2) / (2 * sigma * sigma));

// ---------------------------------------------------------------- cardiac cycle

export type CardiacPhase = "atrial-systole" | "isovolumetric-contraction" | "ventricular-ejection" | "isovolumetric-relaxation" | "ventricular-filling";

export const CARDIAC_PHASES: { id: CardiacPhase; label: string; group: "systole" | "diastole"; short: string }[] = [
  { id: "atrial-systole", label: "Atrial systole", group: "diastole", short: "Atria contract and top up the ventricles." },
  { id: "isovolumetric-contraction", label: "Isovolumetric contraction", group: "systole", short: "Ventricles tense; all four valves are closed." },
  { id: "ventricular-ejection", label: "Ventricular ejection", group: "systole", short: "Semilunar valves open; blood leaves the heart." },
  { id: "isovolumetric-relaxation", label: "Isovolumetric relaxation", group: "diastole", short: "Ventricles relax; all valves closed again." },
  { id: "ventricular-filling", label: "Ventricular filling", group: "diastole", short: "AV valves open; blood flows passively into the ventricles." },
];

export interface CardiacState {
  phase: CardiacPhase;
  /** Ventricular systole vs diastole (atrial systole belongs to late ventricular diastole). */
  group: "systole" | "diastole";
  /** 0..1 position in the current beat. */
  progress: number;
  /** Contraction amounts 0..1. */
  atria: number;
  ventricles: number;
  /** 0..1 outflow from the ventricles (drives the flow particles). */
  ejection: number;
  /** Stylised ECG value, roughly −0.3..1. */
  ecg: number;
  beat: number;
  cycleSeconds: number;
}

/**
 * Phase timing for a heart rate. At 75 bpm (0.8 s cycle) ventricular systole is ≈0.3 s and
 * diastole ≈0.5 s; as the rate rises, systole shortens a little and diastole a lot. Systolic
 * durations are scaled by √(cycle / 0.8 s), a common simplification (cf. Bazett's QT correction).
 */
export function cardiacTiming(bpm: number) {
  const cycle = 60 / bpm;
  const k = Math.sqrt(cycle / 0.8);
  const atrial = Math.min(0.1 * k, cycle * 0.16);
  const ivc = 0.05 * k;
  const ejection = 0.25 * k;
  const ivr = 0.08 * k;
  const filling = Math.max(0.02, cycle - atrial - ivc - ejection - ivr);
  return { cycle, atrial, ivc, ejection, ivr, filling };
}

export function cardiacState(t: number, bpm: number): CardiacState {
  const tm = cardiacTiming(bpm);
  const beat = Math.floor(t / tm.cycle);
  const s = t - beat * tm.cycle; // seconds into this beat, starting with atrial systole (P wave)
  const a0 = 0;
  const v0 = tm.atrial;
  const e0 = v0 + tm.ivc;
  const r0 = e0 + tm.ejection;
  const f0 = r0 + tm.ivr;

  let phase: CardiacPhase = "ventricular-filling";
  if (s < v0) phase = "atrial-systole";
  else if (s < e0) phase = "isovolumetric-contraction";
  else if (s < r0) phase = "ventricular-ejection";
  else if (s < f0) phase = "isovolumetric-relaxation";

  const atria = bump((s - a0) / tm.atrial);
  // Ventricles tighten through contraction + ejection, then relax during isovolumetric relaxation.
  const ventricles = s < v0 ? 0 : s < r0 ? smooth((s - v0) / (tm.ivc + tm.ejection * 0.6)) : 1 - smooth((s - r0) / (tm.ivr + 0.06));
  const ejection = phase === "ventricular-ejection" ? bump((s - e0) / tm.ejection) : 0;

  // Stylised ECG: P wave during atrial depolarisation, QRS at the start of ventricular systole, T wave late in systole.
  const ecg =
    0.12 * gauss(s, tm.atrial * 0.35, 0.025) -
    0.08 * gauss(s, v0 - 0.012, 0.006) +
    1.0 * gauss(s, v0 + 0.002, 0.009) -
    0.22 * gauss(s, v0 + 0.022, 0.008) +
    0.26 * gauss(s, r0 - 0.04, 0.045);

  const group = phase === "isovolumetric-contraction" || phase === "ventricular-ejection" ? "systole" : "diastole";
  return { phase, group, progress: s / tm.cycle, atria, ventricles: clamp01(ventricles), ejection, ecg, beat, cycleSeconds: tm.cycle };
}

// ---------------------------------------------------------------- breathing

export interface BreathState {
  phase: "inhale" | "exhale";
  /** 0 (end of quiet expiration) … 1 (end of quiet inspiration). */
  volume: number;
  breath: number;
  cycleSeconds: number;
}

/** Quiet breathing with an inspiration : expiration ratio of about 1 : 2. */
export function breathState(t: number, perMinute: number): BreathState {
  const cycle = 60 / perMinute;
  const breath = Math.floor(t / cycle);
  const s = (t - breath * cycle) / cycle;
  const inFrac = 1 / 3;
  if (s < inFrac) return { phase: "inhale", volume: smooth(s / inFrac), breath, cycleSeconds: cycle };
  // Expiration is passive: fast at first, then tailing off.
  const e = (s - inFrac) / (1 - inFrac);
  return { phase: "exhale", volume: Math.pow(1 - clamp01(e), 1.8), breath, cycleSeconds: cycle };
}

/** Manual breathing: volume eases towards 1 while the user holds "inhale", back to 0 otherwise. */
export function manualBreathStep(volume: number, inhaling: boolean, dt: number): number {
  const target = inhaling ? 1 : 0;
  const rate = inhaling ? 0.9 : 0.55; // passive expiration is slower to finish
  return volume + (target - volume) * (1 - Math.exp(-dt * rate * 3));
}

// ---------------------------------------------------------------- neural signal

export interface SignalState {
  /** 0..1 position of the impulse along the pathway (slowed down for visibility). */
  head: number;
  /** 0..1 strength of the effector response at the end (muscle twitch glow, slowed heart). */
  response: number;
  cycle: number;
}

/** One impulse every `period` seconds; travel takes `travel` seconds; the response follows. */
export function signalState(t: number, travel = 1.6, period = 3.2): SignalState {
  const cycle = Math.floor(t / period);
  const s = t - cycle * period;
  const head = clamp01(s / travel);
  const response = s < travel ? 0 : bump((s - travel) / 0.9);
  return { head: s < travel ? head : 1.2, response, cycle };
}

// ---------------------------------------------------------------- muscle activation

export interface MuscleState {
  phase: "rest" | "contracting" | "contracted" | "relaxing";
  /** 0..1 activation (fraction of the cycle's peak). */
  activation: number;
}

/** A slow 4-second demonstration cycle: contract 0.6 s, hold 1.2 s, relax 0.8 s, rest. */
export function muscleState(t: number, period = 4): MuscleState {
  const s = t % period;
  if (s < 0.6) return { phase: "contracting", activation: smooth(s / 0.6) };
  if (s < 1.8) return { phase: "contracted", activation: 1 };
  if (s < 2.6) return { phase: "relaxing", activation: 1 - smooth((s - 1.8) / 0.8) };
  return { phase: "rest", activation: 0 };
}

// ---------------------------------------------------------------- parameter ranges

export const RANGES = {
  heartRate: { min: 40, max: 180, step: 1, default: 72, normal: [60, 100] as [number, number] },
  breathRate: { min: 6, max: 30, step: 1, default: 14, normal: [12, 18] as [number, number] },
  speed: { options: [0.25, 0.5, 1] as const, default: 1 },
};
