import type { SystemId } from "@/types/anatomy";

/**
 * Disease Explorer catalogue: a focused set of conditions.
 *
 * - Overview, causes, symptoms, diagnosis and treatment are NOT stored here: they are fetched
 *   live from MedlinePlus (NLM/NIH) and shown with attribution.
 * - `healthy` / `changes` are short HUMANX educational summaries of well-established anatomy
 *   and pathology, shown with links to the NIH pages that cover them in full.
 * - `affected` maps the condition onto structures that exist in the 3D model. HUMANX has no
 *   pathological 3D models: the viewer only highlights normal structures, and `modelNote`
 *   says what the model cannot show.
 */
export interface AffectedStructure {
  id: string;
  role: "primary" | "secondary";
  note: string;
}

export type Schematic = "artery" | "airway" | "alveoli" | "gut-wall";

export interface DiseaseProfile {
  id: string;
  name: string;
  system: SystemId;
  aliases: string[];
  /** MedlinePlus health-topic page; the API only accepts this exact page as a match. */
  medlinePlus: { term: string; url: string };
  /** PubMed query fragment (MeSH major topic). */
  mesh: string;
  nih: { label: string; url: string };
  affected: AffectedStructure[];
  healthy: string;
  changes: string[];
  modelNote: string;
  schematic: Schematic | null;
}

export const DISEASE_PROFILES: DiseaseProfile[] = [
  // ── Cardiovascular
  {
    id: "atherosclerosis",
    name: "Atherosclerosis",
    system: "cardiovascular",
    aliases: ["hardening of the arteries", "arterial plaque"],
    medlinePlus: { term: "atherosclerosis", url: "https://medlineplus.gov/atherosclerosis.html" },
    mesh: '"Atherosclerosis"[majr]',
    nih: { label: "NHLBI — Atherosclerosis", url: "https://www.nhlbi.nih.gov/health/atherosclerosis" },
    affected: [
      { id: "aorta", role: "primary", note: "A large artery where atherosclerotic plaque commonly develops." },
      { id: "heart", role: "secondary", note: "Plaque in the coronary arteries (coronary artery disease) reduces blood supply to the heart muscle." },
    ],
    healthy:
      "A healthy artery has a smooth inner lining (endothelium), an elastic, muscular wall and a wide open channel (lumen), so blood flows freely and the vessel can expand with each heartbeat.",
    changes: [
      "Plaque — made of fat, cholesterol, calcium and other substances in the blood — builds up in the inner wall of arteries.",
      "The wall thickens and stiffens and the lumen narrows, limiting the flow of oxygen-rich blood.",
      "Plaque can rupture and trigger a blood clot that may suddenly block the artery.",
    ],
    modelNote: "Atherosclerosis can affect arteries throughout the body. This model only contains the aorta and the heart, so only those are highlighted; plaque itself is not modelled.",
    schematic: "artery",
  },
  {
    id: "coronary_artery_disease",
    name: "Coronary artery disease",
    system: "cardiovascular",
    aliases: ["coronary heart disease", "CAD", "ischaemic heart disease"],
    medlinePlus: { term: "coronary artery disease", url: "https://medlineplus.gov/coronaryarterydisease.html" },
    mesh: '"Coronary Artery Disease"[majr]',
    nih: { label: "NHLBI — Coronary heart disease", url: "https://www.nhlbi.nih.gov/health/coronary-heart-disease" },
    affected: [
      { id: "heart", role: "primary", note: "The coronary arteries run over the heart's surface and supply the heart muscle." },
      { id: "aorta", role: "secondary", note: "The coronary arteries branch from the root of the aorta." },
    ],
    healthy:
      "The left and right coronary arteries branch from the aorta and run over the surface of the heart, delivering oxygen-rich blood to the heart muscle (myocardium).",
    changes: [
      "Atherosclerotic plaque builds up inside the coronary arteries and narrows them.",
      "Less oxygen-rich blood reaches the heart muscle, especially during exertion, which can cause chest pain (angina).",
      "A sudden blockage — usually a clot on a ruptured plaque — can damage heart muscle (heart attack).",
    ],
    modelNote: "The coronary arteries are not separate structures in this model, so the whole heart is highlighted.",
    schematic: "artery",
  },

  // ── Respiratory
  {
    id: "asthma",
    name: "Asthma",
    system: "respiratory",
    aliases: ["bronchial asthma"],
    medlinePlus: { term: "asthma", url: "https://medlineplus.gov/asthma.html" },
    mesh: '"Asthma"[majr]',
    nih: { label: "NHLBI — Asthma", url: "https://www.nhlbi.nih.gov/health/asthma" },
    affected: [
      { id: "lung_left", role: "primary", note: "Contains the bronchi and bronchioles where the airways narrow." },
      { id: "lung_right", role: "primary", note: "Contains the bronchi and bronchioles where the airways narrow." },
      { id: "trachea", role: "secondary", note: "Part of the conducting airway; asthma mainly narrows the smaller airways inside the lungs." },
    ],
    healthy:
      "Air travels from the trachea into branching bronchi and bronchioles. Their walls have a thin lining, a layer of smooth muscle and a little mucus, leaving the passage open for airflow.",
    changes: [
      "The airway lining becomes inflamed and swollen.",
      "Smooth muscle around the airways tightens (bronchoconstriction).",
      "Extra mucus is produced, narrowing the passage further.",
      "In long-standing asthma the airway wall can thicken (airway remodelling).",
    ],
    modelNote: "Bronchi and bronchioles sit inside the lung meshes and are not modelled separately.",
    schematic: "airway",
  },
  {
    id: "pneumonia",
    name: "Pneumonia",
    system: "respiratory",
    aliases: ["lung infection", "chest infection"],
    medlinePlus: { term: "pneumonia", url: "https://medlineplus.gov/pneumonia.html" },
    mesh: '"Pneumonia"[majr]',
    nih: { label: "NHLBI — Pneumonia", url: "https://www.nhlbi.nih.gov/health/pneumonia" },
    affected: [
      { id: "lung_left", role: "primary", note: "Air sacs in one or both lungs can be affected." },
      { id: "lung_right", role: "primary", note: "Air sacs in one or both lungs can be affected." },
    ],
    healthy:
      "The lungs contain millions of tiny, thin-walled air sacs (alveoli) wrapped in capillaries, where oxygen passes into the blood and carbon dioxide passes out.",
    changes: [
      "An infection — most often bacterial or viral — inflames the air sacs.",
      "Air sacs fill with fluid or pus, reducing the surface available for gas exchange.",
      "The change may involve a whole lobe (lobar pneumonia) or patches around the airways (bronchopneumonia).",
    ],
    modelNote: "Alveoli are microscopic, so the lungs are highlighted as whole organs.",
    schematic: "alveoli",
  },

  // ── Nervous
  {
    id: "parkinsons",
    name: "Parkinson's disease",
    system: "nervous",
    aliases: ["parkinsons", "PD"],
    medlinePlus: { term: "parkinson's disease", url: "https://medlineplus.gov/parkinsonsdisease.html" },
    mesh: '"Parkinson Disease"[majr]',
    nih: { label: "NINDS — Parkinson's disease", url: "https://www.ninds.nih.gov/health-information/disorders/parkinsons-disease" },
    affected: [{ id: "brain", role: "primary", note: "The substantia nigra in the midbrain loses dopamine-producing neurons." }],
    healthy:
      "In the midbrain, neurons of the substantia nigra make dopamine and send it to the basal ganglia — deep brain structures that help start and smooth voluntary movement.",
    changes: [
      "Dopamine-producing neurons in the substantia nigra gradually die, so less dopamine reaches the basal ganglia.",
      "Clumps of the protein alpha-synuclein (Lewy bodies) build up inside nerve cells.",
      "The key changes are microscopic; overall brain shape often looks normal on routine imaging.",
    ],
    modelNote: "The substantia nigra and basal ganglia are not separate structures in this model, so the whole brain is highlighted.",
    schematic: null,
  },
  {
    id: "alzheimers",
    name: "Alzheimer's disease",
    system: "nervous",
    aliases: ["alzheimers", "dementia"],
    medlinePlus: { term: "alzheimer's disease", url: "https://medlineplus.gov/alzheimersdisease.html" },
    mesh: '"Alzheimer Disease"[majr]',
    nih: { label: "NIA — Alzheimer's disease fact sheet", url: "https://www.nia.nih.gov/health/alzheimers-and-dementia/alzheimers-disease-fact-sheet" },
    affected: [{ id: "brain", role: "primary", note: "Memory-related regions such as the hippocampus are affected first." }],
    healthy: "The cerebral cortex and the hippocampus contain billions of connected neurons that support memory, language and reasoning.",
    changes: [
      "Amyloid-beta protein builds up into plaques between neurons.",
      "Tau protein forms tangles inside neurons.",
      "Neurons and their connections are lost, beginning in memory-related areas such as the hippocampus and entorhinal cortex.",
      "As the disease progresses, brain tissue shrinks (atrophy) and the fluid-filled ventricles enlarge.",
    ],
    modelNote: "The hippocampus and ventricles are not separate structures in this model, and atrophy is not modelled; the whole brain is highlighted.",
    schematic: null,
  },

  // ── Digestive
  {
    id: "cirrhosis",
    name: "Cirrhosis",
    system: "digestive",
    aliases: ["liver cirrhosis", "scarring of the liver"],
    medlinePlus: { term: "cirrhosis", url: "https://medlineplus.gov/cirrhosis.html" },
    mesh: '"Liver Cirrhosis"[majr]',
    nih: { label: "NIDDK — Cirrhosis", url: "https://www.niddk.nih.gov/health-information/liver-disease/cirrhosis" },
    affected: [
      { id: "liver", role: "primary", note: "Healthy liver tissue is replaced by scar tissue." },
      { id: "spleen", role: "secondary", note: "Raised pressure in the portal vein can enlarge the spleen." },
      { id: "esophagus", role: "secondary", note: "Portal hypertension can cause enlarged veins (varices) that may bleed." },
      { id: "stomach", role: "secondary", note: "Varices can also form in the stomach." },
    ],
    healthy:
      "A healthy liver is smooth and soft. Its tissue is organised into lobules that process nutrients, make proteins and bile, and filter blood arriving through the portal vein.",
    changes: [
      "Long-term injury replaces healthy liver tissue with scar tissue (fibrosis).",
      "Surviving liver cells form regenerative nodules, making the liver firm and lumpy; it is often shrunken in advanced disease.",
      "Scarring obstructs blood flow through the liver, raising pressure in the portal vein (portal hypertension).",
      "Portal hypertension can enlarge the spleen and cause varices in the esophagus and stomach.",
    ],
    modelNote: "The model shows a healthy liver; scarring, nodules and varices are not modelled.",
    schematic: null,
  },
  {
    id: "peptic_ulcer",
    name: "Peptic ulcer disease",
    system: "digestive",
    aliases: ["stomach ulcer", "duodenal ulcer", "gastric ulcer"],
    medlinePlus: { term: "peptic ulcer", url: "https://medlineplus.gov/pepticulcer.html" },
    mesh: '"Peptic Ulcer"[majr]',
    nih: { label: "NIDDK — Peptic ulcers", url: "https://www.niddk.nih.gov/health-information/digestive-diseases/peptic-ulcers-stomach-ulcers" },
    affected: [
      { id: "stomach", role: "primary", note: "Gastric ulcers form in the stomach lining." },
      { id: "small_intestine", role: "primary", note: "Duodenal ulcers form in the first part of the small intestine (duodenum)." },
    ],
    healthy:
      "The stomach and duodenum are lined by a mucous membrane covered in mucus and bicarbonate, which shields the wall from stomach acid and digestive enzymes.",
    changes: [
      "The protective lining is damaged — most often by Helicobacter pylori infection or long-term use of NSAIDs.",
      "Acid and pepsin erode an open sore (ulcer) into the lining of the stomach or duodenum.",
      "Deep ulcers can bleed or perforate the wall.",
    ],
    modelNote: "Ulcers are small mucosal defects and are not modelled; the stomach and small intestine are highlighted.",
    schematic: "gut-wall",
  },
];

export const DISEASE_SYSTEMS: SystemId[] = ["cardiovascular", "respiratory", "nervous", "digestive"];

export const PROFILE_BY_ID: Record<string, DiseaseProfile> = Object.fromEntries(DISEASE_PROFILES.map((d) => [d.id, d]));

export function getProfile(id: string | null | undefined): DiseaseProfile | null {
  return id ? PROFILE_BY_ID[id] ?? null : null;
}

/** Case-insensitive search over name and aliases. */
export function searchProfiles(term: string, system: SystemId | "all" = "all"): DiseaseProfile[] {
  const t = term.trim().toLowerCase().replace(/[’']/g, "");
  return DISEASE_PROFILES.filter(
    (d) =>
      (system === "all" || d.system === system) &&
      (!t || [d.name, ...d.aliases].some((n) => n.toLowerCase().replace(/[’']/g, "").includes(t))),
  );
}
