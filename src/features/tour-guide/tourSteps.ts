import type { CheckQuestion } from "@/components/ui/QuestionCard";
import type { LayerMode } from "@/types/anatomy";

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
