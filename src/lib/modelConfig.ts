import { MANIFEST as FEMALE } from "@/data/manifests/female";
import { MANIFEST as Z_ANATOMY } from "@/data/manifests/z-anatomy";
import type { AnatomyVariant, ModelManifest } from "@/types/anatomy";

/**
 * Anatomical models the viewer can load.
 * Each anatomical variant (male, female) has at most one model. The variant's model is tried
 * first; if it fails to load, the viewer falls back to the procedurally generated placeholder
 * (which is never overwritten).
 */
export interface ModelSource {
  id: "z-anatomy" | "female" | "placeholder";
  /** Null for the placeholder, which represents nobody's anatomy. */
  variant: AnatomyVariant | null;
  url: string;
  label: string;
  /** When true the UI shows a "not medically accurate" notice. */
  isPlaceholder: boolean;
  /** Meshes treated as an outer shell: clicks pass through them to deeper structures. */
  shellMeshes: readonly string[];
  attribution?: string;
  licenseUrl?: string;
  /** Full credits, sources and changes. */
  creditsUrl?: string;
  /** What the file really contains (npm run build:manifest). */
  manifest?: ModelManifest;
}

export const MODELS: Record<ModelSource["id"], ModelSource> = {
  "z-anatomy": {
    id: "z-anatomy",
    variant: "male",
    url: "/models/z-anatomy/humanx-z-anatomy.glb",
    label: "Adult male",
    isPlaceholder: false,
    shellMeshes: ["skin"],
    attribution: "Adult male, Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D © DBCLS (CC BY 4.0)",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    creditsUrl: "/models/z-anatomy/LICENSE.txt",
    manifest: Z_ANATOMY,
  },
  female: {
    id: "female",
    variant: "female",
    url: "/models/female/humanx-female.glb",
    label: "Adult female",
    isPlaceholder: false,
    shellMeshes: ["skin"],
    attribution: "Adult female, from HuBMAP Human Reference Atlas, BoneHub and BodyParts3D © DBCLS (CC BY 4.0)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    creditsUrl: "/models/female/LICENSE.txt",
    manifest: FEMALE,
  },
  placeholder: {
    id: "placeholder",
    variant: null,
    url: "/models/humanx-placeholder.glb",
    label: "Placeholder",
    isPlaceholder: true,
    shellMeshes: ["skin"],
  },
};

export const FALLBACK_MODEL = MODELS.placeholder;
export const DEFAULT_VARIANT: AnatomyVariant = "male";

/** The model for each variant. Null means no verified, correctly licensed model exists. */
const VARIANT_MODEL: Record<AnatomyVariant, ModelSource | null> = {
  male: MODELS["z-anatomy"],
  female: MODELS.female,
};

export const isVariant = (v: unknown): v is AnatomyVariant => v === "male" || v === "female";
export const modelOf = (variant: AnatomyVariant): ModelSource | null => VARIANT_MODEL[variant];
/** Variants a student can really open. */
export const AVAILABLE_VARIANTS = (Object.keys(VARIANT_MODEL) as AnatomyVariant[]).filter((v) => VARIANT_MODEL[v]);
export const PRIMARY_MODEL = MODELS["z-anatomy"];

/** Variants whose model has every one of these structures. */
export const variantsWith = (ids: readonly string[]): AnatomyVariant[] => AVAILABLE_VARIANTS.filter((v) => ids.every((id) => inModel(v, id)));

/** The body to open for these structures: the one already open if it has any of them, else one that does. */
export function variantFor(ids: readonly string[], open: AnatomyVariant): AnatomyVariant {
  if (!ids.length || ids.some((id) => inModel(open, id))) return open;
  return AVAILABLE_VARIANTS.find((v) => ids.some((id) => inModel(v, id))) ?? open;
}

/** True only when the variant's model has geometry for the structure. */
export const inModel = (variant: AnatomyVariant, id: string): boolean => Object.hasOwn(modelOf(variant)?.manifest?.structures ?? {}, id);
