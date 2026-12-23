import type { CheckQuestion } from "@/components/ui/QuestionCard";
import { SYSTEM_BY_ID } from "@/data/systems";
import { notesFor } from "@/features/dissection/content/structures";
import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";
import type { AnatomyVariant, LayerMode, SystemId } from "@/types/anatomy";

/**
 * Guided-tour script. Each step frames `focus`, highlights it and selects `select`
 * (which also fills the inspector). Text is standard introductory anatomy/physiology.
 */
export interface TourStep {
  chapter: string;
  title: string;
  /** Structures framed and highlighted. Empty = whole body. Ids missing from the model are skipped. */
  focus: string[];
  /** Structure shown in the inspector (defaults to the first focus id). */
  select?: string | null;
  layer: LayerMode;
  direction?: [number, number, number];
  zoom?: number;
  /** Structures taken away for this step, so the camera can look past them. */
  hide?: string[];
  beginner: string;
  advanced: string;
  /** A knowledge check instead of text; the tour waits for an answer. */
  question?: CheckQuestion;
}

export const TOUR_STEPS: TourStep[] = [
  {
    chapter: "Introduction",
    title: "The human body",
    focus: [],
    select: null,
    layer: "translucent",
    direction: [0, 0.05, 1],
    beginner:
      "Your body is built from organ systems that work as a team. Bones give it shape, muscles move it, and organs inside the chest and abdomen keep you alive by moving blood, air, food and waste.",
    advanced:
      "Cells form tissues, tissues form organs, and organs form eleven interacting systems. Homeostasis — keeping temperature, blood chemistry and pressure within narrow limits — depends on coordination by the nervous and endocrine systems.",
  },
  {
    chapter: "Brain & nervous system",
    title: "Brain",
    focus: ["brain"],
    layer: "translucent",
    direction: [0.6, 0.15, 1],
    beginner:
      "The brain is the body's control centre. It receives information from the senses, makes decisions and sends signals that move muscles and control organs.",
    advanced:
      "The cerebrum handles conscious perception, voluntary movement and higher cognition; the cerebellum coordinates movement and balance; the brainstem controls vital functions such as breathing and heart rate. Neurons communicate by electrical impulses and chemical synapses.",
  },
  {
    chapter: "Brain & nervous system",
    title: "Skull",
    focus: ["skull"],
    layer: "translucent",
    direction: [0.8, 0.1, 1],
    beginner: "The skull is a bony case that protects the brain. Its front part also forms the face and holds the teeth.",
    advanced:
      "The neurocranium encloses the brain and the viscerocranium forms the facial skeleton. Adult skull bones are joined by fibrous sutures; the brain is further cushioned by the meninges and cerebrospinal fluid.",
  },
  {
    chapter: "Heart & circulatory system",
    title: "Heart",
    focus: ["heart"],
    layer: "dissected",
    direction: [0.25, 0.1, 1],
    beginner:
      "The heart is a muscular pump about the size of a fist. It pushes blood to the lungs to pick up oxygen and then around the whole body.",
    advanced:
      "Four chambers form two pumps in series: the right heart drives the pulmonary circulation, the left heart the systemic circulation. Valves keep flow one-way, and the sinoatrial node sets the rhythm through the cardiac conduction system.",
  },
  {
    chapter: "Heart & circulatory system",
    title: "Aorta",
    focus: ["aorta", "heart"],
    select: "aorta",
    layer: "dissected",
    direction: [0.45, 0.05, 1],
    beginner: "The aorta is the body's largest artery. It carries oxygen-rich blood away from the heart to the rest of the body.",
    advanced:
      "Leaving the left ventricle, the aorta ascends, arches and descends through the thorax and abdomen. Its elastic wall stretches in systole and recoils in diastole, smoothing pressure and keeping blood flowing between beats.",
  },
  {
    chapter: "Lungs & respiratory system",
    title: "Trachea",
    focus: ["trachea"],
    layer: "dissected",
    direction: [0.5, 0.1, 1],
    beginner: "The trachea, or windpipe, is the tube that carries air from the throat down to the lungs.",
    advanced:
      "C-shaped cartilage rings keep the trachea open. It divides into the right and left main bronchi; its lining of ciliated cells and mucus traps particles and moves them back up towards the throat.",
  },
  {
    chapter: "Lungs & respiratory system",
    title: "Lungs",
    focus: ["lung_left", "lung_right"],
    select: "lung_right",
    layer: "dissected",
    direction: [0.3, 0.1, 1],
    beginner:
      "The two lungs fill most of the chest. When you breathe in, oxygen passes into the blood; when you breathe out, carbon dioxide leaves the body.",
    advanced:
      "Gas exchange takes place across the thin walls of the alveoli by diffusion. The right lung has three lobes and the left two, leaving room for the heart. Breathing is driven mainly by the diaphragm.",
  },
  {
    chapter: "Digestive system",
    title: "Oesophagus",
    focus: ["esophagus"],
    layer: "dissected",
    direction: [0.6, 0.05, 1],
    beginner: "The oesophagus is a muscular tube that carries swallowed food from the throat to the stomach.",
    advanced:
      "Waves of muscular contraction (peristalsis) move food downward. The lower oesophageal sphincter normally prevents stomach contents from flowing back; when it fails, reflux occurs.",
  },
  {
    chapter: "Digestive system",
    title: "Stomach",
    focus: ["stomach"],
    layer: "dissected",
    direction: [-0.2, 0.1, 1],
    beginner: "The stomach stores food and mixes it with acid and enzymes, turning it into a thick liquid.",
    advanced:
      "Gastric glands secrete hydrochloric acid and pepsinogen; the mucus layer protects the stomach wall. Partly digested food (chyme) is released gradually into the duodenum through the pyloric sphincter.",
  },
  {
    chapter: "Digestive system",
    title: "Liver",
    focus: ["liver"],
    layer: "dissected",
    direction: [0.3, 0.1, 1],
    beginner: "The liver is the largest organ inside the body. It makes bile to help digest fats and cleans many substances from the blood.",
    advanced:
      "The liver receives blood from both the hepatic artery and the portal vein. It metabolises nutrients and drugs, stores glycogen, synthesises plasma proteins such as albumin and clotting factors, and produces bile.",
  },
  {
    chapter: "Digestive system",
    title: "Pancreas",
    focus: ["pancreas"],
    layer: "dissected",
    direction: [0, 0.1, 1],
    beginner: "The pancreas sits behind the stomach. It makes digestive juices and the hormone insulin, which controls blood sugar.",
    advanced:
      "Its exocrine part releases enzymes and bicarbonate into the duodenum; its endocrine islets secrete insulin and glucagon to regulate blood glucose.",
  },
  {
    chapter: "Digestive system",
    title: "Intestines",
    focus: ["small_intestine", "large_intestine"],
    select: "small_intestine",
    layer: "dissected",
    direction: [0, 0.05, 1],
    beginner: "The small intestine absorbs most nutrients from food. The large intestine then absorbs water and forms stool.",
    advanced:
      "Villi and microvilli give the small intestine an enormous absorptive surface. The colon reabsorbs water and electrolytes and hosts the gut microbiota, which ferments undigested fibre.",
  },
  {
    chapter: "Kidneys & urinary system",
    title: "Kidneys",
    focus: ["kidney_left", "kidney_right"],
    select: "kidney_left",
    layer: "dissected",
    direction: [0.3, 0.1, -1],
    beginner: "The two kidneys sit against the back wall of the abdomen. They clean the blood and turn waste and extra water into urine.",
    advanced:
      "Each kidney contains about a million nephrons that filter plasma and then reabsorb what the body needs. The kidneys also regulate blood pressure, electrolyte and acid–base balance, and red-cell production through erythropoietin.",
  },
  {
    chapter: "Kidneys & urinary system",
    title: "Urinary bladder",
    focus: ["urinary_bladder"],
    layer: "dissected",
    direction: [0.2, 0.1, 1],
    beginner: "The bladder is a stretchy bag in the pelvis that stores urine until you go to the toilet.",
    advanced:
      "Urine arrives through the ureters. The detrusor muscle relaxes as the bladder fills and contracts during urination, under the control of spinal reflexes and higher brain centres.",
  },
  {
    chapter: "Knowledge check",
    title: "Find the filter",
    focus: [],
    select: null,
    layer: "dissected",
    direction: [0, 0.05, -1],
    beginner: "",
    advanced: "",
    question: {
      kind: "find",
      q: "Find the organ that cleans the blood and turns waste and extra water into urine.",
      target: ["kidney_left", "kidney_right"],
      explain: "The two kidneys sit against the back wall of the abdomen, so they are easiest to see from behind.",
    },
  },
  {
    chapter: "Knowledge check",
    title: "Follow the food",
    focus: ["stomach", "small_intestine", "large_intestine"],
    select: null,
    layer: "dissected",
    direction: [0, 0.05, 1],
    beginner: "",
    advanced: "",
    question: {
      kind: "choice",
      q: "Where are most nutrients absorbed from food?",
      options: ["Stomach", "Small intestine", "Large intestine", "Oesophagus"],
      answer: 1,
      explain: "The small intestine absorbs most nutrients. The large intestine then absorbs water and forms stool.",
    },
  },
];

// ── Tours of one system, built from the steps above plus the pathways that join them.

export type TourId = "full" | "cardiovascular" | "respiratory" | "nervous" | "digestive" | "urinary" | "skeletal" | "muscular" | "inside" | "female-reproductive" | "male-reproductive";

export interface Tour {
  id: TourId;
  title: string;
  steps: TourStep[];
  /** The body this tour needs. Absent: any. */
  variant?: AnatomyVariant;
}

const chapter = (name: string) => TOUR_STEPS.filter((s) => s.chapter === name);
const check = (title: string) => TOUR_STEPS.filter((s) => s.title === title && s.question);
/** A multiple-choice check taken from a Living Human lesson, so its wording and answer have one source. */
const lesson = (sim: SimId, i: number, title: string): TourStep => ({
  chapter: "Knowledge check",
  title,
  focus: [],
  select: null,
  layer: "dissected",
  direction: [0, 0.05, 1],
  beginner: "",
  advanced: "",
  question: { kind: "choice", ...SIM_BY_ID[sim].beginner.quiz[i] },
});
/** A stop whose text is the structure's dissection note. */
const stop = (part: string, title: string, focus: string[], layer: LayerMode, direction: [number, number, number]): TourStep => {
  const n = notesFor(focus[0])!;
  return { chapter: part, title, focus, layer, direction, beginner: n.beginner, advanced: n.advanced };
};
const intro = (system: SystemId, focus: string[], beginner: string, advanced: string, layer: LayerMode = "dissected"): TourStep => ({
  chapter: "Introduction",
  title: `The ${SYSTEM_BY_ID[system].name.toLowerCase()} system`,
  focus,
  select: null,
  layer,
  direction: [0.2, 0.05, 1],
  beginner,
  advanced,
});

/** A stop seen from close by, with what is in the way taken out. Text is the structure's note, plus where it sits. */
const inside = (part: string, title: string, focus: string[], hide: string[], direction: [number, number, number], zoom: number): TourStep => {
  const n = notesFor(focus[0])!;
  return { chapter: part, title, focus, hide, layer: "dissected", direction, zoom, beginner: `${n.beginner} ${n.relations}`, advanced: `${n.advanced} ${n.relations}` };
};

const PELVIC = ["pelvis", "small_intestine", "large_intestine", "urinary_bladder", "uterine_ligaments"];

export const TOURS: Record<TourId, Tour> = {
  full: { id: "full", title: "The human body", steps: TOUR_STEPS },
  cardiovascular: {
    id: "cardiovascular",
    title: "The cardiovascular system",
    steps: [
      intro(
        "cardiovascular",
        ["heart", "aorta"],
        "Your heart and blood vessels are a delivery service. Blood carries oxygen and nutrients to every part of the body, and carries waste away.",
        "The cardiovascular system is a pump and two circuits in series. This model contains the heart and the aorta. Veins and smaller arteries are not modelled.",
      ),
      ...chapter("Heart & circulatory system").filter((s) => s.title === "Heart"),
      {
        chapter: "The circulation pathway",
        title: "To the lungs and back",
        focus: ["heart", "lung_left", "lung_right"],
        select: null,
        layer: "dissected",
        direction: [0.15, 0.08, 1],
        beginner: "Blood that has given up its oxygen returns to the right side of the heart. The right ventricle pumps it to the lungs, where it picks up oxygen. It then returns to the left side of the heart.",
        advanced: "Right atrium → right ventricle → pulmonary arteries → alveolar capillaries → pulmonary veins → left atrium. Gases cross by diffusion. The pulmonary vessels are not in this model.",
      },
      ...chapter("Heart & circulatory system").filter((s) => s.title === "Aorta"),
      {
        chapter: "The circulation pathway",
        title: "Around the body",
        focus: ["heart", "aorta", "kidney_left", "kidney_right", "liver"],
        select: null,
        layer: "dissected",
        direction: [0.3, 0.05, 1],
        beginner: "From the aorta, smaller arteries take blood to every organ. Oxygen moves into the tissues, and veins bring the blood back to the heart to start again.",
        advanced: "Aorta → arteries → arterioles → capillaries → venules → veins → venae cavae → right atrium. The kidneys and liver are shown here as two of the many organs the aorta supplies.",
      },
      lesson("circulation", 0, "Where does oxygen enter?"),
      lesson("circulation", 1, "Which chamber?"),
    ],
  },
  respiratory: {
    id: "respiratory",
    title: "The respiratory system",
    steps: [
      intro(
        "respiratory",
        ["trachea", "lung_left", "lung_right"],
        "The respiratory system brings air in, passes oxygen to the blood and gets rid of carbon dioxide.",
        "Conducting airways deliver air to the alveoli, where gas exchange takes place. This model contains the trachea and lungs. The larynx, bronchi and diaphragm are not modelled.",
      ),
      ...chapter("Lungs & respiratory system"),
      {
        chapter: "How breathing works",
        title: "Moving air",
        focus: ["rib_cage", "lung_left", "lung_right"],
        select: null,
        layer: "dissected",
        direction: [0.3, 0.05, 1],
        beginner: "When you breathe in, the diaphragm moves down and the ribs lift. The chest gets bigger, so air flows in. When the muscles relax, air flows out.",
        advanced: "Enlarging the thoracic cavity lowers intrapulmonary pressure below atmospheric pressure, so air flows in (Boyle's law). Quiet expiration is passive elastic recoil.",
      },
      lesson("breathing", 0, "Breathing in"),
      lesson("breathing", 1, "Breathing out"),
    ],
  },
  nervous: {
    id: "nervous",
    title: "The nervous system",
    steps: [
      intro(
        "nervous",
        ["brain", "vertebral_column"],
        "The nervous system is how your body senses, decides and reacts. Signals travel between the brain and the rest of the body.",
        "The central nervous system is the brain and spinal cord. Both models show the brain; only the female one also has the spinal cord. The nerves are not modelled.",
        "translucent",
      ),
      ...chapter("Brain & nervous system"),
      {
        chapter: "The signal pathway",
        title: "Where the spinal cord runs",
        focus: ["vertebral_column", "brain"],
        select: "vertebral_column",
        layer: "translucent",
        direction: [0.9, 0.1, -0.5],
        beginner: "The spinal cord runs from the brain down through a canal in the spine. Only the female model includes it; in both, the bones show its route.",
        advanced: "The cord leaves the skull through the foramen magnum and runs in the vertebral canal to about L1–L2. It is shorter than the vertebral column; below it, the nerve roots continue as the cauda equina. Only the female model shows the cord itself.",
      },
      {
        chapter: "The signal pathway",
        title: "From thought to movement",
        focus: ["brain", "biceps_brachii_left"],
        select: null,
        layer: "dissected",
        direction: [0.5, 0.1, 1],
        beginner: "To bend your elbow, the brain sends a signal down the spinal cord and along a nerve to the biceps. The muscle pulls, and your arm moves.",
        advanced: "Upper motor neurons from the primary motor cortex descend in the corticospinal tract. Most cross in the medulla, then synapse on lower motor neurons in the ventral horn, which reach the muscle.",
      },
      lesson("neural", 0, "Crossing a synapse"),
      lesson("neural", 1, "A quick reflex"),
    ],
  },
  digestive: {
    id: "digestive",
    title: "The digestive system",
    steps: [
      intro(
        "digestive",
        ["esophagus", "stomach", "liver", "pancreas", "small_intestine", "large_intestine"],
        "The digestive system breaks food into pieces small enough for your blood to carry, and gets rid of what is left.",
        "The alimentary canal runs from mouth to anus, with accessory organs that release bile and enzymes into it. The gallbladder is not modelled, and the ileum and rectum are only in the female model.",
      ),
      ...chapter("Digestive system"),
      ...check("Follow the food"),
    ],
  },
  urinary: {
    id: "urinary",
    title: "The urinary system",
    steps: [
      intro(
        "urinary",
        ["kidney_left", "kidney_right", "urinary_bladder"],
        "The urinary system cleans the blood and removes waste and extra water as urine.",
        "The kidneys filter plasma and adjust its water, salts and pH. Ureters carry urine to the bladder. The ureters and urethra are not in this model.",
      ),
      ...chapter("Kidneys & urinary system"),
      {
        chapter: "Beyond urine",
        title: "Kidneys and blood pressure",
        focus: ["kidney_left", "kidney_right", "aorta", "heart"],
        select: null,
        layer: "dissected",
        direction: [0.3, 0.05, 1],
        beginner: "The kidneys also help control blood pressure. By keeping or releasing water and salt, they change how much fluid is in the blood.",
        advanced: "When blood pressure falls, the kidneys release renin, which leads to angiotensin II (vasoconstriction) and aldosterone (more Na⁺ reabsorption). Both raise blood pressure.",
      },
      ...check("Find the filter"),
    ],
  },
  skeletal: {
    id: "skeletal",
    title: "The skeleton",
    steps: [
      intro(
        "skeletal",
        ["skull", "vertebral_column", "rib_cage", "pelvis"],
        "Your skeleton holds you up, protects soft organs and gives your muscles something to pull on.",
        "Bones support the body, protect organs, act as levers for muscles, store minerals and hold the red marrow that makes blood cells.",
        "skeletal",
      ),
      stop("Head and trunk", "Skull", ["skull"], "skeletal", [0.8, 0.1, 1]),
      stop("Head and trunk", "Vertebral column", ["vertebral_column"], "skeletal", [0.9, 0.05, -0.6]),
      stop("Head and trunk", "Rib cage", ["rib_cage"], "skeletal", [0.4, 0.05, 1]),
      stop("Arms", "Clavicle", ["clavicle_left", "clavicle_right"], "skeletal", [0.2, 0.3, 1]),
      stop("Arms", "Humerus", ["humerus_left"], "skeletal", [0.6, 0.05, 1]),
      stop("Legs", "Pelvis", ["pelvis"], "skeletal", [0.3, 0.15, 1]),
      stop("Legs", "Femur", ["femur_left"], "skeletal", [0.5, 0.05, 1]),
      {
        chapter: "Knowledge check",
        title: "Find the longest bone",
        focus: [],
        select: null,
        layer: "skeletal",
        direction: [0, 0.05, 1],
        beginner: "",
        advanced: "",
        question: { kind: "find", q: "Find the longest and strongest bone in the body.", target: ["femur_left", "femur_right"], explain: "The femur, or thigh bone, runs from the hip to the knee." },
      },
    ],
  },
  muscular: {
    id: "muscular",
    title: "Muscles and movement",
    steps: [
      intro(
        "muscular",
        ["biceps_brachii_left", "biceps_brachii_right", "quadriceps_left", "quadriceps_right"],
        "Skeletal muscles move your body by pulling on bones. This model has two of them on each side: the biceps and the quadriceps.",
        "Skeletal muscles cross joints and act on bones as levers. Only biceps brachii and quadriceps femoris are in this model, so the muscles that oppose them are missing.",
      ),
      stop("The arm", "Biceps brachii", ["biceps_brachii_left"], "dissected", [0.6, 0.05, 1]),
      stop("The leg", "Quadriceps femoris", ["quadriceps_left"], "dissected", [0.4, 0.05, 1]),
      stop("The leg", "Patella", ["patella_left", "quadriceps_left"], "dissected", [0.4, 0.05, 1]),
      lesson("muscle", 0, "How muscles work"),
    ],
  },
  inside: {
    id: "inside",
    title: "A journey inside the body",
    steps: [
      {
        chapter: "Going in",
        title: "The surface",
        focus: ["skin"],
        select: null,
        layer: "skin",
        direction: [0.15, 0.04, 1],
        beginner: notesFor("skin")!.beginner,
        advanced: notesFor("skin")!.advanced,
      },
      inside("Inside the chest", "Through the ribs", ["rib_cage"], [], [0.35, 0.1, 1], 0.62),
      inside("Inside the chest", "Between the lungs", ["lung_left", "lung_right"], ["rib_cage"], [0, 0.12, 1], 0.6),
      inside("Inside the chest", "Face to face with the heart", ["heart"], ["rib_cage", "lung_left", "lung_right"], [0.35, 0.2, 1], 0.72),
      inside("Inside the chest", "Along the aorta", ["aorta"], ["rib_cage", "lung_left", "lung_right"], [0.9, 0.15, 0.6], 0.7),
      inside("Inside the abdomen", "Under the liver", ["liver"], ["rib_cage"], [-0.5, -0.35, 1], 0.7),
      inside("Inside the abdomen", "Around the stomach", ["stomach"], ["rib_cage", "liver"], [0.55, 0.1, 1], 0.75),
      inside("Inside the abdomen", "The small intestine", ["small_intestine"], ["rib_cage"], [0.2, 0.15, 1], 0.7),
      inside("Out through the back", "The kidneys from behind", ["kidney_left", "kidney_right"], ["rib_cage"], [0.35, 0.1, -1], 0.85),
      inside("Out through the back", "Along the spine", ["vertebral_column"], [], [0.7, 0.08, -1], 0.7),
      { ...check("Find the filter")[0], title: "Find the filter" },
    ],
  },
  "female-reproductive": {
    id: "female-reproductive",
    title: "The female reproductive system",
    variant: "female",
    steps: [
      intro(
        "reproductive",
        ["uterus", "ovary_left", "ovary_right", "uterine_tube_left", "uterine_tube_right", "vagina"],
        "This system makes egg cells and hormones, and can support a pregnancy. Most of it lies inside the pelvis. This model comes from one 59-year-old woman, so sizes and positions will differ in other people.",
        "The ovaries produce oocytes, estrogen and progesterone. The tubes, uterus and vagina form the reproductive tract. The donor was 59 years old, and the ovaries and uterus become smaller after menopause.",
      ),
      inside("Inside the pelvis", "The ovaries", ["ovary_left", "ovary_right"], PELVIC, [0.1, 0.15, 1], 1),
      inside("Inside the pelvis", "The uterine tubes", ["uterine_tube_left", "uterine_tube_right"], PELVIC, [0.15, 0.3, 1], 1),
      inside("Inside the pelvis", "The uterus", ["uterus"], PELVIC, [0.4, 0.2, 1], 0.9),
      inside("Inside the pelvis", "The cervix", ["cervix"], PELVIC, [0.9, 0.05, 0.5], 0.9),
      inside("Inside the pelvis", "The vagina", ["vagina"], PELVIC, [0.9, 0, 0.5], 0.9),
      inside("Inside the pelvis", "The ligaments", ["uterine_ligaments"], ["small_intestine", "large_intestine", "urinary_bladder"], [0.3, 0.5, 1], 1),
      stop("The chest", "The breasts", ["breast_left", "breast_right"], "dissected", [0.4, 0.05, 1]),
      {
        chapter: "Knowledge check",
        title: "Where does it happen?",
        focus: [],
        select: null,
        layer: "dissected",
        direction: [0, 0.05, 1],
        beginner: "",
        advanced: "",
        question: { kind: "choice", q: "Where does fertilisation often take place?", options: ["In the ovary", "In the ampulla of the uterine tube", "In the cervix", "In the vagina"], answer: 1, explain: "The ampulla is the middle region of the uterine tube. The embryo then travels on to the uterus." },
      },
    ],
  },
  "male-reproductive": {
    id: "male-reproductive",
    title: "The male reproductive system",
    variant: "male",
    steps: [
      intro(
        "reproductive",
        ["testis_left", "testis_right", "prostate", "seminal_vesicle_left", "seminal_vesicle_right", "penis"],
        "This system makes sperm and hormones, and delivers sperm. Part of it lies outside the pelvis.",
        "The testes produce sperm and androgens. The seminal vesicles, the prostate and the small bulbourethral glands add most of the volume of semen. The bulbourethral glands are not in this model.",
      ),
      inside("Outside the pelvis", "The testes", ["testis_left", "testis_right"], ["penis"], [0.4, 0.05, 1], 1),
      inside("Outside the pelvis", "The epididymis", ["epididymis_left", "epididymis_right"], ["penis"], [0.9, 0.1, 0.6], 1),
      inside("Inside the pelvis", "The seminal vesicles", ["seminal_vesicle_left", "seminal_vesicle_right"], ["pelvis", "vertebral_column", "large_intestine", "small_intestine"], [0.2, 0.15, -1], 1),
      inside("Inside the pelvis", "The prostate", ["prostate"], ["pelvis", "large_intestine", "small_intestine"], [0.9, 0.05, 0.4], 1),
      inside("Outside the pelvis", "The penis", ["penis"], [], [0.7, 0.05, 0.8], 1),
      {
        chapter: "Knowledge check",
        title: "Where do sperm mature?",
        focus: [],
        select: null,
        layer: "dissected",
        direction: [0, 0.05, 1],
        beginner: "",
        advanced: "",
        question: { kind: "choice", q: "Where do sperm finish maturing and gain the ability to move?", options: ["In the prostate", "In the epididymis", "In the urinary bladder", "In the seminal vesicles"], answer: 1, explain: "They pass through the coiled epididymis, which takes about 12 days on average." },
      },
    ],
  },
};
