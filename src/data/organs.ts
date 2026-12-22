import type { OrganInfo } from "@/types/anatomy";

type Side = "left" | "right";
type PairedBase = Omit<OrganInfo, "id" | "name" | "location" | "related"> & {
  id: string;
  name: string;
  location: (side: Side) => string;
  related: (side: Side) => string[];
};

/** Builds matching left/right entries for paired structures. */
function paired(base: PairedBase): OrganInfo[] {
  return (["left", "right"] as const).map((side) => ({
    ...base,
    id: `${base.id}_${side}`,
    name: `${base.name} (${side === "left" ? "Left" : "Right"})`,
    location: base.location(side),
    related: base.related(side),
  }));
}

const ORGAN_LIST: OrganInfo[] = [
  // ── Integumentary
  { id: "skin", name: "Skin", system: "integumentary", kind: "Integument", region: "Whole body", location: "Covers the entire external surface of the body.", functions: ["Physical and microbial barrier", "Thermoregulation via sweat and blood flow", "Sensation (touch, pain, temperature)", "Vitamin D synthesis"], description: "The largest organ of the body, composed of the epidermis, dermis and hypodermis.", related: [] },

  // ── Skeletal: axial
  { id: "skull", name: "Skull", system: "skeletal", kind: "Bone group", region: "Head", location: "Head; superior to the vertebral column.", functions: ["Protects the brain", "Houses special sense organs", "Supports the face and teeth"], description: "Formed by cranial and facial bones joined by sutures; the mandible is the only freely movable bone.", related: ["brain", "teeth", "vertebral_column"] },
  { id: "teeth", name: "Teeth", system: "digestive", kind: "Dental structures", region: "Head", location: "Alveolar processes of the maxillae and mandible.", functions: ["Cut, tear and grind food (mastication)", "Assist speech articulation"], description: "The permanent adult dentition: incisors, canines, premolars and molars (third molars not modelled).", related: ["skull", "esophagus"] },
  { id: "vertebral_column", name: "Vertebral Column", system: "skeletal", kind: "Bone group", region: "Trunk", location: "Posterior midline, from the skull base to the sacrum.", functions: ["Protects the spinal cord", "Supports head and trunk", "Allows flexion, extension and rotation"], description: "Modelled here as 24 presacral vertebrae: 7 cervical, 12 thoracic and 5 lumbar. Sacrum and coccyx are shown with the pelvis.", related: ["skull", "rib_cage", "pelvis", "aorta"] },
  { id: "rib_cage", name: "Rib Cage", system: "skeletal", kind: "Bone group", region: "Thorax", location: "Thorax; ribs articulate posteriorly with thoracic vertebrae and anteriorly with the sternum.", functions: ["Protects heart and lungs", "Supports breathing movements", "Attachment for chest and back muscles"], description: "12 pairs of ribs, their costal cartilages and the sternum (manubrium, body, xiphoid process).", related: ["heart", "lung_left", "lung_right", "vertebral_column", "clavicle_left", "clavicle_right"] },
  { id: "pelvis", name: "Pelvis", system: "skeletal", kind: "Bone group", region: "Pelvis", location: "Inferior trunk, between the lumbar spine and the lower limbs.", functions: ["Transfers body weight to the legs", "Protects pelvic organs", "Attachment for hip and trunk muscles"], description: "Bony ring formed by the two hip bones, the sacrum and the coccyx.", related: ["vertebral_column", "femur_left", "femur_right", "urinary_bladder"] },

  // ── Skeletal: upper limb
  ...paired({ id: "clavicle", name: "Clavicle", system: "skeletal", kind: "Bone", region: "Upper limb", location: (s) => `Shoulder girdle (${s}), between the sternum and the acromion of the scapula.`, functions: ["Strut holding the upper limb away from the trunk", "Transmits forces from the arm to the axial skeleton"], description: "S-shaped long bone; the most commonly fractured bone of the body.", related: (s) => [`scapula_${s}`, "rib_cage", `humerus_${s}`] }),
  ...paired({ id: "scapula", name: "Scapula", system: "skeletal", kind: "Bone", region: "Upper limb", location: (s) => `Posterolateral thoracic wall (${s}), over ribs 2–7.`, functions: ["Forms the shoulder joint socket (glenoid cavity)", "Anchors rotator cuff and shoulder muscles"], description: "Flat triangular bone connecting the humerus with the clavicle.", related: (s) => [`clavicle_${s}`, `humerus_${s}`, "rib_cage"] }),
  ...paired({ id: "humerus", name: "Humerus", system: "skeletal", kind: "Bone", region: "Upper limb", location: (s) => `Upper arm (${s}), from the shoulder joint to the elbow.`, functions: ["Lever for shoulder and elbow movement", "Attachment for arm muscles"], description: "The long bone of the upper arm, articulating with the scapula and with the radius and ulna.", related: (s) => [`scapula_${s}`, `forearm_bones_${s}`, `biceps_brachii_${s}`] }),
  ...paired({ id: "forearm_bones", name: "Radius & Ulna", system: "skeletal", kind: "Bone group", region: "Upper limb", location: (s) => `Forearm (${s}), from the elbow to the wrist.`, functions: ["Pronation and supination of the forearm", "Attachment for forearm muscles"], description: "Two parallel long bones; the radius is lateral (thumb side), the ulna is medial.", related: (s) => [`humerus_${s}`, `hand_bones_${s}`, `biceps_brachii_${s}`] }),
  ...paired({ id: "hand_bones", name: "Bones of the Hand", system: "skeletal", kind: "Bone group", region: "Upper limb", location: (s) => `Wrist and hand (${s}).`, functions: ["Fine manipulation and grip", "Wrist mobility"], description: "27 bones: 8 carpals, 5 metacarpals and 14 phalanges.", related: (s) => [`forearm_bones_${s}`] }),

  // ── Skeletal: lower limb
  ...paired({ id: "femur", name: "Femur", system: "skeletal", kind: "Bone", region: "Lower limb", location: (s) => `Thigh (${s}), from the hip joint to the knee.`, functions: ["Bears body weight", "Lever for walking and running"], description: "The longest and strongest bone in the human body.", related: (s) => ["pelvis", `patella_${s}`, `tibia_fibula_${s}`, `quadriceps_${s}`] }),
  ...paired({ id: "patella", name: "Patella", system: "skeletal", kind: "Bone", region: "Lower limb", location: (s) => `Anterior knee (${s}), within the quadriceps tendon.`, functions: ["Increases the leverage of the quadriceps", "Protects the front of the knee joint"], description: "The largest sesamoid bone of the body.", related: (s) => [`femur_${s}`, `quadriceps_${s}`, `tibia_fibula_${s}`] }),
  ...paired({ id: "tibia_fibula", name: "Tibia & Fibula", system: "skeletal", kind: "Bone group", region: "Lower limb", location: (s) => `Lower leg (${s}), from the knee to the ankle.`, functions: ["Tibia bears body weight", "Fibula stabilises the ankle and anchors muscles"], description: "The tibia (shin bone) is medial and weight-bearing; the fibula is slender and lateral.", related: (s) => [`femur_${s}`, `patella_${s}`, `foot_bones_${s}`] }),
  ...paired({ id: "foot_bones", name: "Bones of the Foot", system: "skeletal", kind: "Bone group", region: "Lower limb", location: (s) => `Ankle and foot (${s}).`, functions: ["Supports body weight", "Forms the arches for shock absorption and propulsion"], description: "7 tarsals, 5 metatarsals, 14 phalanges and the sesamoid bones of the great toe.", related: (s) => [`tibia_fibula_${s}`] }),

  // ── Muscular
  ...paired({ id: "biceps_brachii", name: "Biceps Brachii", system: "muscular", kind: "Skeletal muscle", region: "Upper limb", location: (s) => `Anterior upper arm (${s}).`, functions: ["Flexes the elbow", "Supinates the forearm", "Assists shoulder flexion"], description: "Two-headed muscle originating on the scapula and inserting on the radial tuberosity.", related: (s) => [`humerus_${s}`, `scapula_${s}`, `forearm_bones_${s}`] }),
  ...paired({ id: "quadriceps", name: "Quadriceps Femoris", system: "muscular", kind: "Skeletal muscle", region: "Lower limb", location: (s) => `Anterior thigh (${s}).`, functions: ["Extends the knee", "Rectus femoris assists hip flexion", "Stabilises the patella"], description: "Group of four muscles — rectus femoris and three vasti — sharing the quadriceps tendon.", related: (s) => [`femur_${s}`, `patella_${s}`, "pelvis"] }),

  // ── Nervous
  { id: "brain", name: "Brain", system: "nervous", kind: "Nervous tissue", region: "Head", location: "Cranial cavity, enclosed by the skull.", functions: ["Processes sensory information", "Controls voluntary movement", "Cognition, memory and emotion", "Regulates autonomic functions"], description: "Made up of the cerebrum, cerebellum and brainstem, with roughly 86 billion neurons. The 3D model shows the surface of the cerebral cortex with the cerebellum and brainstem; deeper parts such as the thalamus and basal ganglia are not shown.", related: ["skull", "vertebral_column"] },

  // Present in the placeholder model only (no spinal cord mesh in the Z-Anatomy export).
  { id: "spinal_cord", name: "Spinal Cord", system: "nervous", kind: "Nervous tissue", region: "Trunk", location: "Vertebral canal, from the foramen magnum to about L1–L2.", functions: ["Conducts signals between brain and body", "Coordinates spinal reflexes"], description: "Cylindrical bundle of nervous tissue giving rise to 31 pairs of spinal nerves.", related: ["brain", "vertebral_column"] },

  // ── Endocrine
  { id: "thyroid", name: "Thyroid Gland", system: "endocrine", kind: "Gland", region: "Neck", location: "Anterior neck, below the larynx, wrapping the trachea.", functions: ["Secretes T3 and T4 to regulate metabolism", "Secretes calcitonin"], description: "Butterfly-shaped gland of two lobes connected by an isthmus.", related: ["trachea", "esophagus"] },

  // ── Respiratory
  { id: "trachea", name: "Trachea", system: "respiratory", kind: "Airway", region: "Neck", location: "Neck and superior mediastinum, anterior to the esophagus.", functions: ["Conducts air to and from the lungs", "Traps particles with mucus and cilia"], description: "Tube supported by C-shaped cartilage rings, dividing into the main bronchi.", related: ["lung_left", "lung_right", "esophagus", "thyroid"] },
  { id: "lung_left", name: "Left Lung", system: "respiratory", kind: "Solid organ", region: "Thorax", location: "Left thoracic cavity, within the pleura.", functions: ["Gas exchange (O₂ in, CO₂ out)", "Helps regulate blood pH"], description: "Two lobes; smaller than the right lung, with a cardiac notch accommodating the heart.", related: ["lung_right", "trachea", "heart", "rib_cage"] },
  { id: "lung_right", name: "Right Lung", system: "respiratory", kind: "Solid organ", region: "Thorax", location: "Right thoracic cavity, within the pleura.", functions: ["Gas exchange (O₂ in, CO₂ out)", "Helps regulate blood pH"], description: "Three lobes (superior, middle, inferior); wider and shorter than the left lung.", related: ["lung_left", "trachea", "heart", "liver"] },

  // ── Cardiovascular
  { id: "heart", name: "Heart", system: "cardiovascular", kind: "Hollow organ", region: "Thorax", location: "Middle mediastinum, slightly left of midline, between the lungs.", functions: ["Pumps blood through pulmonary and systemic circulation", "Maintains blood pressure"], description: "Four-chambered muscular organ (two atria, two ventricles) with its own electrical conduction system.", related: ["aorta", "lung_left", "lung_right", "rib_cage"] },
  { id: "aorta", name: "Aorta", system: "cardiovascular", kind: "Blood vessel", region: "Trunk", location: "Arises from the left ventricle, arches over the heart and descends along the spine.", functions: ["Carries oxygenated blood to the body", "Elastic recoil maintains diastolic pressure"], description: "The largest artery: ascending aorta, aortic arch and descending (thoracic and abdominal) aorta.", related: ["heart", "vertebral_column", "kidney_left", "kidney_right"] },

  // ── Digestive
  { id: "esophagus", name: "Esophagus", system: "digestive", kind: "Hollow organ", region: "Thorax", location: "From the pharynx through the thorax to the stomach, posterior to the trachea.", functions: ["Transports food by peristalsis", "Lower sphincter prevents reflux"], description: "Muscular tube about 25 cm long passing through the diaphragm at T10.", related: ["trachea", "stomach", "aorta"] },
  { id: "liver", name: "Liver", system: "digestive", kind: "Solid organ", region: "Abdomen", location: "Right upper abdominal quadrant, beneath the diaphragm.", functions: ["Produces bile", "Metabolises nutrients and drugs", "Stores glycogen", "Synthesises plasma proteins"], description: "The largest internal organ, with a dual blood supply from the hepatic artery and portal vein. Shown as its functional segments.", related: ["stomach", "small_intestine", "pancreas", "lung_right"] },
  { id: "stomach", name: "Stomach", system: "digestive", kind: "Hollow organ", region: "Abdomen", location: "Left upper abdominal quadrant, below the diaphragm.", functions: ["Stores and mixes food", "Secretes acid and pepsin", "Begins protein digestion"], description: "J-shaped muscular sac divided into cardia, fundus, body and pylorus.", related: ["esophagus", "small_intestine", "liver", "spleen", "pancreas"] },
  { id: "pancreas", name: "Pancreas", system: "digestive", kind: "Gland", region: "Abdomen", location: "Retroperitoneal, behind the stomach, from the duodenum to the spleen.", functions: ["Exocrine: digestive enzymes and bicarbonate", "Endocrine: insulin and glucagon"], description: "Elongated gland with head, neck, body and tail; also a key endocrine organ.", related: ["stomach", "small_intestine", "spleen", "liver"] },
  { id: "small_intestine", name: "Small Intestine", system: "digestive", kind: "Hollow organ", region: "Abdomen", location: "Central and lower abdomen, framed by the large intestine.", functions: ["Completes digestion", "Absorbs most nutrients"], description: "About 6 m long: duodenum, jejunum and ileum. This model shows the duodenum and jejunum.", related: ["stomach", "large_intestine", "pancreas", "liver"] },
  { id: "large_intestine", name: "Large Intestine", system: "digestive", kind: "Hollow organ", region: "Abdomen", location: "Frames the abdomen: ascending (right), transverse, descending (left) and sigmoid colon.", functions: ["Absorbs water and electrolytes", "Forms and stores faeces", "Hosts gut microbiota"], description: "About 1.5 m long. Shown: colon segments and the vermiform appendix.", related: ["small_intestine", "urinary_bladder", "pelvis"] },

  // ── Lymphatic
  { id: "spleen", name: "Spleen", system: "lymphatic", kind: "Solid organ", region: "Abdomen", location: "Left upper abdominal quadrant, posterior to the stomach.", functions: ["Filters old red blood cells", "Immune surveillance of blood", "Stores platelets"], description: "The largest lymphatic organ, made of red pulp and white pulp.", related: ["stomach", "pancreas", "kidney_left"] },

  // ── Urinary
  { id: "kidney_left", name: "Left Kidney", system: "urinary", kind: "Solid organ", region: "Abdomen", location: "Retroperitoneal, left side, roughly T12–L3.", functions: ["Filters blood to form urine", "Regulates fluid and electrolytes", "Secretes renin and erythropoietin"], description: "Bean-shaped organ containing about one million nephrons; sits slightly higher than the right kidney.", related: ["kidney_right", "urinary_bladder", "aorta", "spleen"] },
  { id: "kidney_right", name: "Right Kidney", system: "urinary", kind: "Solid organ", region: "Abdomen", location: "Retroperitoneal, right side, slightly lower than the left due to the liver.", functions: ["Filters blood to form urine", "Regulates fluid and electrolytes", "Secretes renin and erythropoietin"], description: "Bean-shaped organ containing about one million nephrons.", related: ["kidney_left", "urinary_bladder", "aorta", "liver"] },
  { id: "urinary_bladder", name: "Urinary Bladder", system: "urinary", kind: "Hollow organ", region: "Pelvis", location: "Pelvic cavity, posterior to the pubic symphysis.", functions: ["Stores urine", "Expels urine during micturition"], description: "Hollow distensible organ with a detrusor muscle wall.", related: ["kidney_left", "kidney_right", "pelvis"] },
];

export const ORGANS: Record<string, OrganInfo> = Object.fromEntries(ORGAN_LIST.map((o) => [o.id, o]));
export const ORGAN_IDS = ORGAN_LIST.map((o) => o.id);

export function getOrgan(id: string | null): OrganInfo | null {
  return id ? ORGANS[id] ?? null : null;
}
