import type { LayerMode } from "@/types/anatomy";

/**
 * Guided tour chapters. Camera framing is computed at runtime from the bounding box of
 * `focus` (or the whole model when empty), so it adapts to whichever model is loaded.
 */
export interface TourChapter {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  facts: string[];
  /** Structure ids to frame and highlight. Ids missing from the model are ignored. */
  focus: string[];
  layer: LayerMode;
  /** Direction from the framed centre to the camera (normalised at runtime). */
  view: [number, number, number];
  /** Multiplier on the auto-fit distance (< 1 = closer). */
  zoom: number;
}

const LOWER_LIMB = ["femur", "patella", "tibia_fibula", "quadriceps", "foot_bones"].flatMap((b) => [`${b}_left`, `${b}_right`]);

const CHAPTERS: TourChapter[] = [
  {
    id: "overview",
    eyebrow: "Introduction",
    title: "The human body",
    body: "Eleven organ systems work together to keep the body alive, from the framework of the skeleton to the organs that move blood, air, food and waste. Scroll to travel through the body region by region.",
    facts: ["11 organ systems", "Skin is the largest organ", "Both bodies are shown at real-world scale"],
    focus: [],
    layer: "skin",
    view: [0, 0.05, 1],
    zoom: 1,
  },
  {
    id: "skeleton",
    eyebrow: "Skeletal system",
    title: "The framework",
    body: "The adult skeleton supports the body, protects vital organs and gives muscles levers to pull on. Bone also stores calcium and, in its marrow, produces blood cells.",
    facts: ["About 206 bones in the adult", "Red marrow forms blood cells", "Joints allow movement between bones"],
    focus: [],
    layer: "skeletal",
    view: [0.55, 0.12, 1],
    zoom: 0.92,
  },
  {
    id: "head",
    eyebrow: "Head",
    title: "The brain and skull",
    body: "The skull encloses and protects the brain and forms the skeleton of the face. The brain integrates sensation, movement and thought; the teeth begin digestion by breaking food down mechanically.",
    facts: ["22 skull bones (8 cranial, 14 facial)", "32 permanent teeth in a full adult set", "Brain ≈ 2% of body weight"],
    focus: ["skull", "brain", "teeth"],
    layer: "translucent",
    view: [0.6, 0.12, 1],
    zoom: 1.05,
  },
  {
    id: "thorax",
    eyebrow: "Thorax",
    title: "Heart and lungs",
    body: "Inside the rib cage, the heart pumps blood through two circuits: to the lungs to collect oxygen, and to the rest of the body through the aorta. The lungs exchange oxygen and carbon dioxide across millions of tiny air sacs.",
    facts: ["Right lung: 3 lobes · Left lung: 2", "The aorta is the largest artery", "Heart sits slightly left of midline"],
    focus: ["heart", "lung_left", "lung_right", "aorta", "trachea"],
    layer: "dissected",
    view: [0.35, 0.1, 1],
    zoom: 1,
  },
  {
    id: "abdomen",
    eyebrow: "Abdomen",
    title: "Digestion",
    body: "Food passes from the oesophagus to the stomach and through the small and large intestines. The liver and pancreas add bile and enzymes, and most nutrients are absorbed in the small intestine.",
    facts: ["Liver: largest internal organ", "Small intestine: main site of absorption", "Large intestine reabsorbs water"],
    focus: ["liver", "stomach", "pancreas", "small_intestine", "large_intestine", "spleen"],
    layer: "dissected",
    view: [-0.3, 0.05, 1],
    zoom: 1,
  },
  {
    id: "urinary",
    eyebrow: "Urinary system",
    title: "Filtering the blood",
    body: "The kidneys lie against the back wall of the abdomen. They filter blood, balance water and salts and produce urine, which is stored in the bladder. Seen here from behind.",
    facts: ["About 1 million nephrons per kidney", "Kidneys regulate blood pressure", "The left kidney sits slightly higher"],
    focus: ["kidney_left", "kidney_right", "urinary_bladder"],
    layer: "dissected",
    view: [0.45, 0.1, -1],
    zoom: 1.1,
  },
  {
    id: "lower-limb",
    eyebrow: "Lower limb",
    title: "Built for walking",
    body: "The femur, the body's longest bone, transfers weight from the pelvis to the knee. The quadriceps straighten the knee, with the patella improving their leverage.",
    facts: ["Femur: longest bone in the body", "Quadriceps: four muscle heads", "Patella: largest sesamoid bone"],
    focus: LOWER_LIMB,
    layer: "dissected",
    view: [0.7, 0.08, 1],
    zoom: 0.95,
  },
  {
    id: "explore",
    eyebrow: "Continue",
    title: "Explore on your own",
    body: "Open the explorer to inspect any structure, compare layers and read live references from MedlinePlus and PubMed.",
    facts: [],
    focus: [],
    layer: "translucent",
    view: [-0.25, 0.08, 1],
    zoom: 1,
  },
];

/** Story order: full body → chest → abdomen → brain, then the remaining regions. */
const ORDER = ["overview", "thorax", "abdomen", "head", "urinary", "lower-limb", "skeleton", "explore"];
export const TOUR_CHAPTERS: TourChapter[] = ORDER.map((id) => CHAPTERS.find((c) => c.id === id)!);
