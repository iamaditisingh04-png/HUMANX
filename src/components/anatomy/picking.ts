import type * as THREE from "three";

/**
 * Lets non-pointer input (e.g. hand gestures) select structures with the same rules as a
 * mouse click. The loaded AnatomyModel registers its picker here; null until a model is ready.
 */
export const scenePicker: { pick: ((raycaster: THREE.Raycaster) => string | null) | null } = { pick: null };
