import type { AnatomicalSystem, SystemId } from "@/types/anatomy";

export const SYSTEMS: AnatomicalSystem[] = [
  { id: "skeletal", name: "Skeletal", color: "#cfc6b4", summary: "206 bones providing structure, protection, movement leverage, mineral storage and blood-cell production.", keyStructures: ["Skull", "Vertebral column", "Rib cage", "Pelvis", "Long bones"] },
  { id: "muscular", name: "Muscular", color: "#b5645a", summary: "Skeletal, cardiac and smooth muscle that generate movement, maintain posture and produce heat.", keyStructures: ["Biceps brachii", "Quadriceps femoris", "Diaphragm", "Pectoralis major"] },
  { id: "nervous", name: "Nervous", color: "#c9b27a", summary: "Brain, spinal cord and nerves that sense, integrate and control body activity.", keyStructures: ["Brain", "Spinal cord", "Peripheral nerves"] },
  { id: "cardiovascular", name: "Cardiovascular", color: "#b8544f", summary: "Heart and blood vessels that transport oxygen, nutrients, hormones and waste.", keyStructures: ["Heart", "Aorta", "Venae cavae", "Capillaries"] },
  { id: "respiratory", name: "Respiratory", color: "#7fa6c4", summary: "Airways and lungs responsible for gas exchange between blood and air.", keyStructures: ["Trachea", "Bronchi", "Lungs", "Diaphragm"] },
  { id: "digestive", name: "Digestive", color: "#c49373", summary: "Alimentary canal and accessory organs that break down food and absorb nutrients.", keyStructures: ["Esophagus", "Stomach", "Liver", "Pancreas", "Intestines"] },
  { id: "urinary", name: "Urinary", color: "#9b8fbf", summary: "Kidneys, ureters, bladder and urethra that filter blood and eliminate urine.", keyStructures: ["Kidneys", "Ureters", "Urinary bladder", "Urethra"] },
  { id: "reproductive", name: "Reproductive", color: "#b98aa3", summary: "Organs producing gametes and sex hormones. Male and female models arrive in a later milestone.", keyStructures: ["Gonads", "Uterus / prostate", "Associated ducts"] },
  { id: "endocrine", name: "Endocrine", color: "#a689b5", summary: "Glands that secrete hormones to regulate metabolism, growth and homeostasis.", keyStructures: ["Pituitary", "Thyroid", "Adrenals", "Pancreatic islets"] },
  { id: "lymphatic", name: "Lymphatic", color: "#79ad98", summary: "Vessels, nodes and organs that return tissue fluid and support immune defence.", keyStructures: ["Spleen", "Thymus", "Lymph nodes", "Lymphatic vessels"] },
  { id: "integumentary", name: "Integumentary", color: "#c4a491", summary: "Skin, hair and nails forming the protective barrier and regulating temperature.", keyStructures: ["Epidermis", "Dermis", "Hair", "Nails"] },
];

export const SYSTEM_BY_ID: Record<SystemId, AnatomicalSystem> = Object.fromEntries(
  SYSTEMS.map((s) => [s.id, s]),
) as Record<SystemId, AnatomicalSystem>;
