import type { MuscleId, PathwayId, SimId } from "./simStore";

/**
 * Living Human learning content. Figures are textbook values for a healthy resting adult,
 * taken from the sources listed with each simulation (OpenStax Anatomy & Physiology 2e,
 * CC BY 4.0; NHLBI; MedlinePlus). They describe typical physiology, not any person.
 */

export interface Source {
  title: string;
  publisher: string;
  url: string;
}
export interface Quiz {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}
export interface Lesson {
  what: string;
  how: string[];
  why: string;
  terms: { term: string; def: string }[];
  quiz: Quiz[];
}
export interface Structure {
  name: string;
  role: string;
  /** Whether the structure exists as a mesh in the model, or is drawn schematically. */
  inModel: boolean;
}
export interface SimContent {
  id: SimId;
  index: string;
  title: string;
  short: string;
  accent: string;
  structures: Structure[];
  beginner: Lesson;
  advanced: Lesson;
  /** What the visualization does and where it simplifies. */
  model: string[];
  sources: Source[];
  highlight: string[];
  /** Structures hidden while this simulation runs (e.g. the rib cage in front of the heart). */
  hide?: string[];
  frame: { organIds: string[]; direction?: [number, number, number]; zoom?: number };
}

const OS = "https://openstax.org/books/anatomy-and-physiology-2e/pages/";
const OPENSTAX = "OpenStax, Anatomy & Physiology 2e (CC BY 4.0)";

export const SIMS: SimContent[] = [
  {
    id: "heartbeat",
    index: "01",
    title: "Heartbeat",
    short: "The cardiac cycle: systole and diastole",
    accent: "#d48a86",
    highlight: ["heart", "aorta"],
    hide: ["rib_cage"],
    frame: { organIds: ["heart"], direction: [0.15, 0.08, 1], zoom: 1.5 },
    structures: [
      { name: "Atria", role: "Receive returning blood and top up the ventricles.", inModel: true },
      { name: "Ventricles", role: "Pump blood to the lungs (right) and the body (left).", inModel: true },
      { name: "AV and semilunar valves", role: "Keep blood moving one way; their closing makes the heart sounds.", inModel: false },
      { name: "Sinoatrial (SA) node", role: "The natural pacemaker that starts each beat.", inModel: false },
    ],
    beginner: {
      what: "Your heart is a muscular pump that squeezes (systole) and relaxes (diastole) in a repeating cycle. One cycle is one heartbeat.",
      how: [
        "A small group of pacemaker cells, the SA node, sends an electrical signal.",
        "The upper chambers (atria) contract first and push a little extra blood into the lower chambers.",
        "The lower chambers (ventricles) contract strongly. Valves snap shut behind the blood and it leaves through the arteries.",
        "The ventricles relax and fill again while the atria collect blood from the veins.",
      ],
      why: "Every cell needs a steady supply of oxygen and nutrients. The heart's rhythm keeps blood moving all the time, and its rate can rise or fall with what the body needs.",
      terms: [
        { term: "Systole", def: "The contraction phase, usually meaning the ventricles." },
        { term: "Diastole", def: "The relaxation phase, when the chambers fill." },
        { term: "Heart rate", def: "Beats per minute. 60–100 is the usual resting range for adults (MedlinePlus)." },
        { term: "Pacemaker", def: "The SA node, which sets the rhythm." },
      ],
      quiz: [
        {
          q: "Which chambers contract first in each heartbeat?",
          options: ["The ventricles", "The atria", "Both at once"],
          answer: 1,
          explain: "The atria contract first (atrial systole), then the ventricles.",
        },
        {
          q: "What is happening during diastole?",
          options: ["The heart muscle relaxes and the chambers fill", "Blood is pushed into the aorta", "The valves stop working"],
          answer: 0,
          explain: "Diastole is the relaxation and filling phase.",
        },
      ],
    },
    advanced: {
      what: "The cardiac cycle runs from the start of one atrial systole to the next. At 75 bpm a cycle lasts about 0.8 s: atrial systole about 100 ms, ventricular systole about 270 ms and ventricular diastole about 430 ms (OpenStax 19.3).",
      how: [
        "SA node depolarisation spreads across the atria (P wave on the ECG), and the atria contract.",
        "The AV node delays the impulse by about 100 ms so the atria can finish emptying (OpenStax 19.2).",
        "Ventricular depolarisation (QRS) starts systole. Isovolumetric contraction: pressure rises with all four valves closed, and the AV valves closing gives S1.",
        "Ventricular ejection: once ventricular pressure exceeds arterial pressure, the semilunar valves open and blood is ejected.",
        "Repolarisation (T wave) leads into relaxation. Isovolumetric relaxation: the semilunar valves close (S2) and pressure falls.",
        "Ventricular filling: the AV valves open and most filling happens passively, before the next atrial systole.",
      ],
      why: "Most of the cycle at rest is diastole. As heart rate rises, diastole shortens much more than systole, which limits filling time at very high rates. This is one reason the coronary circulation, which flows mainly in diastole, matters so much.",
      terms: [
        { term: "Isovolumetric contraction", def: "Ventricular pressure rises while all valves are closed, so volume does not change." },
        { term: "End-diastolic volume", def: "Blood in a ventricle just before it contracts." },
        { term: "Stroke volume", def: "Blood ejected per beat: end-diastolic minus end-systolic volume." },
        { term: "S1 / S2", def: "Heart sounds from the AV valves closing (S1) and the semilunar valves closing (S2)." },
      ],
      quiz: [
        {
          q: "During isovolumetric contraction…",
          options: ["the semilunar valves are open", "all four valves are closed", "the AV valves are open"],
          answer: 1,
          explain: "Pressure builds with every valve shut, so ventricular volume is unchanged.",
        },
        {
          q: "Raising the heart rate mainly shortens…",
          options: ["ventricular systole", "diastole", "both equally"],
          answer: 1,
          explain: "Systole shortens only slightly; most of the time saved comes out of diastole.",
        },
        {
          q: "What causes the second heart sound (S2)?",
          options: ["AV valves closing", "Semilunar valves closing", "Atrial contraction"],
          answer: 1,
          explain: "S2 marks the semilunar valves closing at the start of ventricular diastole.",
        },
      ],
    },
    model: [
      "The four chambers of the model's heart move separately: the atria contract in atrial systole, and the ventricles contract and shorten from apex to base in ventricular systole. This is a vertex deformation of the real mesh, not a scaled copy.",
      "Phase timings follow textbook resting proportions (≈100 / 270 / 430 ms at 75 bpm) and scale with the rate. The ECG trace is stylised.",
      "Valves, coronary vessels and wall thickening are not modelled.",
    ],
    sources: [
      { title: "19.3 Cardiac Cycle", publisher: OPENSTAX, url: `${OS}19-3-cardiac-cycle` },
      { title: "19.2 Cardiac Muscle and Electrical Activity", publisher: OPENSTAX, url: `${OS}19-2-cardiac-muscle-and-electrical-activity` },
      { title: "How the Heart Beats", publisher: "NHLBI, NIH", url: "https://www.nhlbi.nih.gov/health/heart/heart-beats" },
      { title: "Pulse", publisher: "MedlinePlus, NLM", url: "https://medlineplus.gov/ency/article/003399.htm" },
    ],
  },
  {
    id: "circulation",
    index: "02",
    title: "Blood circulation",
    short: "Pulmonary and systemic circuits",
    accent: "#c96a6a",
    // Lungs stay ghosted so the pulmonary flow inside them remains visible.
    highlight: ["heart", "aorta"],
    hide: ["rib_cage"],
    frame: { organIds: ["heart", "lung_left", "lung_right", "aorta"], direction: [0, 0.05, 1] },
    structures: [
      { name: "Heart", role: "Two pumps side by side: right for the lungs, left for the body.", inModel: true },
      { name: "Aorta", role: "Main artery carrying oxygenated blood from the left ventricle.", inModel: true },
      { name: "Lungs", role: "Capillaries around the alveoli load oxygen and unload carbon dioxide.", inModel: true },
      { name: "Venae cavae", role: "Large veins returning deoxygenated blood to the right atrium.", inModel: false },
      { name: "Pulmonary arteries and veins", role: "Carry blood to and from the lungs.", inModel: false },
    ],
    beginner: {
      what: "Blood travels in two connected loops. The pulmonary loop goes from the heart to the lungs and back. The systemic loop goes from the heart to the rest of the body and back.",
      how: [
        "Blood that has given up oxygen returns through the veins to the right side of the heart.",
        "The right ventricle pumps it to the lungs, where it picks up oxygen and gets rid of carbon dioxide.",
        "Oxygen-rich blood returns to the left side of the heart.",
        "The left ventricle pumps it through the aorta to every organ. There, oxygen moves into the tissues.",
      ],
      why: "Two loops mean blood is always refreshed in the lungs before it is sent out to the body. The left ventricle has a thicker wall because it pushes blood around the much larger systemic loop.",
      terms: [
        { term: "Artery", def: "Carries blood away from the heart." },
        { term: "Vein", def: "Carries blood back to the heart." },
        { term: "Capillary", def: "A tiny vessel where exchange with the tissues happens." },
        { term: "Oxygenated", def: "Blood rich in oxygen, leaving the lungs." },
      ],
      quiz: [
        {
          q: "Where does blood pick up oxygen?",
          options: ["In the right ventricle", "In the lung capillaries", "In the aorta"],
          answer: 1,
          explain: "Gas exchange happens between the alveoli and the lung capillaries.",
        },
        {
          q: "Which chamber pumps blood into the aorta?",
          options: ["Right ventricle", "Left atrium", "Left ventricle"],
          answer: 2,
          explain: "The left ventricle ejects into the aorta and the systemic circuit.",
        },
      ],
    },
    advanced: {
      what: "The circuits are in series, so each ventricle ejects the same volume over time. The pulmonary circuit runs at much lower pressure than the systemic circuit.",
      how: [
        "Superior and inferior venae cavae → right atrium → tricuspid valve → right ventricle.",
        "Pulmonary valve → pulmonary trunk → pulmonary arteries. In anatomy these are arteries, yet they carry deoxygenated blood.",
        "Alveolar capillaries: O₂ diffuses in (alveolar P(O₂) ≈ 104 mm Hg vs ≈ 40 mm Hg in arriving blood); CO₂ diffuses out (≈ 45 vs 40 mm Hg) (OpenStax 22.4).",
        "Pulmonary veins (oxygenated) → left atrium → mitral valve → left ventricle → aortic valve → aorta.",
        "Systemic arteries → arterioles → capillaries, where O₂ is unloaded to tissues (P(O₂) ≈ 40 mm Hg) → venules → veins → venae cavae.",
      ],
      why: "Because the circuits are in series, a problem on one side backs up into the other. For example, left-sided heart failure raises pressure in the pulmonary circulation.",
      terms: [
        { term: "Pulmonary circuit", def: "Right ventricle → lungs → left atrium." },
        { term: "Systemic circuit", def: "Left ventricle → body → right atrium." },
        { term: "Partial pressure", def: "The share of total gas pressure exerted by one gas; diffusion follows its gradient." },
        { term: "Pulsatile flow", def: "Arterial flow surges with each ejection and is steadier in the veins." },
      ],
      quiz: [
        {
          q: "The pulmonary arteries carry…",
          options: ["oxygenated blood", "deoxygenated blood", "lymph"],
          answer: 1,
          explain: "Arteries are defined by direction (away from the heart), not oxygen content.",
        },
        {
          q: "O₂ moves from the alveoli into blood because…",
          options: ["it is actively pumped", "alveolar P(O₂) is higher than capillary P(O₂)", "CO₂ pushes it in"],
          answer: 1,
          explain: "Gas exchange is diffusion down partial-pressure gradients.",
        },
      ],
    },
    model: [
      "Particle flow is a teaching animation. It surges during ventricular ejection, but speeds, volumes and transit times are not to scale (a real circuit takes on the order of a minute).",
      "Red and blue follow the diagram convention. Deoxygenated blood is actually dark red, not blue.",
      "The model includes the heart, aorta and lungs. The venae cavae, pulmonary vessels and limb vessels are schematic curves between real anatomical landmarks.",
    ],
    sources: [
      { title: "20.5 Circulatory Pathways", publisher: OPENSTAX, url: `${OS}20-5-circulatory-pathways` },
      { title: "22.4 Gas Exchange", publisher: OPENSTAX, url: `${OS}22-4-gas-exchange` },
      { title: "How Blood Flows through the Heart", publisher: "NHLBI, NIH", url: "https://www.nhlbi.nih.gov/health/heart/blood-flow" },
    ],
  },
  {
    id: "breathing",
    index: "03",
    title: "Breathing",
    short: "Ventilation and gas exchange",
    accent: "#65d6e8",
    // The rib cage stays ghosted (it still expands) so the lungs and diaphragm are visible.
    highlight: ["lung_left", "lung_right", "trachea"],
    frame: { organIds: ["lung_left", "lung_right", "rib_cage"], direction: [0.25, 0.05, 1] },
    structures: [
      { name: "Diaphragm", role: "The main breathing muscle; it flattens downwards when it contracts.", inModel: false },
      { name: "External intercostals", role: "Lift the ribs up and out during inspiration.", inModel: false },
      { name: "Rib cage", role: "Expands to enlarge the thoracic cavity.", inModel: true },
      { name: "Lungs and alveoli", role: "Expand passively; gas exchange happens in the alveoli.", inModel: true },
      { name: "Trachea", role: "Airway carrying air to the bronchi.", inModel: true },
    ],
    beginner: {
      what: "Breathing moves air in and out of the lungs. Breathing in (inhalation) uses muscles. Quiet breathing out (exhalation) mostly happens on its own as the muscles relax.",
      how: [
        "The diaphragm contracts and moves down. The muscles between the ribs lift the ribs up and out.",
        "The chest gets bigger, so the pressure inside the lungs drops and air flows in.",
        "In the tiny air sacs (alveoli), oxygen passes into the blood and carbon dioxide passes out.",
        "The muscles relax, the lungs spring back, and air flows out.",
      ],
      why: "Your cells use oxygen to release energy and produce carbon dioxide as waste. Breathing keeps fresh air in the lungs so that exchange can continue.",
      terms: [
        { term: "Inhalation", def: "Breathing in (inspiration)." },
        { term: "Exhalation", def: "Breathing out (expiration)." },
        { term: "Alveoli", def: "Tiny air sacs where gas exchange happens." },
        { term: "Breathing rate", def: "Breaths per minute. About 12–18 for adults at rest (OpenStax 22.3)." },
      ],
      quiz: [
        {
          q: "When you breathe in, the diaphragm…",
          options: ["relaxes and rises", "contracts and moves down", "does not move"],
          answer: 1,
          explain: "Contraction flattens and lowers the diaphragm, enlarging the chest.",
        },
        {
          q: "Quiet exhalation is mostly…",
          options: ["passive", "powered by the diaphragm pushing up", "powered by the lungs"],
          answer: 0,
          explain: "The muscles relax and elastic recoil pushes air out; no extra energy is needed.",
        },
      ],
    },
    advanced: {
      what: "Ventilation follows Boyle's law: enlarging the thoracic cavity lowers intrapulmonary pressure below atmospheric pressure, so air flows in. Quiet breathing moves a tidal volume of about 500 mL (OpenStax 22.3).",
      how: [
        "The respiratory centres in the brainstem drive the diaphragm (phrenic nerve) and the external intercostals.",
        "The diaphragm descends and the ribs rise (pump-handle and bucket-handle movements), increasing thoracic volume.",
        "The lungs, held to the chest wall by the pleural seal, expand with it. Intrapulmonary pressure falls a few mm Hg below atmospheric pressure and air enters.",
        "At the alveolar–capillary membrane, O₂ and CO₂ diffuse down their partial-pressure gradients.",
        "Quiet expiration is passive elastic recoil. Forced expiration recruits the internal intercostals and abdominal muscles.",
      ],
      why: "Ventilation sets alveolar gas composition, and with it blood O₂ and CO₂. CO₂ in turn sets blood pH, so breathing is also a fast acid–base control system.",
      terms: [
        { term: "Tidal volume", def: "Air moved in one quiet breath, ≈ 500 mL." },
        { term: "Boyle's law", def: "At constant temperature, gas pressure varies inversely with volume." },
        { term: "Pleura", def: "Membranes whose fluid-filled space couples the lungs to the chest wall." },
        { term: "Respiratory membrane", def: "Alveolar and capillary walls across which gases diffuse." },
      ],
      quiz: [
        {
          q: "Air flows into the lungs because…",
          options: ["the lungs actively expand", "intrapulmonary pressure falls below atmospheric pressure", "the trachea contracts"],
          answer: 1,
          explain: "The lungs are passive; the pressure gradient created by the chest moves air.",
        },
        {
          q: "Which muscles are added in forced expiration?",
          options: ["External intercostals", "Internal intercostals and abdominal muscles", "The diaphragm only"],
          answer: 1,
          explain: "Quiet expiration is passive; forced expiration recruits these muscles.",
        },
      ],
    },
    model: [
      "The lungs widen and lengthen downwards and the rib cage expands, as a vertex deformation of the real meshes. The motion is slightly exaggerated so it is visible.",
      "The model has no diaphragm mesh. The dome shown under the lungs is schematic: it lowers and flattens with inspiration.",
      "The cycle uses an inspiration-to-expiration ratio of about 1 : 2. Alveoli are microscopic and are shown in the schematic panel, not on the model.",
    ],
    sources: [
      { title: "22.3 The Process of Breathing", publisher: OPENSTAX, url: `${OS}22-3-the-process-of-breathing` },
      { title: "22.4 Gas Exchange", publisher: OPENSTAX, url: `${OS}22-4-gas-exchange` },
      { title: "How the Lungs Work — The Respiratory System", publisher: "NHLBI, NIH", url: "https://www.nhlbi.nih.gov/health/lungs/respiratory-system" },
    ],
  },
  {
    id: "neural",
    index: "04",
    title: "Neural signals",
    short: "Neurons, synapses and pathways",
    accent: "#9386d8",
    highlight: ["brain", "vertebral_column"],
    frame: { organIds: ["brain", "vertebral_column"], direction: [0.55, 0.1, 1] },
    structures: [
      { name: "Brain", role: "Motor and sensory cortex, thalamus and brainstem. The model shows the cortex surface, so the cortex points sit on it; the thalamus is not modelled and its point is placed by proportion.", inModel: true },
      { name: "Spinal cord", role: "Carries ascending and descending tracts inside the vertebral canal.", inModel: false },
      { name: "Vertebral column", role: "Protects the cord; shown to locate spinal segments.", inModel: true },
      { name: "Peripheral nerves", role: "Connect the cord and brainstem to muscles, skin and organs.", inModel: false },
    ],
    beginner: {
      what: "Nerve cells (neurons) send messages as electrical signals. Where two neurons meet, at a synapse, the message crosses using chemical messengers.",
      how: [
        "A signal starts in a neuron and travels along its long fibre, the axon.",
        "At the end of the axon, chemical messengers (neurotransmitters) are released into a tiny gap.",
        "They attach to the next cell and can start a new signal there.",
        "Chains of neurons form pathways: to muscles to make them move, and from the skin to tell the brain what you feel.",
      ],
      why: "Neural pathways let you move, sense your surroundings and control your organs, often in a fraction of a second.",
      terms: [
        { term: "Neuron", def: "A nerve cell that carries electrical signals." },
        { term: "Axon", def: "The long fibre that carries a signal away from the cell body." },
        { term: "Synapse", def: "The junction where one neuron passes a signal to another cell." },
        { term: "Neurotransmitter", def: "A chemical messenger released at a synapse." },
      ],
      quiz: [
        {
          q: "How does a signal cross most synapses?",
          options: ["As electricity jumping the gap", "By chemical messengers", "Through the blood"],
          answer: 1,
          explain: "At a chemical synapse, neurotransmitters carry the signal across the gap.",
        },
        {
          q: "In the knee-jerk reflex, does the signal need to reach the brain first?",
          options: ["Yes", "No, the spinal cord handles it"],
          answer: 1,
          explain: "The reflex arc closes in the spinal cord, which is why it is so fast.",
        },
      ],
    },
    advanced: {
      what: "Neurons rest at about −70 mV. A stimulus that depolarises the membrane to threshold (about −55 mV) triggers an all-or-none action potential peaking near +30 mV (OpenStax 12.4). Myelinated axons conduct by saltatory conduction.",
      how: [
        "Voltage-gated Na⁺ channels open (depolarisation), then K⁺ channels open (repolarisation, with brief hyperpolarisation).",
        "At the axon terminal, voltage-gated Ca²⁺ channels open. Ca²⁺ entry triggers exocytosis of transmitter vesicles.",
        "Transmitter binds postsynaptic receptors, producing excitatory or inhibitory potentials that sum at the next neuron.",
        "Motor pathway: upper motor neurons in the primary motor cortex descend in the corticospinal tract. Most cross at the pyramidal decussation in the medulla and synapse on lower motor neurons in the ventral horn.",
        "Dorsal column pathway: touch fibres ascend on the same side, synapse in the medulla, cross, relay in the thalamus and reach the somatosensory cortex.",
        "Patellar reflex: stretch of the quadriceps spindles → femoral nerve → one synapse in segments L2–L4 → motor neurons → quadriceps contracts.",
      ],
      why: "Where a pathway crosses explains clinical patterns: damage to the right motor cortex weakens the left side of the body. Reflex testing checks specific spinal segments.",
      terms: [
        { term: "Action potential", def: "An all-or-none reversal of membrane potential that propagates along the axon." },
        { term: "Saltatory conduction", def: "Action potentials jumping between nodes of Ranvier on myelinated axons." },
        { term: "Decussation", def: "Where a pathway crosses the midline." },
        { term: "Monosynaptic reflex", def: "A reflex arc with a single synapse between sensory and motor neurons." },
      ],
      quiz: [
        {
          q: "What triggers neurotransmitter release?",
          options: ["Na⁺ entering the terminal", "Ca²⁺ entering the terminal", "K⁺ leaving the terminal"],
          answer: 1,
          explain: "Ca²⁺ influx through voltage-gated channels triggers vesicle exocytosis.",
        },
        {
          q: "The right primary motor cortex mainly controls…",
          options: ["the right side of the body", "the left side of the body", "both sides equally"],
          answer: 1,
          explain: "Most corticospinal fibres cross at the pyramidal decussation.",
        },
        {
          q: "Vagus nerve activity at the SA node…",
          options: ["speeds the heart", "slows the heart", "has no effect"],
          answer: 1,
          explain: "Parasympathetic (vagal) input releases acetylcholine and slows the rate.",
        },
      ],
    },
    model: [
      "The brain, vertebral column, muscles and heart are real meshes. Peripheral nerves are not modelled, and only the female body has a spinal cord, so the pathways are schematic curves through anatomical landmarks (the spinal canal and nerve routes).",
      "Signals are slowed enormously so you can follow them: real conduction covers these distances in milliseconds.",
      "In the vagal pathway, the simulated heart rate dips briefly when the signal arrives. This is a simplified effect, not a measured response.",
    ],
    sources: [
      { title: "12.4 The Action Potential", publisher: OPENSTAX, url: `${OS}12-4-the-action-potential` },
      { title: "12.5 Communication Between Neurons", publisher: OPENSTAX, url: `${OS}12-5-communication-between-neurons` },
      { title: "14.2 Central Processing", publisher: OPENSTAX, url: `${OS}14-2-central-processing` },
      { title: "14.3 Motor Responses", publisher: OPENSTAX, url: `${OS}14-3-motor-responses` },
      { title: "15.1 Divisions of the Autonomic Nervous System", publisher: OPENSTAX, url: `${OS}15-1-divisions-of-the-autonomic-nervous-system` },
    ],
  },
  {
    id: "muscle",
    index: "05",
    title: "Muscle contraction",
    short: "From motor neuron to sarcomere",
    accent: "#e0b46c",
    highlight: [],
    frame: { organIds: [] },
    structures: [
      { name: "Skeletal muscle", role: "Pulls on bone through tendons when it contracts.", inModel: true },
      { name: "Bones and joints", role: "Act as levers; the joint is the pivot.", inModel: true },
      { name: "Motor neuron", role: "Signals the muscle at the neuromuscular junction.", inModel: false },
      { name: "Sarcomere", role: "The contractile unit, built from actin and myosin filaments.", inModel: false },
    ],
    beginner: {
      what: "Skeletal muscles move bones by pulling on them. A muscle can only pull, so muscles work in pairs: one bends a joint and its partner straightens it.",
      how: [
        "A nerve signal arrives at the muscle.",
        "Inside each muscle fibre, tiny protein filaments slide past each other and the fibre shortens.",
        "The muscle pulls on its tendon, which pulls on the bone it attaches to, and the joint moves.",
        "When the signal stops, the muscle relaxes and the partner muscle can move the joint back.",
      ],
      why: "Muscle contraction powers every movement, from walking to breathing, and also produces most of the body's heat.",
      terms: [
        { term: "Origin", def: "The muscle's attachment that stays more fixed." },
        { term: "Insertion", def: "The attachment on the bone that moves." },
        { term: "Antagonist", def: "A muscle with the opposite action." },
        { term: "Tendon", def: "Tough connective tissue joining muscle to bone." },
      ],
      quiz: [
        {
          q: "Can a muscle push a bone?",
          options: ["Yes", "No, muscles only pull"],
          answer: 1,
          explain: "Muscles only pull; antagonist pairs move joints both ways.",
        },
        {
          q: "What does the biceps brachii mainly do?",
          options: ["Straightens the elbow", "Bends (flexes) the elbow", "Moves the knee"],
          answer: 1,
          explain: "The biceps flexes the forearm at the elbow and helps supinate it (OpenStax 11.5).",
        },
      ],
    },
    advanced: {
      what: "Contraction follows excitation–contraction coupling and the sliding filament mechanism. Actin and myosin do not shorten themselves; they slide past each other, shortening each sarcomere.",
      how: [
        "Acetylcholine released at the neuromuscular junction depolarises the muscle fibre. The action potential spreads into the T-tubules.",
        "The sarcoplasmic reticulum releases Ca²⁺. Ca²⁺ binds troponin, which shifts tropomyosin off the binding sites on actin (OpenStax 10.3).",
        "Myosin heads form cross-bridges, perform a power stroke and detach when ATP binds. The cycle repeats while Ca²⁺ and ATP remain.",
        "Relaxation: acetylcholinesterase breaks down acetylcholine, Ca²⁺ is pumped back into the sarcoplasmic reticulum (using ATP), and tropomyosin covers the binding sites again.",
      ],
      why: "This chain explains muscle fatigue, the effects of drugs and toxins at the neuromuscular junction, and rigor mortis: without ATP, cross-bridges cannot detach.",
      terms: [
        { term: "Sarcomere", def: "The repeating contractile unit between two Z-discs." },
        { term: "Cross-bridge", def: "A myosin head bound to actin." },
        { term: "Troponin–tropomyosin", def: "The regulatory complex that Ca²⁺ switches on." },
        { term: "Isometric contraction", def: "Tension without change in muscle length or joint angle." },
      ],
      quiz: [
        {
          q: "What does Ca²⁺ bind to in skeletal muscle to allow contraction?",
          options: ["Myosin", "Troponin", "Actin directly"],
          answer: 1,
          explain: "Ca²⁺ binds troponin, moving tropomyosin off actin's binding sites.",
        },
        {
          q: "What is ATP needed for in the cross-bridge cycle?",
          options: ["Only attachment", "Detachment and re-cocking of the myosin head", "Nothing"],
          answer: 1,
          explain: "ATP binding releases myosin from actin, and its hydrolysis re-cocks the head.",
        },
      ],
    },
    model: [
      "The muscles are part of the anatomical model; in the female body they are adapted from a male one. The model has no skeleton rig, so joints cannot bend honestly. Activation is shown as tissue glow, like an isometric contraction, and the joint movement is described rather than animated.",
      "The sarcomere panel is a schematic, synchronised with the activation cycle.",
      "The antagonist muscles (triceps brachii, hamstrings) are not in the model.",
    ],
    sources: [
      { title: "10.3 Muscle Fiber Contraction and Relaxation", publisher: OPENSTAX, url: `${OS}10-3-muscle-fiber-contraction-and-relaxation` },
      { title: "10.2 Skeletal Muscle", publisher: OPENSTAX, url: `${OS}10-2-skeletal-muscle` },
      { title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs", publisher: OPENSTAX, url: `${OS}11-5-muscles-of-the-pectoral-girdle-and-upper-limbs` },
      { title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs", publisher: OPENSTAX, url: `${OS}11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs` },
    ],
  },
];

export const SIM_BY_ID = Object.fromEntries(SIMS.map((s) => [s.id, s])) as Record<SimId, SimContent>;

// ------------------------------------------------------------------ circulation walkthrough

export interface CirculationStep {
  title: string;
  text: string;
  blood: "oxy" | "deoxy" | "exchange";
  /** Path id prefix and the control points bounding this step on it. */
  segments: { paths: string; from: string[]; to: string[] }[];
  frame: string[];
}

export const CIRCULATION_STEPS: CirculationStep[] = [
  {
    title: "Return to the right atrium",
    text: "Deoxygenated blood from the body returns through the superior and inferior venae cavae.",
    blood: "deoxy",
    segments: [{ paths: "systemic", from: ["svc", "ivc-upper"], to: ["ra"] }],
    frame: ["heart", "lung_right"],
  },
  {
    title: "Right atrium → right ventricle",
    text: "Blood passes through the tricuspid valve into the right ventricle.",
    blood: "deoxy",
    segments: [{ paths: "pulmonary", from: ["ra"], to: ["rv"] }],
    frame: ["heart"],
  },
  {
    title: "To the lungs",
    text: "The right ventricle pumps blood through the pulmonary valve into the pulmonary arteries.",
    blood: "deoxy",
    segments: [{ paths: "pulmonary", from: ["rv"], to: ["lung-artery"] }],
    frame: ["heart", "lung_left", "lung_right"],
  },
  {
    title: "Gas exchange in the lungs",
    text: "In the alveolar capillaries, O₂ diffuses into the blood and CO₂ diffuses out.",
    blood: "exchange",
    segments: [{ paths: "pulmonary", from: ["lung-artery"], to: ["lung-vein"] }],
    frame: ["lung_left", "lung_right"],
  },
  {
    title: "Back to the left atrium",
    text: "Oxygenated blood returns through the pulmonary veins.",
    blood: "oxy",
    segments: [{ paths: "pulmonary", from: ["lung-vein"], to: ["la"] }],
    frame: ["heart", "lung_left", "lung_right"],
  },
  {
    title: "Left atrium → left ventricle",
    text: "Blood crosses the mitral valve into the left ventricle, the strongest chamber.",
    blood: "oxy",
    segments: [{ paths: "pulmonary", from: ["la"], to: ["lv"] }],
    frame: ["heart"],
  },
  {
    title: "Into the aorta",
    text: "The left ventricle ejects blood through the aortic valve, up the ascending aorta, around the arch and down the descending aorta.",
    blood: "oxy",
    segments: [
      { paths: "systemic-head", from: ["lv"], to: ["carotid"] },
      { paths: "systemic", from: ["lv"], to: ["bifurcation"] },
    ],
    frame: ["heart", "aorta"],
  },
  {
    title: "Systemic capillaries",
    text: "Arteries branch down to capillaries, where O₂ and nutrients pass to the tissues and CO₂ is collected.",
    blood: "exchange",
    segments: [{ paths: "systemic", from: ["capillaries-in"], to: ["capillaries-out"] }],
    frame: ["skull", "foot_bones_left", "foot_bones_right"],
  },
  {
    title: "Veins return the blood",
    text: "Venules join into veins that carry deoxygenated blood back to the venae cavae, and the loop begins again.",
    blood: "deoxy",
    segments: [{ paths: "systemic", from: ["capillaries-out"], to: ["svc", "ivc-upper"] }],
    frame: ["skull", "foot_bones_left", "foot_bones_right"],
  },
];

// ------------------------------------------------------------------ neural pathways and muscles

export const PATHWAYS: { id: PathwayId; title: string; short: string; frame: string[]; highlight: string[] }[] = [
  { id: "motor", title: "Voluntary movement", short: "Motor cortex → corticospinal tract → biceps", frame: ["brain", "biceps_brachii_left", "vertebral_column"], highlight: ["brain", "biceps_brachii_left", "vertebral_column"] },
  { id: "sensory", title: "Touch", short: "Fingertip → dorsal column → sensory cortex", frame: ["brain", "hand_bones_left", "vertebral_column"], highlight: ["brain", "hand_bones_left", "vertebral_column", "forearm_bones_left"] },
  { id: "reflex", title: "Knee-jerk reflex", short: "Stretch → spinal cord L2–L4 → quadriceps", frame: ["vertebral_column", "quadriceps_left", "patella_left"], highlight: ["vertebral_column", "quadriceps_left", "patella_left"] },
  { id: "vagal", title: "Vagus nerve → heart", short: "Brainstem → vagus → SA node slows the rate", frame: ["brain", "heart"], highlight: ["brain", "heart"] },
];

export interface MuscleInfo {
  id: MuscleId;
  title: string;
  meshes: string[];
  action: string;
  antagonist: string;
  joint: string;
  innervation: string;
  frame: string[];
  highlight: string[];
  /** Labels anchored to a fraction of a mesh's bounding box ([x, y, z]; +x is the body's left). */
  labels: { id: string; mesh: string; text: string; at: [number, number, number]; tone?: "muscle" | "neutral"; dx?: number; dy?: number }[];
}

export const MUSCLES: Record<MuscleId, MuscleInfo> = {
  biceps: {
    id: "biceps",
    title: "Biceps brachii",
    meshes: ["biceps_brachii_left", "biceps_brachii_right"],
    action: "Flexes the forearm at the elbow and helps supinate it; also assists shoulder flexion.",
    antagonist: "Triceps brachii (not in the model)",
    joint: "Elbow (and shoulder)",
    innervation: "Musculocutaneous nerve (C5–C6)",
    frame: ["scapula_left", "forearm_bones_left", "humerus_left"],
    highlight: ["biceps_brachii_left", "biceps_brachii_right", "scapula_left", "humerus_left", "forearm_bones_left"],
    labels: [
      { id: "belly", mesh: "biceps_brachii_left", text: "Biceps brachii · contracting", at: [0.55, 0.5, 1], tone: "muscle", dx: 40, dy: -6 },
      { id: "origin", mesh: "scapula_left", text: "Origin · scapula (supraglenoid tubercle, coracoid process)", at: [0.8, 0.9, 0.8], dx: 36, dy: 30 },
      { id: "insertion", mesh: "forearm_bones_left", text: "Insertion · radial tuberosity (radius)", at: [0.7, 0.9, 0.6], dx: 44, dy: 22 },
      { id: "joint", mesh: "humerus_left", text: "Elbow joint · pivot", at: [0.5, 0.02, 0.5], dx: -44, dy: -14 },
    ],
  },
  quadriceps: {
    id: "quadriceps",
    title: "Quadriceps femoris",
    meshes: ["quadriceps_left", "quadriceps_right"],
    action: "Extends the leg at the knee; rectus femoris also flexes the hip.",
    antagonist: "Hamstrings (not in the model)",
    joint: "Knee (and hip, for rectus femoris)",
    innervation: "Femoral nerve (L2–L4)",
    frame: ["pelvis", "quadriceps_left", "tibia_fibula_left"],
    highlight: ["quadriceps_left", "quadriceps_right", "femur_left", "patella_left", "tibia_fibula_left", "pelvis"],
    labels: [
      { id: "belly", mesh: "quadriceps_left", text: "Quadriceps femoris · contracting", at: [0.5, 0.55, 1], tone: "muscle", dx: 46, dy: 0 },
      { id: "origin", mesh: "pelvis", text: "Origin · ilium (rectus femoris) and femur (vasti)", at: [0.78, 0.55, 0.9], dx: 50, dy: -18 },
      { id: "patella", mesh: "patella_left", text: "Patella · in the quadriceps tendon", at: [0.5, 0.5, 1], dx: -46, dy: -6 },
      { id: "insertion", mesh: "tibia_fibula_left", text: "Insertion · tibial tuberosity via patellar ligament", at: [0.45, 0.92, 0.9], dx: 46, dy: 16 },
    ],
  },
};
