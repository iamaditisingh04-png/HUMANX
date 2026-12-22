import { ORGANS } from "@/data/organs";
import { baseOf, ORGAN_BASES } from "@/data/topics";
import { SYSTEMS } from "@/data/systems";
import type { SystemId } from "@/types/anatomy";

/** Systems the loaded model can show, each with its structures (one entry per pair). */
export function systemsIn(loaded: string[]): { id: SystemId; name: string; color: string; summary: string; bases: string[]; ids: string[] }[] {
  return SYSTEMS.flatMap(({ id, name, color, summary }) => {
    const ids = loaded.filter((x) => ORGANS[x]?.system === id);
    return ids.length ? [{ id, name, color, summary, ids, bases: [...new Set(ids.map(baseOf))] }] : [];
  });
}
/** Systems with nothing to show, so the interface can say so. */
export const systemsMissing = (loaded: string[]) => SYSTEMS.filter((s) => !loaded.some((x) => ORGANS[x]?.system === s.id)).map((s) => s.name.toLowerCase());

/** The member of a pair to go to: the left one, which faces the viewer's right. */
export const memberOf = (base: string, loaded: string[]) => loaded.find((id) => baseOf(id) === base) ?? null;

export const totalBases = (loaded: string[]) => ORGAN_BASES.filter((b) => loaded.some((id) => baseOf(id) === b)).length;

/** Pairs worth comparing, where the structures' own descriptions name a real difference. */
export const PAIRS: { a: string; b: string; label: string }[] = [
  { a: "lung_right", b: "lung_left", label: "Right and left lung" },
  { a: "kidney_right", b: "kidney_left", label: "Right and left kidney" },
  { a: "humerus_left", b: "femur_left", label: "Arm bone and thigh bone" },
  { a: "small_intestine", b: "large_intestine", label: "Small and large intestine" },
  { a: "forearm_bones_left", b: "tibia_fibula_left", label: "Forearm and lower leg" },
  { a: "trachea", b: "esophagus", label: "Windpipe and oesophagus" },
  { a: "biceps_brachii_left", b: "quadriceps_left", label: "Biceps and quadriceps" },
];

export interface LabelBox {
  /** Where the structure is on screen, and how far away. */
  x: number;
  y: number;
  depth: number;
  width: number;
  /** Side the label was on last frame; it only switches when clearly past the middle. */
  side: -1 | 1;
}
export interface PlacedLabel {
  side: -1 | 1;
  /** Edge of the text nearest the structure. */
  x: number;
  y: number;
  /** 1 nearest … 0 farthest. */
  near: number;
}

const GAP = 28;
const REACH = 64;

/**
 * Places labels either side of the body so that none overlap: each sits beside its structure,
 * pushed apart vertically where they would collide, and always inside the view.
 */
export function placeLabels(boxes: LabelBox[], width: number, height: number): PlacedLabel[] {
  const mid = width / 2;
  const depths = boxes.map((b) => b.depth);
  const lo = Math.min(...depths);
  const span = Math.max(Math.max(...depths) - lo, 1e-6);
  const out = boxes.map((b): PlacedLabel => {
    const side = Math.abs(b.x - mid) < 24 ? b.side : b.x < mid ? -1 : 1;
    const edge = b.x + side * REACH;
    return { side, x: side > 0 ? Math.min(edge, width - b.width - 8) : Math.max(edge, b.width + 8), y: b.y, near: span < 0.02 ? 1 : 1 - (b.depth - lo) / span };
  });
  for (const side of [-1, 1] as const) {
    const col = out.filter((p) => p.side === side).sort((a, b) => a.y - b.y);
    const top = GAP;
    const bottom = height - GAP;
    col.forEach((p, i) => (p.y = Math.max(p.y, i ? col[i - 1].y + GAP : top)));
    // If that ran off the bottom, push back up from there.
    for (let i = col.length - 1; i >= 0; i--) col[i].y = Math.min(col[i].y, i === col.length - 1 ? bottom : col[i + 1].y - GAP);
  }
  return out;
}
