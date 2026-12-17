import * as THREE from "three";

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
export const tissueStyle = { highlightEmissive: 1 };
