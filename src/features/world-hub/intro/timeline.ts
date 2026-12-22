/**
 * The opening sequence as a pure function of time, so it can be tested, skipped (blend to the
 * last frame) and replayed without any hidden state. Times are seconds from the start of
 * playback. The last frame is exactly the World Hub at rest.
 */

export const INTRO_TOTAL = 29;
/** Without the anatomy (placeholder, failed load): the words only. */
export const TITLE_TOTAL = 8;
/** Reduced motion: one still card. */
export const STILL_TOTAL = 3.2;

export type IntroMode = "full" | "title" | "still";
export const totalFor = (mode: IntroMode) => (mode === "full" ? INTRO_TOTAL : mode === "title" ? TITLE_TOTAL : STILL_TOTAL);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
/** 0 before a, 1 after b, smooth in between. */
export const ramp = (t: number, a: number, b: number) => smooth(clamp01((t - a) / (b - a)));

/** Smooth steps through [time, value] keys (flat before the first and after the last). */
export function keys(t: number, k: readonly (readonly [number, number])[]): number {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ramp(t, k[i - 1][0], k[i][0]);
  }
  return k[k.length - 1][1];
}

export type Vec3 = readonly [number, number, number];
/** Camera stops: time, position, point looked at. Interpolated as one smooth curve. */
export const SHOTS: readonly { t: number; pos: Vec3; look: Vec3 }[] = [
  { t: 0, pos: [0.34, 1.38, 1.22], look: [0.02, 1.3, 0] }, // the dark, close on the chest
  { t: 3.8, pos: [0.28, 1.36, 1.55], look: [0.02, 1.29, 0] },
  { t: 7, pos: [0, 1.12, 4.35], look: [0, 0.95, 0] }, // the whole figure, for the scan
  { t: 9.6, pos: [0.15, 1.02, 4.25], look: [0, 0.93, 0] },
  { t: 12.4, pos: [1.25, 1.1, 3.75], look: [0, 1.0, 0] }, // round the skeleton
  { t: 15.2, pos: [1.2, 1.3, 2.55], look: [0, 1.18, 0] }, // in on the chest: heart, then lungs
  { t: 17.8, pos: [0.35, 1.36, 2.4], look: [0, 1.22, 0] },
  { t: 20.6, pos: [-1.15, 1.1, 3.8], look: [0, 0.98, 0] }, // brain to fingertips
  { t: 23.2, pos: [0, 1.06, 3.0], look: [0, 1.0, 0] }, // the push-in
  { t: 27, pos: [0, 1.02, 3.45], look: [0, 0.96, 0] },
  { t: INTRO_TOTAL, pos: [0, 0.98, 4.5], look: [0, 0.9, 0] }, // the hub's own framing
];

/** Opacity of each group of structures (multiplies the model's own opacity). */
export interface Reveal {
  skin: number;
  skeleton: number;
  heart: number;
  vessels: number; // the rest of the cardiovascular system (aorta)
  lungs: number;
  nervous: number;
  rest: number; // muscles, digestive, urinary, endocrine…
}

export interface IntroFrame {
  reveal: Reveal;
  /** Height of the scanning band in metres, or null when off. */
  scan: number | null;
  /** Scales the front lights and the environment (rim lights stay). */
  key: number;
  rim: number;
  particles: number;
  /** Faint glow of the beating heart in the dark. */
  heartGlow: number;
  /** 0–1: how much the lungs breathe and the heart beats. */
  motion: number;
  /** Schematic blood flow and nerve signals. */
  flow: number;
  signals: number;
}

const dim = (on: number, offAt: number, backAt: number, to = 0.42) => (t: number) =>
  keys(t, [
    [on, 0],
    [on + 1.6, 1],
    [offAt, 1],
    [offAt + 1.2, to],
    [backAt, to],
    [backAt + 1.6, 1],
  ]);
const skeleton = dim(9.2, 12.2, 20.6, 0.34);
const vessels = dim(12.2, 17.6, 20.6, 0.5);
const lungs = dim(15.2, 17.6, 20.6, 0.45);

export function introAt(t: number): IntroFrame {
  return {
    reveal: {
      skin: keys(t, [[3.6, 0], [5.8, 1], [9.4, 1], [10.8, 0.25], [20.6, 0.25], [22.4, 1]]),
      skeleton: skeleton(t),
      heart: Math.max(0.55 * ramp(t, 0.4, 2.6), vessels(t)),
      vessels: vessels(t),
      lungs: lungs(t),
      nervous: ramp(t, 17.6, 19.2),
      rest: ramp(t, 20.6, 22.8),
    },
    scan: t > 6.2 && t < 9.6 ? 1.86 - 1.92 * ramp(t, 6.3, 9.4) : null,
    key: keys(t, [[0, 0.12], [3.6, 0.12], [5.8, 0.18], [9.4, 0.25], [10.8, 1], [23, 1], [24, 0.62], [26.6, 0.62], [INTRO_TOTAL, 1]]),
    rim: keys(t, [[0, 0.4], [3.6, 0.4], [5.8, 1.6], [10.8, 1], [INTRO_TOTAL, 1]]),
    particles: keys(t, [[0, 0], [2.2, 0.55], [9.4, 0.55], [12, 0.8], [INTRO_TOTAL, 1]]),
    heartGlow: keys(t, [[0.4, 0], [2.4, 1], [5.8, 1], [7.4, 0.35], [12.2, 0.35], [13.6, 0]]),
    motion: keys(t, [[0, 0.7], [12, 0.7], [13.4, 1], [26, 1], [28.6, 0]]),
    flow: keys(t, [[12.6, 0], [13.8, 1], [20.6, 1], [22, 0]]),
    signals: keys(t, [[18, 0], [19.2, 1], [21.8, 1], [23, 0]]),
  };
}

/** The words: opacity of each piece of text at time t, per mode. */
export interface IntroText {
  line: number;
  caption: { text: string; opacity: number } | null;
  /** Per-letter reveal of HUMANX, 0–1 each. */
  letters: number[];
  /** Position of the light sweep across the title, 0–1 (outside = none). */
  sweep: number;
  tagline: number;
  /** Opacity of the dark cover over the hub. */
  cover: number;
  /** The whole overlay (fades out at the end). */
  overlay: number;
}

export const LINE = "Within every human lies an entire universe.";
export const TITLE = "HUMANX";
export const TAGLINE = "EXPLORE. UNDERSTAND. EXPERIENCE.";

const CAPTIONS: readonly { from: number; to: number; text: string }[] = [
  { from: 9.8, to: 12.4, text: "The skeleton" },
  { from: 12.8, to: 15.2, text: "Heart and circulation · vessels drawn schematically" },
  { from: 15.6, to: 17.8, text: "The lungs" },
  { from: 18.4, to: 20.8, text: "Brain, spinal cord and nerve pathways · pathways drawn schematically" },
];

function title(t: number, at: number) {
  return {
    letters: TITLE.split("").map((_, i) => ramp(t, at + i * 0.13, at + i * 0.13 + 0.7)),
    sweep: (t - (at + 1.2)) / 1.3,
    tagline: ramp(t, at + 1.6, at + 2.6),
  };
}

export function textAt(mode: IntroMode, t: number): IntroText {
  if (mode === "still") {
    const o = keys(t, [[0, 1], [STILL_TOTAL - 0.8, 1], [STILL_TOTAL, 0]]);
    return { line: 0, caption: null, letters: TITLE.split("").map(() => 1), sweep: -1, tagline: 1, cover: o, overlay: o };
  }
  if (mode === "title") {
    const end = keys(t, [[TITLE_TOTAL - 1.4, 1], [TITLE_TOTAL, 0]]);
    return {
      line: ramp(t, 0.3, 1.2) * (1 - ramp(t, 2.6, 3.3)),
      caption: null,
      ...title(t, 3.4),
      cover: end,
      overlay: end,
    };
  }
  const c = CAPTIONS.find((x) => t >= x.from - 0.1 && t <= x.to + 0.1);
  const end = 1 - ramp(t, 27.2, 28.6);
  return {
    line: ramp(t, 1.6, 2.7) * (1 - ramp(t, 4.6, 5.8)),
    caption: c ? { text: c.text, opacity: ramp(t, c.from, c.from + 0.6) * (1 - ramp(t, c.to - 0.6, c.to)) } : null,
    ...title(t, 23.2),
    // The scene itself is the backdrop: the cover lifts as playback begins, and returns as a
    // light veil behind the title.
    cover: Math.max(1 - ramp(t, 0.1, 1.1), keys(t, [[22.8, 0], [23.8, 0.5], [26.8, 0.5], [28.2, 0]])),
    overlay: end,
  };
}
