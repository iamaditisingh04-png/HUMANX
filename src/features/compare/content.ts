import { OS, type Source } from "@/features/dissection/content/structures";
import { modelOf } from "@/lib/modelConfig";
import type { AnatomyVariant, LayerMode } from "@/types/anatomy";

/**
 * What the comparison shows. Facts follow the OpenStax sections in `sources`. Sizes are measured from
 * the two models at run time and always labelled as two individuals, never as male or female values.
 */
export interface Comparison {
  id: string;
  title: string;
  layer: LayerMode;
  /** Structures shown in each body. Empty: the whole body. */
  show: Record<AnatomyVariant, string[]>;
  /** Structures measured, when both bodies have them. */
  measure?: { label: string; ids: string[] };
  direction?: [number, number, number];
  same: string;
  female: string;
  male: string;
  variation: string;
  sources: Source[];
}

const pair = (b: string) => [`${b}_left`, `${b}_right`];
const both = (ids: string[]) => ({ female: ids, male: ids });
const SKELETON = ["skull", "vertebral_column", "rib_cage", "pelvis", ...["clavicle", "scapula", "humerus", "forearm_bones", "hand_bones", "femur", "patella", "tibia_fibula", "foot_bones"].flatMap(pair)];

export const COMPARISONS: Comparison[] = [
  {
    id: "body",
    title: "Body surface",
    layer: "skin",
    show: both(["skin"]),
    measure: { label: "Body", ids: ["skin"] },
    same: "Both bodies share the same plan: the same regions, the same bones and the same organ systems.",
    female: "This surface comes from one woman who was 59 years old, 157 cm tall and weighed 88 kg.",
    male: "This surface comes from the Z-Anatomy atlas, an idealised adult male body.",
    variation: "Height, build and body shape vary far more between individuals than between the averages of women and men.",
    sources: [OS.skin],
  },
  {
    id: "skeleton",
    title: "Skeleton",
    layer: "skeletal",
    show: both(SKELETON),
    measure: { label: "Femur (left)", ids: ["femur_left"] },
    same: "Both skeletons are built from the same bones, which do the same work.",
    female: "This woman has six lumbar vertebrae instead of the usual five. That is an individual variation, not a feature of women.",
    male: "Bones of the male pelvis are, in general, thicker and heavier, which suits a heavier build.",
    variation: "Bone size follows body size. Many women have larger bones than many men.",
    sources: [OS.spine, OS.pelvis],
  },
  {
    id: "pelvis",
    title: "Pelvis",
    layer: "skeletal",
    show: both(["pelvis"]),
    measure: { label: "Bony pelvis", ids: ["pelvis"] },
    direction: [0, 0.12, 1],
    same: "Two hip bones, the sacrum and the coccyx form the ring in everyone. It carries the weight of the trunk.",
    female: "On average broader, with a rounder brim and a subpubic angle greater than 80 degrees. The sacrum is wider and shorter.",
    male: "On average narrower, with thicker bones and a subpubic angle of less than 70 degrees.",
    variation: "These are averages. Individual pelvises overlap, and a single feature cannot tell you a person's sex.",
    sources: [OS.pelvis],
  },
  {
    id: "reproductive",
    title: "Reproductive organs",
    layer: "dissected",
    show: {
      female: ["uterus", "cervix", "vagina", ...pair("ovary"), ...pair("uterine_tube"), "urinary_bladder"],
      male: ["prostate", "penis", ...pair("testis"), ...pair("epididymis"), ...pair("seminal_vesicle"), "urinary_bladder"],
    },
    direction: [0.5, 0.15, 1],
    same: "The ovaries and the testes are both gonads: they make reproductive cells and sex hormones. The clitoris and the glans penis develop from the same cells.",
    female: "Mostly inside the pelvis. The uterus lies between the bladder and the rectum. The vulva and the clitoris are not separate structures in this model.",
    male: "The testes lie outside the pelvis, in the scrotum. The prostate surrounds the urethra below the bladder. The ductus deferens is not in this model.",
    variation: "Size, position and shape vary widely and change with age. Some people are born with sex characteristics that do not fit either picture.",
    sources: [OS.testicular, OS.ovarian],
  },
  {
    id: "chest",
    title: "Chest and breasts",
    layer: "dissected",
    show: { female: ["rib_cage", ...pair("breast"), ...pair("clavicle")], male: ["rib_cage", ...pair("clavicle")] },
    direction: [0.35, 0.05, 1],
    same: "Everyone has a rib cage of the same twelve pairs of ribs, and everyone has some breast tissue.",
    female: "The breasts contain milk-producing lobes, ducts and fat. The costal cartilages are missing from this scan, so the ribs end before the sternum.",
    male: "The male model has no separate breast tissue, although men do have a small amount.",
    variation: "Fat sets the size of a breast. Size does not affect how much milk it can make.",
    sources: [OS.thorax, OS.ovarian],
  },
  {
    id: "organs",
    title: "Shared organs",
    layer: "dissected",
    show: both(["brain", "heart", "aorta", "trachea", ...pair("lung"), "liver", "stomach", "spleen", "pancreas", ...pair("kidney"), "small_intestine", "large_intestine", "urinary_bladder"]),
    measure: { label: "Heart", ids: ["heart"] },
    same: "These organs have the same structure, the same place and the same job in both bodies.",
    female: "The stomach in this model is adapted from a male one, because the source has none.",
    male: "This model has no ileum and no rectum, so its intestines look shorter.",
    variation: "Organ size mainly follows body size. The differences you see here are between two individuals and two ways of modelling.",
    sources: [OS.heart, OS.lungs, OS.accessory],
  },
];

/** Width, height and depth in centimetres of these structures in one body's model file. */
export function sizeOf(variant: AnatomyVariant, ids: string[]): [number, number, number] | null {
  const s = modelOf(variant)?.manifest?.structures;
  if (!s || ids.some((id) => !s[id])) return null;
  const at = (k: number) => Math.max(...ids.map((id) => s[id].max[k])) - Math.min(...ids.map((id) => s[id].min[k]));
  return [at(0) * 100, at(1) * 100, at(2) * 100];
}
