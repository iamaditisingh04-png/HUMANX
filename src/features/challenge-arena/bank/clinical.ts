import { getProfile } from "@/data/diseaseProfiles";
import { bookshelfUrl, PATHOLOGY } from "@/data/pathology";
import type { ArenaQuestion } from "../types";
import { LEVEL, os, set, type Level } from "./build";

/**
 * Clinical reasoning. The people are invented for teaching: nobody real is described, and no
 * case asks for a treatment. Each question is about a mechanism or a structure that the
 * condition's own HUMANX entry and its NCBI Bookshelf page cover.
 */
function teachingCase(diseaseId: string, l: Level, structure: string, scene: string, q: string, options: string[], explain: string): ArenaQuestion {
  const d = getProfile(diseaseId)!;
  const { bookshelf } = PATHOLOGY[d.id];
  return {
    id: `case-${d.id}`,
    category: "clinical",
    system: d.system,
    difficulty: LEVEL[l],
    topic: `disease:${d.id}`,
    structure,
    scene,
    q,
    explain,
    source: { label: `StatPearls: ${bookshelf.title}`, url: bookshelfUrl(bookshelf.id) },
    idea: `case-${d.id}`,
    type: "choice",
    options,
  };
}

const SHOULDER = set("skeletal", os("8.1 The Pectoral Girdle", "8-1-the-pectoral-girdle"));
const THYROID = set("endocrine", os("17.4 The Thyroid Gland", "17-4-the-thyroid-gland"));
const SPINE = set("skeletal", os("7.3 The Vertebral Column", "7-3-the-vertebral-column"));

export const CLINICAL: ArenaQuestion[] = [
  teachingCase("coronary_artery_disease", "i", "heart", "Sam, 58, feels chest tightness when climbing stairs. It fades with rest. A scan shows a narrowed coronary artery.", "Why does the tightness come on with effort?", ["The heart muscle needs more oxygen than the narrowed artery can deliver", "The lungs stop absorbing oxygen during exercise", "The aorta carries blood back into the heart", "The heart valves open in the wrong order"], "Plaque narrows the coronary arteries. During exertion, supply falls behind demand, which can cause chest pain (angina)."),
  teachingCase("asthma", "i", "lung", "Ravi, 12, starts to wheeze after breathing in smoke. Later the wheeze goes away.", "What narrows the airways during the attack?", ["Swollen lining, tight airway muscle and extra mucus", "Fluid filling the air sacs", "Destroyed walls between the air sacs", "A collapsed trachea"], "In asthma the lining becomes inflamed, smooth muscle tightens and mucus adds to the narrowing. The narrowing varies and can reverse."),
  teachingCase("pneumonia", "i", "lung", "Mei has a fever and a cough. A scan shows a patch of infection in one lung, and less oxygen than usual is reaching the blood.", "What best explains the low oxygen?", ["Fluid in the air sacs leaves less surface for gas exchange", "The diaphragm has stopped moving", "The heart has fewer chambers", "The airway muscle has torn"], "The infection fills air sacs with fluid or pus, which reduces the surface available for gas exchange."),
  teachingCase("copd", "a", "lung", "Alex, 66, smoked for decades and gets short of breath. A scan shows large air spaces where there should be many tiny ones.", "What has been lost?", ["The walls between the air sacs", "The cartilage of the trachea", "The pleura", "The ribs on one side"], "In emphysema, the walls between many air sacs are destroyed. The lungs become less elastic, and airflow is limited."),
  teachingCase("parkinsons", "a", "brain", "Jo, 70, has a resting tremor, stiff muscles and slow movements. Routine brain imaging looks normal.", "Which loss best explains the movement problems?", ["Dopamine-producing neurons in the substantia nigra", "Myelin in the spinal cord", "Motor neurons in the biceps", "Neurons of the visual cortex"], "Less dopamine reaches the basal ganglia. The changes are microscopic, so overall brain shape often looks normal."),
  teachingCase("multiple_sclerosis", "a", "brain", "Noor, 31, had blurred vision last year and now has a numb leg. A scan shows separate patches of damage in the brain and spinal cord.", "What has been damaged in those patches?", ["Myelin, the coating of nerve fibres", "The dura mater", "The walls of the ventricles", "The bones of the skull"], "The immune system attacks myelin, so messages between the brain and body slow down or are blocked."),
  teachingCase("alzheimers", "i", "brain", "Over several years, Lee, 79, has found it harder and harder to form new memories. Doctors find Alzheimer’s disease.", "Which region is among the first to be affected?", ["The hippocampus", "The cerebellum", "The spinal cord", "The occipital lobe"], "Neurons are lost first in memory-related areas such as the hippocampus and entorhinal cortex."),
  teachingCase("cirrhosis", "a", "liver", "Kim has long-standing scarring of the liver. An examination finds an enlarged spleen as well.", "How can a scarred liver enlarge the spleen?", ["Scarring raises the pressure in the portal vein", "The spleen takes over making bile", "Scar tissue spreads into the spleen", "The liver stops the spleen from filtering blood"], "Scar tissue obstructs blood flow through the liver. The raised pressure in the portal vein is called portal hypertension, and it can enlarge the spleen."),
  teachingCase("peptic_ulcer", "i", "stomach", "Dana has a burning pain in the upper abdomen. A test finds Helicobacter pylori.", "How can this infection lead to an ulcer?", ["It damages the protective lining, so acid and pepsin can injure it", "It turns stomach acid into bile", "It blocks the esophagus", "It makes the spleen larger"], "H. pylori infection and long-term use of NSAIDs are the most common reasons the lining loses its protection."),
  teachingCase("kidney_stones", "i", "kidney", "Chris has sudden, severe pain in the side. A scan shows a stone stuck in the ureter and a swollen kidney above it.", "Why is the kidney swollen?", ["Urine is held back above the stone", "The stone is growing inside the bladder", "The kidney is making blood cells", "The kidney has filled with air"], "The stone blocks the flow of urine. The trapped urine and the stuck stone cause severe pain."),
  teachingCase("ckd", "a", "kidney", "Pat has had high blood pressure for years. A urine test finds protein that should have stayed in the blood.", "Which structures are damaged?", ["The kidney’s filters", "The muscle wall of the bladder", "The ureters", "The urethra"], "Damaged filters let protein leak from the blood into the urine. Waste and extra fluid can then build up in the body."),
  teachingCase("diabetes_type1", "i", "pancreas", "Robin, 11, is very thirsty and has lost weight. Blood glucose is high, and almost no insulin can be measured.", "What best explains the missing insulin?", ["The immune system has destroyed the insulin-making cells", "The liver has used all the insulin", "The bladder has stored the insulin", "The thyroid has stopped making insulin"], "In type 1 diabetes the immune system destroys the insulin-making beta cells of the pancreas."),
  teachingCase("diabetes_type2", "a", "pancreas", "Morgan has a high blood glucose level, yet the insulin level is higher than normal too.", "What best explains both findings?", ["The cells respond poorly to insulin, so the pancreas makes more", "The immune system has destroyed all the insulin-making cells", "The pancreas has stopped making digestive enzymes", "Insulin raises the blood glucose level"], "This is insulin resistance. The pancreas makes more insulin at first, then cannot keep up."),
  teachingCase("hypertension", "i", "heart", "Ash feels well, but blood pressure has been high for years. A scan shows that the heart has been overworked.", "Why does high blood pressure strain the heart?", ["The heart must pump against a higher pressure", "The heart receives blood from fewer veins", "The lungs push on the heart", "The blood contains fewer cells"], "Hypertension usually causes no symptoms, yet over time it strains the heart and damages blood vessels."),
  teachingCase("atherosclerosis", "a", "aorta", "Terry has plaque in several arteries. One artery that was only partly narrowed is suddenly blocked completely.", "What most likely happened?", ["The plaque broke open and a blood clot formed", "The artery wall became thinner", "The artery turned into a vein", "The plaque dissolved into the blood"], "A ruptured plaque can trigger a clot that suddenly blocks the artery."),
  teachingCase("inflammatory_bowel_disease", "a", "small_intestine", "Jamie has long-term bowel inflammation. Tissue samples show inflammation through the full thickness of the wall at the end of the small intestine.", "Which condition does this pattern fit?", ["Crohn’s disease", "Ulcerative colitis", "A gastric ulcer", "Cirrhosis"], "Crohn’s disease can involve the full thickness of the wall in any part of the tract. Ulcerative colitis affects the inner lining of the large intestine."),
  SHOULDER.choice("case-clavicle", "i", "clinical", "Which bone is most likely broken?", ["The clavicle", "The scapula", "The humerus", "The radius"], "The clavicle often breaks in a fall onto outstretched arms. If the break is complete, the shoulder drops under the weight of the upper limb.", { structure: "clavicle", scene: "Casey falls onto outstretched arms. One shoulder has dropped, and Casey supports that arm with the other hand." }),
  SPINE.choice("case-disc", "a", "clinical", "What most likely explains the pain?", ["A herniated disc in the lower lumbar spine", "A broken rib", "A fractured patella", "An enlarged spleen"], "Discs L4/L5 and L5/S1 herniate most often. This can cause sciatica: pain that radiates from the lower back down the thigh and into the leg.", { structure: "vertebral_column", scene: "Quinn bends forward to lift a heavy box. Since then, pain spreads from the lower back down the thigh and into the leg." }),
  THYROID.choice("case-goiter", "a", "clinical", "What best explains the enlarged gland?", ["Too little iodine in the diet, so colloid builds up", "Too much vitamin D in the skin", "Too much water in the blood", "Too much insulin in the blood"], "Without enough iodine the gland cannot make its hormones properly. Colloid accumulates and the gland enlarges, which is called a goiter.", { structure: "thyroid", scene: "Rowan lives where food contains little iodine. A swelling has appeared at the front of the neck, over the trachea." }),
];
