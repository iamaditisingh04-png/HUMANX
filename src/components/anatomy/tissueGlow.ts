import * as THREE from "three";
import type { Intersection } from "three";

/**
 * Extra emissive glow per structure, set by guided experiences (e.g. Living Human muscle
 * activation). AnatomyModel applies it after its own selection/highlight styling each frame,
 * taking whichever is brighter. Callers must delete their entries when they unmount.
 */
export const tissueGlow = new Map<string, { color: THREE.Color; intensity: number }>();

/**
 * Global styling knobs for guided experiences. `highlightEmissive` scales the cyan glow of
 * highlighted structures (1 = default); Living Human lowers it so tissue keeps its colour
 * while it moves. Callers restore the default on unmount.
 */
export const tissueStyle: {
  highlightEmissive: number;
  /** A band of light at one height across the whole body (the opening sequence). Null = off. */
  scan: { y: number; min: number; max: number } | null;
} = { highlightEmissive: 1, scan: null };

/**
 * Dissection Lab overrides. While `active`, each structure's opacity is multiplied by its entry
 * in `alpha` (0 = removed, fades out and stops being pickable), selecting a structure no longer
 * ghosts its neighbours, and `accept` can reject ray hits (e.g. on the cut-away side of a section).
 * Inactive everywhere else, so other pages render exactly as before.
 */
export const dissectionStage: {
  active: boolean;
  alpha: Map<string, number>;
  accept: ((hit: Intersection) => boolean) | null;
  /** Structure under a ray hit on the section face itself, if the hit is on one. */
  faceId: ((hit: Intersection) => string | null) | null;
} = { active: false, alpha: new Map(), accept: null, faceId: null };
