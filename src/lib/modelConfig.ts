/**
 * Anatomical models the viewer can load.
 * The primary model is tried first; if it fails to load, the viewer falls back to
 * the procedurally generated placeholder (which is never overwritten).
 */
export interface ModelSource {
  id: "z-anatomy" | "placeholder";
  url: string;
  label: string;
  /** When true the UI shows a "not medically accurate" notice. */
  isPlaceholder: boolean;
  /** Meshes treated as an outer shell: clicks pass through them to deeper structures. */
  shellMeshes: readonly string[];
  attribution?: string;
}

export const MODELS: Record<ModelSource["id"], ModelSource> = {
  "z-anatomy": {
    id: "z-anatomy",
    url: "/models/z-anatomy/humanx-z-anatomy.glb",
    label: "Z-Anatomy",
    isPlaceholder: false,
    shellMeshes: ["skin"],
    attribution: "Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D © DBCLS (CC BY-SA 2.1 JP)",
  },
  placeholder: {
    id: "placeholder",
    url: "/models/humanx-placeholder.glb",
    label: "Placeholder",
    isPlaceholder: true,
    shellMeshes: ["skin"],
  },
};

export const PRIMARY_MODEL = MODELS["z-anatomy"];
export const FALLBACK_MODEL = MODELS.placeholder;
