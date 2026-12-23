/**
 * How each structure is looked up in external sources.
 * - `topic`: plain-language MedlinePlus health-topic search.
 * - `mesh`: PubMed query fragment (MeSH major topic where one exists, else title/abstract text).
 * Paired structures (left/right) share one entry via their base id.
 */
interface MedicalQuery {
  topic: string;
  mesh: string;
}

/** Exported for the Research Lab, which maps MeSH headings back to structures. */
export const MEDICAL_QUERIES: Readonly<Record<string, MedicalQuery>> = {
  skin: { topic: "skin conditions", mesh: '"Skin"[majr]' },
  skull: { topic: "head injuries", mesh: '"Skull"[majr]' },
  teeth: { topic: "tooth disorders", mesh: '"Tooth"[majr]' },
  vertebral_column: { topic: "spine injuries and disorders", mesh: '"Spine"[majr]' },
  rib_cage: { topic: "chest injuries", mesh: '"Ribs"[majr]' },
  pelvis: { topic: "hip injuries", mesh: '"Pelvic Bones"[majr]' },
  clavicle: { topic: "shoulder injuries", mesh: '"Clavicle"[majr]' },
  scapula: { topic: "shoulder injuries", mesh: '"Scapula"[majr]' },
  humerus: { topic: "arm injuries", mesh: '"Humerus"[majr]' },
  forearm_bones: { topic: "wrist injuries", mesh: '("Radius"[majr] OR "Ulna"[majr])' },
  hand_bones: { topic: "hand injuries and disorders", mesh: '"Hand Bones"[majr]' },
  femur: { topic: "hip fractures", mesh: '"Femur"[majr]' },
  patella: { topic: "knee injuries", mesh: '"Patella"[majr]' },
  tibia_fibula: { topic: "leg injuries", mesh: '("Tibia"[majr] OR "Fibula"[majr])' },
  foot_bones: { topic: "foot injuries and disorders", mesh: '"Foot Bones"[majr]' },
  biceps_brachii: { topic: "arm injuries", mesh: '"biceps brachii"[tiab]' },
  quadriceps: { topic: "leg injuries", mesh: '"Quadriceps Muscle"[majr]' },
  brain: { topic: "brain diseases", mesh: '"Brain"[majr]' },
  spinal_cord: { topic: "spinal cord injuries", mesh: '"Spinal Cord"[majr]' },
  thyroid: { topic: "thyroid diseases", mesh: '"Thyroid Gland"[majr]' },
  trachea: { topic: "tracheal disorders", mesh: '"Trachea"[majr]' },
  lung: { topic: "lung diseases", mesh: '"Lung"[majr]' },
  heart: { topic: "heart diseases", mesh: '"Heart"[majr]' },
  aorta: { topic: "aortic aneurysm", mesh: '"Aorta"[majr]' },
  esophagus: { topic: "esophagus disorders", mesh: '"Esophagus"[majr]' },
  liver: { topic: "liver diseases", mesh: '"Liver"[majr]' },
  stomach: { topic: "stomach disorders", mesh: '"Stomach"[majr]' },
  pancreas: { topic: "pancreatic diseases", mesh: '"Pancreas"[majr]' },
  small_intestine: { topic: "small intestine disorders", mesh: '"Intestine, Small"[majr]' },
  large_intestine: { topic: "colonic diseases", mesh: '"Colon"[majr]' },
  spleen: { topic: "spleen diseases", mesh: '"Spleen"[majr]' },
  kidney: { topic: "kidney diseases", mesh: '"Kidney"[majr]' },
  urinary_bladder: { topic: "bladder diseases", mesh: '"Urinary Bladder"[majr]' },
  uterus: { topic: "uterine diseases", mesh: '"Uterus"[majr]' },
  cervix: { topic: "cervix disorders", mesh: '"Cervix Uteri"[majr]' },
  ovary: { topic: "ovarian disorders", mesh: '"Ovary"[majr]' },
  uterine_tube: { topic: "female infertility", mesh: '"Fallopian Tubes"[majr]' },
  vagina: { topic: "vaginal diseases", mesh: '"Vagina"[majr]' },
  uterine_ligaments: { topic: "pelvic floor disorders", mesh: '"Broad Ligament"[majr]' },
  breast: { topic: "breast diseases", mesh: '"Breast"[majr]' },
  testis: { topic: "testicular disorders", mesh: '"Testis"[majr]' },
  epididymis: { topic: "testicular disorders", mesh: '"Epididymis"[majr]' },
  prostate: { topic: "prostate diseases", mesh: '"Prostate"[majr]' },
  seminal_vesicle: { topic: "prostate diseases", mesh: '"Seminal Vesicles"[majr]' },
  penis: { topic: "penis disorders", mesh: '"Penis"[majr]' },
};

/** `lung_left` → `lung`, `femur_r` → `femur`. */
function baseId(id: string) {
  return id.replace(/_(left|right|l|r)$/, "");
}

export function medicalQueryFor(organId: string, fallbackName: string): MedicalQuery {
  return (
    MEDICAL_QUERIES[organId] ??
    MEDICAL_QUERIES[baseId(organId)] ?? {
      topic: fallbackName.replace(/\b(left|right)\b|\(.*?\)/gi, "").trim(),
      mesh: `"${fallbackName.replace(/["()]/g, "")}"[tiab]`,
    }
  );
}

/** PubMed query: human-focused reviews on the structure. */
export function pubmedQuery(mesh: string) {
  return `${mesh} AND review[pt] AND humans[mh]`;
}
