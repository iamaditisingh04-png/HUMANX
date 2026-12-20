import type { DiseaseInfo } from "@/types/anatomy";

/**
 * Short educational overviews linked to the structures they mainly affect.
 * Not diagnostic or treatment advice. Conditions with a Disease Explorer profile
 * (src/data/diseaseProfiles.ts, same id) link to it from the inspector.
 */
export const DISEASES: DiseaseInfo[] = [
  // Cardiovascular
  { id: "atherosclerosis", name: "Atherosclerosis", category: "Cardiovascular", affectedOrganIds: ["aorta", "heart"], summary: "Build-up of fatty plaque in artery walls that narrows and stiffens the arteries; the underlying cause of most coronary artery disease." },
  { id: "coronary_artery_disease", name: "Coronary artery disease", category: "Cardiovascular", affectedOrganIds: ["heart"], summary: "Atherosclerotic narrowing of the coronary arteries reduces blood flow to the heart muscle, causing angina and raising the risk of myocardial infarction." },
  { id: "myocardial_infarction", name: "Myocardial infarction", category: "Cardiovascular", affectedOrganIds: ["heart"], summary: "Death of heart muscle after a coronary artery is blocked, usually by a ruptured plaque and thrombus. A medical emergency." },
  { id: "heart_failure", name: "Heart failure", category: "Cardiovascular", affectedOrganIds: ["heart", "lung_left", "lung_right"], summary: "The heart cannot pump enough blood for the body's needs; fluid may back up into the lungs and peripheral tissues." },
  { id: "hypertension", name: "Hypertension", category: "Cardiovascular", affectedOrganIds: ["aorta", "heart", "kidney_left", "kidney_right", "brain"], summary: "Blood pressure that stays too high, straining the heart and damaging vessels in the heart, brain and kidneys. It usually has no symptoms." },
  { id: "aortic_aneurysm", name: "Aortic aneurysm", category: "Cardiovascular", affectedOrganIds: ["aorta"], summary: "Abnormal dilation of the aortic wall, most often in the abdominal aorta. Rupture causes life-threatening internal bleeding." },

  // Respiratory
  { id: "asthma", name: "Asthma", category: "Respiratory", affectedOrganIds: ["trachea", "lung_left", "lung_right"], summary: "Chronic airway inflammation with reversible bronchoconstriction, causing wheeze, breathlessness and cough." },
  { id: "copd", name: "Chronic obstructive pulmonary disease", category: "Respiratory", affectedOrganIds: ["lung_left", "lung_right"], summary: "Persistent airflow limitation from chronic bronchitis and emphysema, most commonly caused by tobacco smoke." },
  { id: "pneumonia", name: "Pneumonia", category: "Respiratory", affectedOrganIds: ["lung_left", "lung_right"], summary: "Infection of the lung tissue that fills alveoli with fluid and inflammatory cells, impairing gas exchange." },
  { id: "lung_cancer", name: "Lung cancer", category: "Oncological", affectedOrganIds: ["lung_left", "lung_right"], summary: "Malignant tumour of the lung, strongly associated with smoking; a leading cause of cancer death worldwide." },

  // Neurological
  { id: "stroke", name: "Stroke", category: "Neurological", affectedOrganIds: ["brain"], summary: "Sudden loss of brain function from blocked (ischaemic) or ruptured (haemorrhagic) cerebral blood vessels." },
  { id: "parkinsons", name: "Parkinson's disease", category: "Neurological", affectedOrganIds: ["brain"], summary: "Progressive loss of dopamine-producing neurons in the substantia nigra, causing tremor, stiffness and slowed movement." },
  { id: "alzheimers", name: "Alzheimer's disease", category: "Neurological", affectedOrganIds: ["brain"], summary: "Progressive neurodegenerative disease with amyloid plaques and tau tangles, the most common cause of dementia." },
  { id: "multiple_sclerosis", name: "Multiple sclerosis", category: "Neurological", affectedOrganIds: ["brain", "spinal_cord"], summary: "Damage to myelin, the coating of nerve fibres in the brain and spinal cord, which slows or blocks nerve messages." },
  { id: "epilepsy", name: "Epilepsy", category: "Neurological", affectedOrganIds: ["brain"], summary: "Tendency to recurrent unprovoked seizures caused by abnormal, synchronised neuronal activity." },
  { id: "spinal_cord_injury", name: "Spinal cord injury", category: "Neurological", affectedOrganIds: ["spinal_cord", "vertebral_column"], summary: "Damage to the spinal cord, often from vertebral trauma, causing loss of motor and sensory function below the level of injury." },

  // Endocrine
  { id: "hypothyroidism", name: "Hypothyroidism", category: "Endocrine", affectedOrganIds: ["thyroid"], summary: "Underactive thyroid producing too little T3/T4, leading to fatigue, weight gain and cold intolerance; often autoimmune (Hashimoto's)." },
  { id: "hyperthyroidism", name: "Hyperthyroidism", category: "Endocrine", affectedOrganIds: ["thyroid"], summary: "Overactive thyroid causing weight loss, palpitations and heat intolerance; Graves' disease is the most common cause." },
  { id: "diabetes_type1", name: "Type 1 diabetes", category: "Endocrine", affectedOrganIds: ["pancreas"], summary: "Autoimmune destruction of pancreatic beta cells leading to absolute insulin deficiency and high blood glucose." },
  { id: "diabetes_type2", name: "Type 2 diabetes", category: "Endocrine", affectedOrganIds: ["pancreas"], summary: "The body does not use insulin well and cannot make enough of it, so blood glucose rises." },

  // Digestive
  { id: "gerd", name: "Gastro-oesophageal reflux disease", category: "Digestive", affectedOrganIds: ["esophagus", "stomach"], summary: "Stomach acid repeatedly flows back into the oesophagus through a weak lower sphincter, causing heartburn and mucosal injury." },
  { id: "peptic_ulcer", name: "Peptic ulcer disease", category: "Digestive", affectedOrganIds: ["stomach", "small_intestine"], summary: "Erosions of the stomach or duodenal lining, commonly linked to Helicobacter pylori infection or NSAID use." },
  { id: "cirrhosis", name: "Cirrhosis", category: "Digestive", affectedOrganIds: ["liver"], summary: "Late-stage scarring of the liver from chronic injury (e.g. alcohol, viral hepatitis, fatty liver), impairing liver function." },
  { id: "hepatitis", name: "Viral hepatitis", category: "Digestive", affectedOrganIds: ["liver"], summary: "Inflammation of the liver caused by hepatitis viruses (A–E); B and C can become chronic." },
  { id: "pancreatitis", name: "Pancreatitis", category: "Digestive", affectedOrganIds: ["pancreas"], summary: "Inflammation of the pancreas, most often from gallstones or alcohol, with severe upper abdominal pain." },
  { id: "inflammatory_bowel_disease", name: "Inflammatory bowel disease", category: "Digestive", affectedOrganIds: ["small_intestine", "large_intestine"], summary: "Long-term inflammation of the digestive tract from an abnormal immune response. Crohn's disease and ulcerative colitis are the main forms." },
  { id: "crohns", name: "Crohn's disease", category: "Digestive", affectedOrganIds: ["small_intestine", "large_intestine"], summary: "Chronic inflammatory bowel disease that can affect any part of the gut, typically the terminal ileum and colon." },
  { id: "appendicitis", name: "Appendicitis", category: "Digestive", affectedOrganIds: ["large_intestine"], summary: "Acute inflammation of the vermiform appendix, usually requiring surgical removal." },
  { id: "colorectal_cancer", name: "Colorectal cancer", category: "Oncological", affectedOrganIds: ["large_intestine"], summary: "Malignant tumour of the colon or rectum, usually developing from adenomatous polyps." },
  { id: "dental_caries", name: "Dental caries", category: "Dental", affectedOrganIds: ["teeth"], summary: "Bacterial acid production demineralises enamel and dentine, forming cavities." },

  // Urinary / haematological
  { id: "kidney_stones", name: "Kidney stones", category: "Renal & urinary", affectedOrganIds: ["kidney_left", "kidney_right"], summary: "Crystal aggregates forming in the kidney that can obstruct the urinary tract and cause renal colic." },
  { id: "ckd", name: "Chronic kidney disease", category: "Renal & urinary", affectedOrganIds: ["kidney_left", "kidney_right"], summary: "Gradual loss of kidney function, most often due to diabetes or hypertension." },
  { id: "cystitis", name: "Cystitis (lower UTI)", category: "Renal & urinary", affectedOrganIds: ["urinary_bladder"], summary: "Bacterial infection of the bladder causing frequent, painful urination." },
  { id: "splenomegaly", name: "Splenomegaly", category: "Haematological", affectedOrganIds: ["spleen"], summary: "Enlargement of the spleen, seen in infections, liver disease, blood cancers and haemolytic disorders." },

  // Musculoskeletal
  { id: "osteoporosis", name: "Osteoporosis", category: "Musculoskeletal", affectedOrganIds: ["vertebral_column", "pelvis", "femur_left", "femur_right", "forearm_bones_left", "forearm_bones_right"], summary: "Reduced bone mass and micro-architectural deterioration increasing fracture risk, especially of the spine, hip and wrist." },
  { id: "scoliosis", name: "Scoliosis", category: "Musculoskeletal", affectedOrganIds: ["vertebral_column", "rib_cage"], summary: "Lateral curvature of the spine with vertebral rotation, often first noticed in adolescence." },
  { id: "knee_osteoarthritis", name: "Knee osteoarthritis", category: "Musculoskeletal", affectedOrganIds: ["femur_left", "femur_right", "tibia_fibula_left", "tibia_fibula_right", "patella_left", "patella_right"], summary: "Degeneration of articular cartilage and remodelling of bone in the knee, causing pain and stiffness." },
  { id: "hip_fracture", name: "Hip fracture", category: "Musculoskeletal", affectedOrganIds: ["femur_left", "femur_right", "pelvis"], summary: "Fracture of the proximal femur, typically after a fall in older adults with osteoporosis." },
  { id: "clavicle_fracture", name: "Clavicle fracture", category: "Musculoskeletal", affectedOrganIds: ["clavicle_left", "clavicle_right"], summary: "Common fracture, usually of the middle third, from a fall onto the shoulder or outstretched hand." },
  { id: "rotator_cuff_tear", name: "Rotator cuff tear", category: "Musculoskeletal", affectedOrganIds: ["scapula_left", "scapula_right", "humerus_left", "humerus_right"], summary: "Tear of the tendons stabilising the shoulder joint between the scapula and humeral head, causing pain and weakness." },
  { id: "carpal_tunnel", name: "Carpal tunnel syndrome", category: "Musculoskeletal", affectedOrganIds: ["hand_bones_left", "hand_bones_right"], summary: "Compression of the median nerve in the tunnel formed by the carpal bones, causing numbness and tingling of the fingers." },
  { id: "plantar_fasciitis", name: "Plantar fasciitis", category: "Musculoskeletal", affectedOrganIds: ["foot_bones_left", "foot_bones_right"], summary: "Degeneration and inflammation of the plantar fascia at its attachment to the calcaneus, causing heel pain." },
  { id: "biceps_tendon_rupture", name: "Biceps tendon rupture", category: "Musculoskeletal", affectedOrganIds: ["biceps_brachii_left", "biceps_brachii_right"], summary: "Tear of a biceps tendon, most often the long head at the shoulder, causing a visible bulge and weakness." },
  { id: "quadriceps_strain", name: "Quadriceps strain", category: "Musculoskeletal", affectedOrganIds: ["quadriceps_left", "quadriceps_right"], summary: "Partial or complete tear of quadriceps fibres, commonly rectus femoris during sprinting or kicking." },

  // Dermatological
  { id: "melanoma", name: "Melanoma", category: "Oncological", affectedOrganIds: ["skin"], summary: "Malignant tumour of melanocytes; UV exposure is the main risk factor and early detection is key." },
  { id: "psoriasis", name: "Psoriasis", category: "Dermatological", affectedOrganIds: ["skin"], summary: "Chronic immune-mediated disease with thickened, scaly plaques caused by rapid keratinocyte turnover." },
];

export function diseasesFor(organId: string): DiseaseInfo[] {
  return DISEASES.filter((d) => d.affectedOrganIds.includes(organId));
}
