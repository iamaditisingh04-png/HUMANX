/**
 * Pure gesture classification from MediaPipe's 21 hand landmarks (normalised image coords).
 * Landmark indices: 0 wrist · thumb 1–4 · index 5–8 · middle 9–12 · ring 13–16 · pinky 17–20.
 * Scale-invariant: distances are compared relative to the hand's own size.
 */
export type Gesture = "none" | "open_palm" | "pinch" | "fist" | "neutral" | "two_hands";

export interface Point {
  x: number;
  y: number;
  z?: number;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const FINGERS = [
  { mcp: 5, pip: 6, tip: 8 },
  { mcp: 9, pip: 10, tip: 12 },
  { mcp: 13, pip: 14, tip: 16 },
  { mcp: 17, pip: 18, tip: 20 },
];

export interface HandReading {
  gesture: Gesture;
  /** Palm centre, mirrored so it moves like the user's hand on screen (0..1). */
  palm: { x: number; y: number };
  /** Point between thumb and index tips (mirrored) — the selection cursor. */
  pointer: { x: number; y: number };
  /** Thumb–index distance divided by hand size; small = pinching. */
  pinchRatio: number;
}

/**
 * @param pinchThreshold ratio under which a pinch starts.
 * @param wasPinching hysteresis: a pinch ends only above threshold × 1.4, preventing flicker.
 */
export function readHand(lm: Point[], pinchThreshold: number, wasPinching: boolean): HandReading {
  const wrist = lm[0];
  const handSize = Math.max(dist(wrist, lm[9]), 1e-4); // wrist → middle-finger knuckle

  const extended = FINGERS.filter((f) => dist(wrist, lm[f.tip]) > dist(wrist, lm[f.pip]) * 1.12).length;
  const curled = FINGERS.filter((f) => dist(wrist, lm[f.tip]) < dist(wrist, lm[f.mcp]) * 1.15).length;

  const pinchRatio = dist(lm[4], lm[8]) / handSize;
  const indexForward = dist(wrist, lm[8]) > dist(wrist, lm[5]) * 1.2; // excludes a fist with the thumb over the index
  const pinching = indexForward && pinchRatio < (wasPinching ? pinchThreshold * 1.4 : pinchThreshold);

  let gesture: Gesture = "neutral";
  if (pinching) gesture = "pinch";
  else if (extended >= 4) gesture = "open_palm";
  else if (curled >= 4) gesture = "fist";

  const palmIds = [0, 5, 9, 13, 17];
  const px = palmIds.reduce((s, i) => s + lm[i].x, 0) / palmIds.length;
  const py = palmIds.reduce((s, i) => s + lm[i].y, 0) / palmIds.length;

  return {
    gesture,
    palm: { x: 1 - px, y: py },
    pointer: { x: 1 - (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 },
    pinchRatio,
  };
}

export const GESTURE_LABEL: Record<Gesture, string> = {
  none: "No hand",
  neutral: "Hand detected",
  open_palm: "Open palm · rotate",
  pinch: "Pinch · select / grab",
  fist: "Fist · paused",
  two_hands: "Two hands · zoom",
};
