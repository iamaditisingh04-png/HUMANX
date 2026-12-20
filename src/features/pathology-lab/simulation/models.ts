import type { SimulationId } from "@/data/pathology";

/**
 * Idealised teaching models. Pure functions of `s`, the "stage of change" from 0 (healthy) to 1.
 * The scenes draw from these same functions, so a readout always describes what is on screen.
 *
 * They illustrate direction and rough proportion only. They are not fitted to patients, are not
 * measurements, and the interface labels them that way. Assumption used for tubes: smooth, steady
 * flow in a rigid pipe (Poiseuille), where resistance rises with 1 / radius^4.
 */
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Smooth 0→1 ramp between a and b. */
export const ramp = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Radius and sideways offset of a channel at position t (0–1) along it. Healthy radius = 1. */
export interface Ring {
  r: number;
  c: number;
}

// ── Artery: plaque grows mostly on one side of a short segment
export const arteryLumen = (t: number, s: number): Ring => {
  const narrowing = 0.72 * s * Math.exp(-(((t - 0.5) / 0.15) ** 2));
  return { r: 1 - narrowing, c: narrowing * 0.85 };
};
/** A clot forms only at the last stage, when plaque breaks open. */
export const arteryClot = (s: number) => ramp(0.9, 1, s);
export function arteryFlow(s: number) {
  let resistance = 0;
  const n = 80;
  for (let i = 0; i < n; i++) resistance += 1 / arteryLumen((i + 0.5) / n, s).r ** 4;
  return (n / resistance) * (1 - arteryClot(s));
}

// ── Airway: swelling, then muscle tightening, then mucus, along the whole tube
export const airwayParts = (s: number) => ({ swelling: ramp(0.1, 0.5, s), tightening: ramp(0.42, 0.8, s), mucus: ramp(0.75, 1, s) });
export const airwayLumen = (s: number) => {
  const p = airwayParts(s);
  return 1 - 0.22 * p.swelling - 0.22 * p.tightening;
};
/** Radius left for air once mucus is counted. */
export const airwayOpen = (s: number) => airwayLumen(s) - 0.06 * airwayParts(s).mucus;

// ── Air sacs: five of the seven drawn sacs fill one after another
export const SAC_COUNT = 7;
export const sacFluid = (i: number, s: number) => (i < 5 ? clamp((s - (0.3 + i * 0.08)) / 0.25) : 0);
export const alveoliInflammation = (s: number) => ramp(0.12, 0.5, s);
export const alveoliOpen = (s: number) => Array.from({ length: SAC_COUNT }, (_, i) => 1 - sacFluid(i, s)).reduce((a, b) => a + b, 0) / SAC_COUNT;

// ── Liver: lobules shrink into uneven nodules as scar fills the space between them
const NODULE = [0.96, 1.08, 0.86, 1.05, 0.9, 1.1, 0.93];
export const lobuleScale = (i: number, s: number) => (1 - 0.26 * s) * (1 + (NODULE[i % NODULE.length] - 1) * s);
export const lobuleTissue = (s: number) => NODULE.reduce((a, _, i) => a + lobuleScale(i, s) ** 2, 0) / NODULE.length;
/** The central vein is pushed off centre as nodules form. */
export function veinOffset(i: number, s: number): [number, number] {
  const d = 0.34 * ramp(0.45, 1, s);
  const a = hash(i + 3) * Math.PI * 2;
  return [Math.cos(a) * d, Math.sin(a) * d];
}

// ── Kidney stone: grows in the renal pelvis, moves down, lodges in the ureter
export const URETER = 0.26;
export const stoneRadius = (s: number) => 0.24 * ramp(0.1, 0.55, s);
/** Position along the drawing: 0.3 = renal pelvis, 0.7 = ureter. */
export const stonePosition = (s: number) => 0.3 + 0.4 * ramp(0.55, 0.8, s);
const lodged = (s: number) => ramp(0.66, 0.8, s);
export const ureterOpen = (s: number) => 1 - (stoneRadius(s) / URETER) ** 2 * lodged(s);
export const backPressure = (s: number) => ramp(0.78, 1, s);
export const urinaryLumen = (t: number, s: number): Ring => {
  const pelvis = ramp(0, 0.12, t) * (1 - ramp(0.26, 0.48, t));
  const above = t < stonePosition(s) ? backPressure(s) : 0;
  return { r: URETER * (1 + 0.45 * above) + pelvis * 0.74 * (1 + 0.22 * above), c: 0 };
};

export interface Readout {
  label: string;
  value: number;
  suffix: string;
  note: string;
}

const pct = (v: number) => Math.round(v * 100);

export function readouts(sim: SimulationId, s: number): Readout[] {
  switch (sim) {
    case "artery":
      return [
        { label: "Channel open at the narrowest point", value: pct(arteryLumen(0.5, s).r ** 2 * (1 - arteryClot(s))), suffix: "%", note: "Area of the channel compared with the healthy drawing." },
        { label: "Blood flow at the same pressure", value: pct(arteryFlow(s)), suffix: "%", note: "Idealised steady flow through the drawn segment. Real arteries can widen and find detours." },
      ];
    case "airway":
      return [
        { label: "Airway still open", value: pct(airwayOpen(s) ** 2), suffix: "%", note: "Area of the passage compared with the healthy drawing." },
        { label: "Resistance to airflow", value: Math.round(1 / airwayOpen(s) ** 4), suffix: "× healthy", note: "Idealised smooth flow in one rigid tube. Lungs have many airways of different sizes." },
      ];
    case "alveoli":
      return [
        { label: "Surface still exchanging gas", value: pct(alveoliOpen(s)), suffix: "%", note: "Average of the seven drawn sacs, not a lung measurement." },
        { label: "Sacs holding fluid", value: Array.from({ length: SAC_COUNT }, (_, i) => sacFluid(i, s)).filter((f) => f > 0.02).length, suffix: ` of ${SAC_COUNT}`, note: "A real lung has hundreds of millions of sacs." },
      ];
    case "lobule":
      return [
        { label: "Working liver tissue", value: pct(lobuleTissue(s)), suffix: "%", note: "Area of the drawn lobules compared with the healthy drawing." },
        { label: "Space taken by scar", value: 100 - pct(lobuleTissue(s)), suffix: "%", note: "The rest of the drawn area. Not a clinical fibrosis score." },
      ];
    case "stone":
      return [
        { label: "Stone width compared with the ureter", value: pct(stoneRadius(s) / URETER), suffix: "%", note: "In this drawing. Real stones range from sand grains to much larger." },
        { label: "Ureter still open", value: pct(ureterOpen(s)), suffix: "%", note: "Area left for urine beside the stone." },
      ];
  }
}

/** Repeatable pseudo-random value in 0–1, so both sides of a comparison are laid out alike. */
export const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
