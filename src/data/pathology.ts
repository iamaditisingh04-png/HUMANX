/**
 * Pathology Lab content: short educational summaries, one entry per DiseaseProfile id.
 *
 * Every statement was written from the pages listed as references on the profile (MedlinePlus,
 * the NIH institute page) and the NCBI Bookshelf chapter named here (abstract read through the
 * NCBI E-utilities API). Summaries are HUMANX wording for teaching, not clinical guidance, and the
 * interface always shows them beside the links. The full MedlinePlus text is fetched live and
 * shown unchanged; it is never mixed into these summaries.
 *
 * Content only: simulations live in features/pathology-lab/simulation, drawing in .../scene.
 */

/** Simplified 3D mechanism scenes that exist. Conditions without one say so in the interface. */
export type SimulationId = "artery" | "airway" | "alveoli" | "lobule" | "stone";

export interface MechanismStage {
  title: string;
  text: string;
  /** Position on the simulation's 0–1 "stage of change" slider that illustrates this step. */
  at: number;
}

export interface Pathology {
  overview: string;
  causes: string[];
  stages: MechanismStage[];
  symptoms: string[];
  diagnosis: string;
  treatment: string;
  /** Another body system this condition is linked to, for "how does it relate" questions. */
  connection: string;
  bookshelf: { id: string; title: string };
  simulation: SimulationId | null;
}

export const PATHOLOGY: Record<string, Pathology> = {
  // ── Cardiovascular
  atherosclerosis: {
    overview: "Atherosclerosis is the build-up of plaque inside arteries. Over time the plaque hardens and narrows the artery, limiting the flow of oxygen-rich blood.",
    causes: [
      "The exact cause is unknown. It is thought to begin where the artery lining is damaged.",
      "Risk is raised by high blood pressure, high cholesterol, diabetes, smoking, a diet high in saturated fat, some inflammatory diseases, family history and increasing age.",
    ],
    stages: [
      { title: "The lining is damaged", text: "Cholesterol-carrying particles such as LDL settle beneath the artery's inner lining (endothelium), most often at branches and bends where flow is disturbed.", at: 0.12 },
      { title: "Inflammation draws in cells", text: "Blood cells travel to the damaged spot and release chemical signals. White blood cells take up the cholesterol and clump together, forming plaque.", at: 0.4 },
      { title: "Plaque grows and narrows the artery", text: "Fat, cholesterol, calcium and cells accumulate in the wall. The channel (lumen) becomes narrower, so less oxygen-rich blood gets through.", at: 0.75 },
      { title: "Plaque can break open", text: "If plaque ruptures, a blood clot can form on it and may suddenly block the artery. This can cause a heart attack or stroke.", at: 1 },
    ],
    symptoms: ["Often none in the early stages.", "Later symptoms depend on which artery is narrowed: for example chest pain from the coronary arteries, or leg pain when walking from the leg arteries."],
    diagnosis: "Clinicians combine medical and family history, a physical examination, blood tests such as cholesterol, and heart or blood-vessel tests.",
    treatment: "Plans generally include heart-healthy lifestyle changes, medicines that manage risk factors, and for some people procedures or surgery on the affected artery.",
    connection: "Narrowed arteries can reduce blood flow to the heart (cardiovascular), the brain (nervous) and the kidneys (urinary).",
    bookshelf: { id: "NBK507799", title: "Atherosclerosis" },
    simulation: "artery",
  },
  coronary_artery_disease: {
    overview: "Coronary artery disease is atherosclerosis in the coronary arteries, the vessels that bring blood and oxygen to the heart muscle.",
    causes: [
      "Plaque made of fat, cholesterol, calcium and other substances builds up inside the coronary arteries.",
      "Risk is raised by smoking, high blood pressure, high cholesterol, diabetes, inactivity, obesity, increasing age and a family history of early heart disease.",
    ],
    stages: [
      { title: "Plaque forms in a coronary artery", text: "The same process as atherosclerosis takes place in the arteries on the heart's surface.", at: 0.3 },
      { title: "Supply falls behind demand", text: "The narrowed artery cannot deliver enough oxygen when the heart works harder, so symptoms often appear with activity or stress.", at: 0.7 },
      { title: "A clot can block the artery", text: "A blood clot can suddenly stop blood flow to part of the heart and permanently damage the muscle: a heart attack.", at: 1 },
    ],
    symptoms: ["Chest pain, pressure or tightness that may spread to the neck, jaw, shoulder or arm (angina).", "Shortness of breath and unusual tiredness.", "Some people have no symptoms until a heart attack."],
    diagnosis: "Assessment covers symptoms, health and family history, risk factors, a physical examination, blood tests and heart tests.",
    treatment: "Heart-healthy lifestyle changes, medicines, procedures or surgery to improve blood flow, and cardiac rehabilitation, chosen with a clinician.",
    connection: "Weaker heart pumping can lead to heart failure, which affects breathing (respiratory) and fluid balance (urinary).",
    bookshelf: { id: "NBK564304", title: "Coronary Artery Disease" },
    simulation: "artery",
  },
  hypertension: {
    overview: "Hypertension means the force of blood against the artery walls stays too high. It usually causes no symptoms, yet over time it strains the heart and damages blood vessels.",
    causes: [
      "Primary (essential) hypertension, the most common type, has no single identifiable cause and usually develops with age.",
      "Secondary hypertension is caused by another condition, such as kidney disease, or by certain medicines.",
    ],
    stages: [
      { title: "Pressure stays raised", text: "Blood pressure normally rises and falls through the day. In hypertension, readings remain high on separate occasions.", at: 0 },
      { title: "Vessels thicken and stiffen", text: "Blood vessels naturally thicken and stiffen with age, which raises the risk of high blood pressure.", at: 0 },
      { title: "The heart works harder", text: "The heart has to pump against higher pressure, and over time this can lead to heart attack and heart failure.", at: 0 },
      { title: "Other organs are harmed", text: "High pressure damages small vessels, including those in the kidney's filters, and raises the risk of stroke and kidney failure.", at: 0 },
    ],
    symptoms: ["Usually none. Regular measurement is the only way to find it."],
    diagnosis: "Two or more cuff readings are taken at separate appointments. Systolic pressure is the number when the heart beats; diastolic is the number when it rests.",
    treatment: "Heart-healthy lifestyle changes, and medicines for some people. Treating the underlying cause can lower secondary hypertension.",
    connection: "The kidneys help control blood pressure, and high pressure damages the kidneys, so each can make the other worse.",
    bookshelf: { id: "NBK539859", title: "Essential Hypertension" },
    simulation: null,
  },

  // ── Respiratory
  asthma: {
    overview: "Asthma is a long-term disease in which the airways become inflamed and narrowed at times, making it harder to breathe out. The narrowing varies and can reverse.",
    causes: [
      "The exact cause is unknown; genes and environment both play a role.",
      "Attacks can be set off by triggers such as dust mites, pollen, pets, mould, cold air, infections, smoke, air pollution and exercise.",
    ],
    stages: [
      { title: "A trigger is breathed in", text: "The airways in asthma are over-sensitive and react strongly to things that are usually harmless.", at: 0.1 },
      { title: "The lining becomes inflamed", text: "The airway lining swells, taking up space inside the tube.", at: 0.4 },
      { title: "Muscle around the airway tightens", text: "Bands of smooth muscle squeeze the airway. This is bronchoconstriction.", at: 0.7 },
      { title: "Mucus adds to the narrowing", text: "Extra mucus collects in the already narrow passage, so air moves with difficulty and may whistle (wheeze). Over time, the airway walls can become thicker.", at: 1 },
    ],
    symptoms: ["Wheezing, chest tightness and shortness of breath.", "Coughing, especially at night or early in the morning.", "Severe attacks can be life-threatening."],
    diagnosis: "History, examination and lung function tests such as spirometry, sometimes before and after medicine or exposure to a substance that can tighten the airways.",
    treatment: "Avoiding triggers, quick-relief medicines that open the airways, and control medicines that reduce inflammation, set out in a personal plan with a clinician.",
    connection: "Allergic asthma is driven by the immune system's response to allergens.",
    bookshelf: { id: "NBK526018", title: "Asthma: Allergic, Nonallergic, and Environmental Phenotypes" },
    simulation: "airway",
  },
  pneumonia: {
    overview: "Pneumonia is an infection of one or both lungs that fills air sacs (alveoli) with fluid or pus.",
    causes: [
      "Bacteria are the most common cause. Viruses, fungi, and food or fluid breathed into the lungs can also cause it.",
      "Risk is higher at age 2 and under and 65 and over, with smoking, lung disease, a weakened immune system, or a hospital stay.",
    ],
    stages: [
      { title: "Germs reach the air sacs", text: "The body usually filters germs from the air. Sometimes they get into the lungs and cause an infection.", at: 0.1 },
      { title: "The immune system responds", text: "Immune cells attack the germs, and the walls of the air sacs become inflamed.", at: 0.4 },
      { title: "Air sacs fill with fluid", text: "Fluid and pus collect in the sacs, where air should be.", at: 0.75 },
      { title: "Less oxygen crosses into the blood", text: "Fluid-filled sacs cannot take part in gas exchange, so blood oxygen can fall when many are affected.", at: 1 },
    ],
    symptoms: ["Fever, chills and a cough, usually with phlegm.", "Shortness of breath, and chest pain when breathing or coughing.", "Older adults may have milder symptoms or become confused."],
    diagnosis: "History, listening to the lungs, a chest X-ray and blood tests. Other tests may look for the germ or measure blood oxygen.",
    treatment: "Depends on the germ. Antibiotics treat bacterial pneumonia but do not work for viral pneumonia. Some people need hospital care and oxygen.",
    connection: "Bacteria can spread from the lungs into the bloodstream (bacteraemia), which can affect other organs.",
    bookshelf: { id: "NBK534295", title: "Typical Bacterial Pneumonia" },
    simulation: "alveoli",
  },
  copd: {
    overview: "Chronic obstructive pulmonary disease (COPD) is a group of lung diseases, mainly emphysema and chronic bronchitis, that limit airflow and get worse over time.",
    causes: [
      "Usually long-term exposure to irritants that damage the lungs. Cigarette smoke is the main cause in the United States.",
      "Air pollution, chemical fumes and dusts contribute. Rarely, inherited alpha-1 antitrypsin deficiency plays a role.",
    ],
    stages: [
      { title: "Irritants damage the lungs", text: "Years of breathing in smoke or other irritants inflame the airways and air sacs.", at: 0 },
      { title: "Airways thicken and make more mucus", text: "The airway walls become thick and inflamed, and mucus can clog them. This is the chronic bronchitis part.", at: 0 },
      { title: "Air-sac walls are destroyed", text: "Walls between many air sacs break down and the sacs lose their stretch. This is emphysema.", at: 0 },
      { title: "Airflow stays limited", text: "Less air flows in and out. Unlike the variable narrowing of asthma, the limitation is persistent and progressive.", at: 0 },
    ],
    symptoms: ["Frequent cough, often with mucus.", "Wheezing, chest tightness and shortness of breath, especially with activity.", "Symptoms may be absent or mild at first."],
    diagnosis: "History, including smoking and exposure to irritants, with lung function tests, a chest X-ray or CT scan, and blood tests.",
    treatment: "There is no cure. Stopping smoking, medicines, pulmonary rehabilitation and oxygen therapy can ease symptoms and slow progress.",
    connection: "COPD also has effects outside the lungs, including on skeletal muscle and the cardiovascular system.",
    bookshelf: { id: "NBK559281", title: "Chronic Obstructive Pulmonary Disease (COPD)" },
    simulation: null,
  },

  // ── Nervous
  parkinsons: {
    overview: "Parkinson's disease is a progressive movement disorder in which nerve cells in the brain do not produce enough dopamine.",
    causes: ["Most cases have no known single cause and do not run in families. About 1 in 10 has a genetic cause.", "Environmental chemicals may play a role. It usually begins around age 60 and is more common in men."],
    stages: [
      { title: "Protein collects in nerve cells", text: "The protein alpha-synuclein builds up inside neurons as clumps called Lewy bodies. Changes may begin a decade or more before diagnosis.", at: 0 },
      { title: "Dopamine-producing cells are lost", text: "Neurons in the substantia nigra, deep in the midbrain, degenerate.", at: 0 },
      { title: "Movement signals are disturbed", text: "With less dopamine reaching the brain regions that control movement, starting and smoothing movements becomes difficult.", at: 0 },
    ],
    symptoms: ["Trembling, stiffness and slowness of movement, often starting on one side.", "Poor balance and coordination later on.", "Non-movement symptoms such as sleep problems, depression or constipation."],
    diagnosis: "There is no specific test. Clinicians rely on medical history and a neurological examination.",
    treatment: "There is no cure. Medicines can help symptoms, and deep brain stimulation helps some people with severe disease.",
    connection: "Alpha-synuclein is also found in nerve cells of the gut, which may relate to early constipation.",
    bookshelf: { id: "NBK470193", title: "Parkinson Disease" },
    simulation: null,
  },
  alzheimers: {
    overview: "Alzheimer's disease is the most common form of dementia in older people. It slowly damages memory, thinking and the ability to carry out daily activities.",
    causes: ["The cause is not fully understood. Age is the biggest risk factor.", "Family history, genes, some health conditions and lifestyle factors also influence risk."],
    stages: [
      { title: "Proteins accumulate", text: "Amyloid forms plaques between neurons, and tau forms tangles inside them.", at: 0 },
      { title: "Connections between neurons fail", text: "Neurons stop working well and lose their connections, first in areas involved in memory.", at: 0 },
      { title: "Neurons die and tissue shrinks", text: "Damage spreads to regions for language, reasoning and behaviour, and affected parts of the brain shrink.", at: 0 },
    ],
    symptoms: ["Trouble remembering recent events or names.", "Getting lost in familiar places and repeating questions.", "Later, difficulty speaking, reading, writing and self-care."],
    diagnosis: "History, tests of memory and thinking, questions about behaviour, and tests to rule out other causes. Specialists may use imaging or other markers.",
    treatment: "There is no cure. Some medicines may help symptoms for a time or slow progression in some people; support and care planning matter throughout.",
    connection: "It can affect behaviour, sleep and self-care, so support usually involves several health professions.",
    bookshelf: { id: "NBK499922", title: "Alzheimer Disease" },
    simulation: null,
  },
  multiple_sclerosis: {
    overview: "Multiple sclerosis (MS) damages myelin, the protective coating around nerve fibres in the brain and spinal cord, so messages slow down or are blocked.",
    causes: [
      "The exact cause is unknown. MS is widely thought to be autoimmune: the immune system mistakenly attacks myelin.",
      "Risk factors include past Epstein-Barr virus infection, smoking, low vitamin D, certain genes and family history. It is two to three times more common in women.",
    ],
    stages: [
      { title: "Immune cells enter nervous tissue", text: "Immune cells gather around small blood vessels in the brain and spinal cord and cause inflammation.", at: 0 },
      { title: "Myelin is stripped away", text: "The coating around nerve fibres breaks down (demyelination), leaving areas of damage called lesions.", at: 0 },
      { title: "Signals slow or stop", text: "Without myelin, nerve messages travel slowly or are blocked. Symptoms depend on where the lesion is.", at: 0 },
      { title: "Scarring and nerve loss", text: "Scar tissue forms and nerve cells can be lost, which may cause lasting disability.", at: 0 },
    ],
    symptoms: ["Blurred or double vision, or eye pain.", "Weakness, stiffness, numbness or tingling, and balance problems.", "Fatigue, bladder problems, and memory or thinking problems."],
    diagnosis: "There is no single test. History, a neurological examination, MRI, blood tests and sometimes examination of spinal fluid are combined.",
    treatment: "There is no cure. Disease-modifying medicines reduce relapses and slow MS, and other treatments and therapies help symptoms.",
    connection: "Nerve pathways control muscles and the bladder, so MS can affect movement and urination without those organs being diseased.",
    bookshelf: { id: "NBK499849", title: "Multiple Sclerosis" },
    simulation: null,
  },

  // ── Digestive
  cirrhosis: {
    overview: "Cirrhosis is scarring of the liver after long-term injury. Scar tissue replaces healthy tissue and partly blocks blood flow through the liver.",
    causes: ["The most common causes include alcohol-associated liver disease, a build-up of fat in the liver, and long-term hepatitis B or C.", "Inherited and autoimmune liver diseases are less common causes."],
    stages: [
      { title: "Repeated injury", text: "The liver is made of many small units called lobules. Each injury triggers repair, and early scarring (fibrosis) forms without loss of function.", at: 0.15 },
      { title: "Scar tissue spreads", text: "With continuing injury, bands of fibrous tissue build up between the lobules.", at: 0.5 },
      { title: "Normal architecture is lost", text: "Scar bands surround islands of surviving cells (nodules), and the regular lobule pattern is replaced.", at: 0.8 },
      { title: "Blood flow is obstructed", text: "Scar tissue slows blood passing through the liver and raises pressure in the portal vein (portal hypertension). The liver begins to fail.", at: 1 },
    ],
    symptoms: ["Often none at first.", "Easy bruising, swelling of the abdomen or legs, itching and yellowing of the skin (jaundice).", "Enlarged veins in the oesophagus and stomach, which can bleed suddenly."],
    diagnosis: "Blood tests, imaging tests and sometimes a liver biopsy.",
    treatment: "Scarring cannot usually be undone, but treating the cause can stop it getting worse. A liver transplant may be considered when the liver fails.",
    connection: "Portal hypertension can enlarge the spleen (lymphatic) and contribute to kidney failure (urinary).",
    bookshelf: { id: "NBK482419", title: "Hepatic Cirrhosis" },
    simulation: "lobule",
  },
  peptic_ulcer: {
    overview: "A peptic ulcer is a sore in the lining of the stomach or of the duodenum, the first part of the small intestine.",
    causes: ["Most are caused by infection with Helicobacter pylori or by long-term use of NSAIDs such as aspirin and ibuprofen.", "Stress and spicy foods do not cause ulcers, but can make them worse."],
    stages: [
      { title: "Protection is weakened", text: "H. pylori infection or NSAIDs make the lining more prone to damage.", at: 0 },
      { title: "Acid and pepsin injure the lining", text: "Stomach acid, helped by the enzyme pepsin, damages the exposed surface.", at: 0 },
      { title: "An open sore forms", text: "The break deepens through the lining (mucosa) and can reach the layer beneath, the submucosa.", at: 0 },
      { title: "Complications can follow", text: "Deep ulcers can bleed or make a hole through the wall (perforation).", at: 0 },
    ],
    symptoms: ["Burning stomach pain between meals or at night.", "Pain may ease briefly after eating or taking antacids, and can come and go for weeks."],
    diagnosis: "Blood, breath or stool tests for H. pylori. Endoscopy or X-ray is used to see the ulcer itself.",
    treatment: "Medicines that reduce stomach acid, and antibiotics when H. pylori is present. Surgery is needed only if ulcers do not heal.",
    connection: "Ulcers can bleed, so a digestive condition can also affect the blood and circulation (cardiovascular).",
    bookshelf: { id: "NBK534792", title: "Peptic Ulcer Disease" },
    simulation: null,
  },
  inflammatory_bowel_disease: {
    overview: "Inflammatory bowel disease (IBD) is long-term inflammation of the digestive tract caused by an abnormal immune response. The two main forms are ulcerative colitis and Crohn's disease.",
    causes: ["The exact cause is unknown. An abnormal immune reaction, genes, the gut microbiome and environment all seem to contribute.", "Smoking may double the risk of Crohn's disease. Stress and certain foods do not cause it, but can worsen symptoms."],
    stages: [
      { title: "An abnormal immune reaction", text: "The immune system reacts to microbes that normally live in the gut.", at: 0 },
      { title: "Inflammation persists", text: "Repeated episodes of inflammation damage the wall of the bowel.", at: 0 },
      { title: "Ulcerative colitis: the inner lining", text: "Inflammation and ulcers affect the inner lining of the large intestine, usually starting at the rectum.", at: 0 },
      { title: "Crohn's disease: the full thickness", text: "Inflammation can extend through the whole wall anywhere in the tract, most often the end of the small intestine and the colon. Blockages and abnormal connections (fistulas) may form.", at: 0 },
    ],
    symptoms: ["Diarrhoea, abdominal pain and cramping, sometimes with blood.", "Weight loss, tiredness and anaemia.", "Periods with few or no symptoms (remission) can alternate with flare-ups."],
    diagnosis: "Blood and stool tests, endoscopy of the bowel (such as colonoscopy) and imaging tests.",
    treatment: "There is no cure with medicine. Medicines reduce inflammation; some people need surgery.",
    connection: "IBD can also inflame the joints, eyes and skin.",
    bookshelf: { id: "NBK470312", title: "Inflammatory Bowel Disease (archived chapter)" },
    simulation: null,
  },

  // ── Urinary
  kidney_stones: {
    overview: "A kidney stone is a solid piece of material that forms in the kidney from substances in the urine. It can be as small as a grain of sand or as large as a pearl.",
    causes: ["Stones relate to a low volume of urine or high levels of stone-forming substances such as calcium, oxalate and uric acid.", "Family history and some medical conditions raise the risk. Calcium stones are the most common type."],
    stages: [
      { title: "Urine becomes concentrated", text: "Calcium, oxalate and other substances are normally dissolved in urine. High levels, or too little urine, let crystals form.", at: 0.15 },
      { title: "Crystals grow into a stone", text: "Crystals join other waste products and grow. Citrate in urine helps stop crystals turning into stones.", at: 0.5 },
      { title: "The stone moves and gets stuck", text: "Small stones often pass. A larger one can lodge in the ureter, the narrow tube from kidney to bladder.", at: 0.8 },
      { title: "Urine is held back", text: "The blockage stops urine draining and causes great pain. Repeated stones can damage the kidney.", at: 1 },
    ],
    symptoms: ["Severe pain in the back, side or groin.", "Blood in the urine, or a burning feeling when urinating.", "Fever, chills or vomiting need prompt medical attention."],
    diagnosis: "Urine, blood and imaging tests.",
    treatment: "Many stones pass on their own. Others are broken up with shock waves, removed with a thin scope, or removed by surgery.",
    connection: "An overactive parathyroid gland (endocrine) can raise blood calcium and lead to stones.",
    bookshelf: { id: "NBK442014", title: "Renal Calculi, Nephrolithiasis" },
    simulation: "stone",
  },
  ckd: {
    overview: "Chronic kidney disease (CKD) means the kidneys are damaged and cannot filter blood as well as they should. Damage usually builds up slowly over years.",
    causes: ["Diabetes and high blood pressure are the most common causes.", "Others include inherited, autoimmune and glomerular kidney diseases."],
    stages: [
      { title: "Filters are damaged", text: "High blood glucose or high blood pressure damages the tiny blood vessels and filters in the kidneys.", at: 0 },
      { title: "Protein leaks into urine", text: "Damaged filters let proteins such as albumin, which the body needs, pass from blood into urine.", at: 0 },
      { title: "Waste and fluid build up", text: "As filtering falls, waste and extra fluid stay in the body. Extra fluid can raise blood pressure further, creating a harmful cycle.", at: 0 },
      { title: "Kidney function may fail", text: "CKD can progress to kidney failure, when dialysis or a transplant is needed.", at: 0 },
    ],
    symptoms: ["Many people have none until the disease is advanced."],
    diagnosis: "Blood and urine tests are the only way to know. CKD is defined by kidney damage or reduced filtering (eGFR below 60) lasting at least 3 months.",
    treatment: "Treatment cannot cure CKD but may slow it: controlling blood pressure, blood glucose and cholesterol. Kidney failure is treated with dialysis or a transplant.",
    connection: "The kidneys help control blood pressure (cardiovascular) and make hormones (endocrine), so CKD affects both.",
    bookshelf: { id: "NBK535404", title: "Chronic Kidney Disease" },
    simulation: null,
  },

  // ── Endocrine
  diabetes_type1: {
    overview: "In type 1 diabetes the body makes little or no insulin, so glucose stays in the blood instead of entering cells for energy.",
    causes: ["The immune system attacks and destroys the insulin-making cells of the pancreas. Why this happens is not fully known.", "Genes and environmental factors may play a role. It often begins in children and young adults but can start at any age."],
    stages: [
      { title: "The immune system targets beta cells", text: "Beta cells in the pancreas make insulin. In type 1 diabetes the immune system attacks them.", at: 0 },
      { title: "Insulin runs out", text: "As beta cells are destroyed, quickly or gradually, little or no insulin is made.", at: 0 },
      { title: "Glucose stays in the blood", text: "Without insulin, glucose cannot enter cells normally. Cells lack energy while blood glucose rises.", at: 0 },
      { title: "The body burns fat instead", text: "The liver breaks down fat and produces ketones. If they build up quickly, diabetic ketoacidosis, a life-threatening emergency, can result.", at: 0 },
    ],
    symptoms: ["Great thirst and hunger, and urinating more often.", "Weight loss without trying, tiredness and blurred vision.", "Symptoms often start quickly, especially in children."],
    diagnosis: "Blood tests that measure glucose. Tests for autoantibodies can help identify type 1 diabetes.",
    treatment: "Daily insulin by injection or pump, with regular blood glucose monitoring, healthy eating and activity.",
    connection: "High blood glucose over time can harm the heart, kidneys, eyes and nerves.",
    bookshelf: { id: "NBK507713", title: "Type 1 Diabetes" },
    simulation: null,
  },
  diabetes_type2: {
    overview: "In type 2 diabetes the body does not use insulin well and cannot make enough to keep up, so blood glucose rises. It is the most common type of diabetes.",
    causes: ["Overweight or obesity, physical inactivity, genes and family history contribute.", "Risk rises with age, prediabetes, high blood pressure and diabetes during pregnancy. It can also occur in young people."],
    stages: [
      { title: "Cells respond poorly to insulin", text: "This is insulin resistance: more insulin is needed to move the same amount of glucose into cells.", at: 0 },
      { title: "The pancreas compensates", text: "At first the pancreas makes extra insulin, which can keep blood glucose near normal.", at: 0 },
      { title: "Insulin production falls behind", text: "Over time the beta cells cannot make enough insulin, and blood glucose rises.", at: 0 },
      { title: "Vessels and nerves are harmed", text: "Long-term high glucose damages blood vessels and nerves, affecting the eyes, kidneys, nerves and heart.", at: 0 },
    ],
    symptoms: ["Many people have none.", "Thirst, frequent urination, tiredness and blurred vision may develop slowly over years.", "Numbness in the feet or hands, or sores that do not heal."],
    diagnosis: "Blood tests: A1C (average glucose over about 3 months), fasting glucose or random glucose.",
    treatment: "Healthy eating and physical activity, with oral or injected medicines, including insulin, when needed.",
    connection: "It often occurs with high blood pressure and raises the risk of cardiovascular disease and chronic kidney disease.",
    bookshelf: { id: "NBK513253", title: "Type 2 Diabetes" },
    simulation: null,
  },
};

export const bookshelfUrl = (id: string) => `https://www.ncbi.nlm.nih.gov/books/${id}/`;
