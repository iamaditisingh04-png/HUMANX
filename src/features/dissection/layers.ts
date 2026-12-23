import { ORGANS } from "@/data/organs";
import type { SystemId } from "@/types/anatomy";

/**
 * Dissection layers, from superficial to deep. Membership comes from the meshes that are really
 * in the loaded model; `coverage` says plainly what each layer contains and what it lacks.
 */
export type LayerId = "skin" | "fascia" | "muscles" | "skeleton" | "nervous" | "vessels" | "organs";

export interface LayerDef {
  id: LayerId;
  index: string;
  name: string;
  color: string;
  systems: SystemId[];
  coverage: string;
  /** The same for the female model, where it differs. */
  female?: string;
}

export const LAYERS: LayerDef[] = [
  { id: "skin", index: "01", name: "Skin", color: "#c4a491", systems: ["integumentary"], coverage: "Whole-body surface only. Superficial features such as hair and nails are not modelled." },
  { id: "fascia", index: "02", name: "Superficial fascia", color: "#c9bb8a", systems: [], coverage: "Not in the current model: no fascia, fat or connective-tissue mesh exists." },
  { id: "muscles", index: "03", name: "Muscles", color: "#b5645a", systems: ["muscular"], coverage: "Biceps brachii and quadriceps femoris, both sides. Other muscles are not in the model.", female: "Biceps brachii and quadriceps femoris, both sides, adapted from a male model and fitted to this skeleton." },
  { id: "skeleton", index: "04", name: "Skeleton", color: "#cfc6b4", systems: ["skeletal"], coverage: "The main bones and bone groups. Ligaments and intervertebral discs are not modelled.", female: "Every bone comes from the CT scan of one woman. The costal cartilages, the elbow joints, ligaments and discs are missing from the scan data." },
  { id: "nervous", index: "05", name: "Nervous system", color: "#c9b27a", systems: ["nervous"], coverage: "Brain only. The model has no spinal cord or nerves.", female: "Brain and spinal cord. Spinal nerves are not in the model." },
  { id: "vessels", index: "06", name: "Heart and vessels", color: "#b8544f", systems: ["cardiovascular"], coverage: "Heart and aorta. Veins and smaller arteries are not in the model." },
  { id: "organs", index: "07", name: "Internal organs", color: "#79ad98", systems: ["respiratory", "digestive", "urinary", "endocrine", "lymphatic", "reproductive"], coverage: "Respiratory, digestive and urinary organs, thyroid and spleen, and the male reproductive organs except the ductus deferens and the scrotum's layers. Diaphragm and gallbladder are missing.", female: "Respiratory, digestive and urinary organs, spleen, breasts and the internal reproductive organs. The thyroid, teeth, diaphragm and gallbladder are missing, and the vulva and clitoris are not separate structures." },
];

const LAYER_OF_SYSTEM = Object.fromEntries(LAYERS.flatMap((l) => l.systems.map((s) => [s, l.id]))) as Record<SystemId, LayerId>;

export function layerOf(id: string): LayerId | null {
  const system = ORGANS[id]?.system;
  return system ? LAYER_OF_SYSTEM[system] : null;
}

/** Structures of a layer that exist in the loaded model. */
export const membersOf = (layer: LayerId, loadedIds: readonly string[]) => loadedIds.filter((id) => layerOf(id) === layer);

/** Strips the side: "femur_left" → "femur" (lungs and kidneys too; content is shared). */
export const baseId = (id: string) => id.replace(/_(left|right)$/, "");

/**
 * Exploded view: displacement in metres at 100 % separation (+x = the body's left, +y up,
 * +z forward). Paired structures list the left-side vector; the right side is mirrored.
 * Groups travel together: head up, limbs outwards, trunk skeleton back, viscera forward and
 * apart, so neighbours stay next to each other. Nothing moves below the floor.
 */
const EXPLODE: Record<string, [number, number, number]> = {
  skull: [0, 0.62, -0.04],
  teeth: [0, 0.5, 0.24],
  brain: [0, 0.36, 0.02],
  vertebral_column: [0, 0.2, -0.46],
  rib_cage: [0, 0.2, -0.2],
  pelvis: [0, 0.14, -0.16],
  clavicle: [0.12, 0.34, 0.06],
  scapula: [0.2, 0.28, -0.22],
  humerus: [0.27, 0.22, 0],
  biceps_brachii: [0.36, 0.22, 0.2],
  forearm_bones: [0.32, 0.12, 0.02],
  hand_bones: [0.36, 0.02, 0.04],
  femur: [0.13, 0.1, 0],
  quadriceps: [0.2, 0.1, 0.24],
  patella: [0.13, 0.07, 0.2],
  tibia_fibula: [0.13, 0.04, 0],
  foot_bones: [0.13, 0, 0.04],
  thyroid: [0, 0.32, 0.24],
  trachea: [0, 0.3, 0.14],
  esophagus: [0, 0.26, 0.02],
  lung: [0.2, 0.24, 0.16],
  heart: [0, 0.22, 0.4],
  aorta: [0, 0.2, 0.2],
  liver: [-0.2, 0.14, 0.34],
  stomach: [0.18, 0.14, 0.38],
  spleen: [0.26, 0.12, 0.12],
  pancreas: [0.02, 0.11, 0.26],
  kidney: [0.16, 0.06, 0.06],
  small_intestine: [0, 0.02, 0.5],
  large_intestine: [0, 0.03, 0.3],
  urinary_bladder: [0, 0.02, 0.16],
  spinal_cord: [0, 0.2, -0.6],
  uterus: [0, 0.12, 0.34],
  cervix: [0, 0.06, 0.34],
  vagina: [0, 0, 0.34],
  ovary: [0.12, 0.1, 0.34],
  uterine_tube: [0.12, 0.16, 0.34],
  uterine_ligaments: [0, 0.1, 0.2],
  breast: [0.12, 0.18, 0.44],
  testis: [0.08, -0.04, 0.3],
  epididymis: [0.14, -0.04, 0.24],
  prostate: [0, -0.02, 0.24],
  seminal_vesicle: [0.08, 0.02, 0.2],
  penis: [0, 0, 0.38],
};

export function explodeVector(id: string): [number, number, number] {
  const v = EXPLODE[baseId(id)] ?? [0, 0, 0];
  return id.endsWith("_right") ? [-v[0], v[1], v[2]] : v;
}

/** Labels for both sides of paired bones would repeat themselves, so the exploded view labels one. */
export const labelledInExplodedView = (id: string) =>
  id !== "skin" && (!id.endsWith("_right") || id.startsWith("lung") || id.startsWith("kidney"));
