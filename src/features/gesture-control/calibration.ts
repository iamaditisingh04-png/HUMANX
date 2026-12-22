/** One measured frame: thumb–index distance relative to the hand's size, palm position, and whether the palm is open. */
export interface HandSample {
  pinch: number;
  x: number;
  open: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** The value a given share of the way through the sorted list, so a few bad frames don't matter. */
const at = (list: number[], share: number) => [...list].sort((a, b) => a - b)[Math.round((list.length - 1) * share)];

/** Frames needed for each step before it counts. */
export const MIN_SAMPLES = 20;

/**
 * Fits the pinch and turning settings to one person's hand.
 * The pinch starts a third of the way from their closed to their open distance, so it is easy to
 * make but does not fire by accident. Turning is scaled so their comfortable reach moves the body
 * as far as a full sweep would. Null when the two poses were too alike to tell apart.
 */
export function calibrate(open: HandSample[], pinched: HandSample[], sweep: HandSample[]): { pinchThreshold: number; rotateSensitivity: number } | null {
  if ([open, pinched, sweep].some((l) => l.length < MIN_SAMPLES)) return null;
  const wide = at(open.map((s) => s.pinch), 0.5);
  const closed = at(pinched.map((s) => s.pinch), 0.25);
  if (wide - closed < 0.15) return null;
  const xs = sweep.map((s) => s.x);
  const reach = at(xs, 0.95) - at(xs, 0.05);
  return {
    pinchThreshold: Math.round(clamp(closed + (wide - closed) / 3, 0.2, 0.5) * 100) / 100,
    rotateSensitivity: Math.round(clamp(0.75 / Math.max(reach, 0.15), 0.5, 3) * 10) / 10,
  };
}
