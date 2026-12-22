import type { Question } from "./questions";
import { OS, type Source } from "./structures";

/**
 * Guided dissections. Each uses only structures that are in the model; `gaps` names what a real
 * dissection of the region would also show. Facts follow the sections listed in `sources`.
 */
export interface GuideStep {
  title: string;
  /** What to look at. */
  text: string;
  /** How it lies relative to its neighbours. */
  relation: string;
  /** Structures removed from view. */
  hide: string[];
  highlight: string[];
  frame: string[];
  direction?: [number, number, number];
  zoom?: number;
  question?: Question;
}

export interface Sequence {
  id: string;
  title: string;
  objective: string;
  gaps: string;
  /** Structures that must be in the loaded model for this sequence to be offered. */
  requires: string[];
  steps: GuideStep[];
  sources: Source[];
}

const ARMS = ["humerus", "forearm_bones", "hand_bones", "biceps_brachii"].flatMap((b) => [`${b}_left`, `${b}_right`]);
const CHEST_WALL = ["skin", "rib_cage", "clavicle_left", "clavicle_right", "scapula_left", "scapula_right"];
const LUNGS = ["lung_left", "lung_right"];
const OPEN = [...CHEST_WALL, ...ARMS];

export const SEQUENCES: Sequence[] = [
  {
    id: "thorax",
    title: "The thoracic cavity",
    objective: "Open the chest layer by layer, and explain how the rib cage, lungs and mediastinum fit together.",
    gaps: "The chest muscles, pleura, pericardium and diaphragm are not in the model, so they are skipped here.",
    requires: ["skin", "rib_cage", "lung_left", "lung_right", "heart", "trachea", "esophagus", "aorta"],
    sources: [OS.planes, OS.thorax, OS.lungs, OS.heart, OS.vessels],
    steps: [
      {
        title: "The surface of the chest",
        text: "Start at the skin. Beneath it, the thoracic cavity is enclosed by the rib cage, and the diaphragm forms its floor.",
        relation: "Everything in this sequence lies beneath this surface.",
        hide: [],
        highlight: [],
        frame: ["rib_cage"],
        zoom: 1.35,
      },
      {
        title: "Remove the skin: the thoracic cage",
        text: "Twelve pairs of ribs curve forward from the thoracic vertebrae. Most reach the sternum through their costal cartilages.",
        relation: "The cage encloses the lungs and heart. The clavicles join the top of the sternum.",
        hide: ["skin"],
        highlight: ["rib_cage"],
        frame: ["rib_cage"],
        zoom: 1.2,
        direction: [0.35, 0.1, 1],
      },
      {
        title: "Open the cage: the lungs",
        text: "With the ribs lifted away, the lungs fill both sides of the cavity. The right lung has three lobes and the left has two.",
        relation: "The right lung is shorter and wider. The left is indented by the cardiac notch, where the heart sits.",
        hide: CHEST_WALL,
        highlight: LUNGS,
        frame: LUNGS,
        zoom: 1.3,
        question: {
          kind: "choice",
          q: "Why does the left lung have a cardiac notch?",
          options: ["To make room for the heart", "To make room for the liver", "To let the trachea pass"],
          answer: 0,
          explain: "The heart's apex deviates to the left, and the notch in the left lung reflects that.",
        },
      },
      {
        title: "Between the lungs: the heart",
        text: "The space between the lungs is the mediastinum. The heart lies in it, broad base up and apex down to the left.",
        relation: "The heart sits between the two lungs, and between the sternum in front and the vertebrae behind.",
        hide: CHEST_WALL,
        highlight: ["heart"],
        frame: ["heart"],
        zoom: 1.7,
      },
      {
        title: "Behind the heart: aorta, trachea and esophagus",
        text: "Remove the lungs and heart. The aorta arches to the left and runs down the spine. The trachea lies in front of the esophagus.",
        relation: "From front to back in the upper chest: trachea, esophagus, vertebral column.",
        hide: [...OPEN, ...LUNGS, "heart"],
        highlight: ["aorta", "trachea", "esophagus"],
        frame: ["trachea", "esophagus"],
        direction: [0.8, 0.1, 0.8],
        zoom: 1.1,
        question: {
          kind: "choice",
          q: "Which structure lies directly behind the trachea?",
          options: ["The heart", "The esophagus", "The thyroid gland"],
          answer: 1,
          explain: "The esophagus borders the trachea posteriorly. The thyroid lies in front of the trachea.",
        },
      },
    ],
  },
  {
    id: "heart-lungs",
    title: "Discover the heart and lungs",
    objective: "Identify the heart and lungs, and describe how their shapes fit around each other.",
    gaps: "The pulmonary vessels and bronchi that join these organs are not in the model.",
    requires: ["heart", "lung_left", "lung_right", "aorta", "trachea"],
    sources: [OS.heart, OS.lungs, OS.airways, OS.vessels],
    steps: [
      {
        title: "The organs together",
        text: "Here are the heart and lungs as they sit in the chest, without the rib cage. The trachea brings air from above.",
        relation: "The lungs wrap around the sides of the heart.",
        hide: OPEN,
        highlight: ["heart", ...LUNGS, "trachea", "aorta"],
        frame: ["heart", ...LUNGS],
        zoom: 1.2,
      },
      {
        title: "Right lung",
        text: "Fissures divide the right lung into superior, middle and inferior lobes.",
        relation: "It is shorter and wider than the left lung. The diaphragm, and below it the liver, lie underneath.",
        hide: OPEN,
        highlight: ["lung_right"],
        frame: ["lung_right"],
        direction: [-0.8, 0.1, 0.8],
        zoom: 1.2,
        question: {
          kind: "find",
          q: "Click the lung that has only two lobes.",
          target: "lung_left",
          explain: "The left lung has two lobes, superior and inferior. The right has three. The body's left is on your right when you face it.",
        },
      },
      {
        title: "Left lung removed",
        text: "Taking away the left lung shows the left border of the heart, and the aorta curving over it.",
        relation: "The heart's tilt to the left is reflected in the left lung's cardiac notch.",
        hide: [...OPEN, "lung_left"],
        highlight: ["heart", "aorta"],
        frame: ["heart"],
        direction: [0.9, 0.1, 0.6],
        zoom: 1.6,
      },
      {
        title: "The heart alone",
        text: "The heart is about the size of a fist: roughly 12 cm long, 8 cm wide and 6 cm thick. Its apex points down and to the left.",
        relation: "The aorta leaves the left ventricle and rises before it arches.",
        hide: [...OPEN, ...LUNGS, "trachea", "esophagus", "thyroid"],
        highlight: ["heart", "aorta"],
        frame: ["heart"],
        zoom: 1.4,
        question: {
          kind: "choice",
          q: "Which ventricle has the thicker wall?",
          options: ["The right, because it pumps to the lungs", "The left, because it pumps to the whole body", "They are equally thick"],
          answer: 1,
          explain: "Both pump the same amount of blood, but the left must overcome the high resistance of the systemic circuit.",
        },
      },
    ],
  },
  {
    id: "abdomen",
    title: "Explore the abdominal organs",
    objective: "Work from the front of the abdomen to the back, and explain which organs lie behind others.",
    gaps: "The abdominal wall, peritoneum, omentum, gallbladder and ileum are not in the model.",
    requires: ["liver", "stomach", "spleen", "pancreas", "small_intestine", "large_intestine", "kidney_left", "kidney_right"],
    sources: [OS.accessory, OS.stomach, OS.intestines, OS.lymph, OS.kidney],
    steps: [
      {
        title: "First view",
        text: "With the skin, rib cage and arms set aside, the liver, stomach and intestines fill the abdomen.",
        relation: "The liver lies to the body's right under the diaphragm, and the stomach to the left.",
        hide: OPEN,
        highlight: ["liver", "stomach", "small_intestine", "large_intestine"],
        frame: ["liver", "large_intestine"],
        zoom: 1.15,
      },
      {
        title: "Liver",
        text: "The liver is the largest gland in the body. Its right lobe is much larger than its left.",
        relation: "The ribs shield it. It displaces the right kidney, which sits slightly lower than the left.",
        hide: OPEN,
        highlight: ["liver"],
        frame: ["liver"],
        zoom: 1.3,
      },
      {
        title: "Stomach and spleen",
        text: "The stomach lies left of the midline. The spleen is attached to its lateral border.",
        relation: "From this side you can see the spleen beside and behind the stomach.",
        hide: [...OPEN, "lung_left"],
        highlight: ["stomach", "spleen"],
        frame: ["stomach", "spleen"],
        direction: [0.9, 0.15, 0.5],
        zoom: 1.6,
        question: {
          kind: "choice",
          q: "To which body system does the spleen belong?",
          options: ["Digestive", "Lymphatic", "Urinary"],
          answer: 1,
          explain: "The spleen is attached to the stomach, but it is a lymphoid organ that filters blood.",
        },
      },
      {
        title: "Intestines",
        text: "The colon frames the small intestine: up the right side, across below the liver and stomach, and down the left side.",
        relation: "The colon bends below the liver on the right and below the spleen on the left.",
        hide: OPEN,
        highlight: ["large_intestine", "small_intestine"],
        frame: ["large_intestine"],
        zoom: 1.15,
      },
      {
        title: "Behind the stomach: the pancreas",
        text: "Lift away the liver, stomach and colon. The pancreas lies across the back of the abdomen.",
        relation: "Its head nestles in the curve of the duodenum, and its body extends to the left.",
        hide: [...OPEN, "liver", "stomach", "large_intestine"],
        highlight: ["pancreas"],
        frame: ["pancreas"],
        zoom: 2,
        question: {
          kind: "choice",
          q: "Which organ lies in front of the pancreas?",
          options: ["The urinary bladder", "The stomach", "The left kidney"],
          answer: 1,
          explain: "The pancreas lies transversely behind the stomach.",
        },
      },
      {
        title: "Deepest: the kidneys",
        text: "With the digestive organs removed, the kidneys appear on either side of the spine.",
        relation: "They are retroperitoneal: behind the other abdominal organs, against the back wall.",
        hide: [...OPEN, "liver", "stomach", "large_intestine", "small_intestine", "pancreas"],
        highlight: ["kidney_left", "kidney_right"],
        frame: ["kidney_left", "kidney_right"],
        zoom: 1.5,
        question: {
          kind: "find",
          q: "Click the kidney that normally sits slightly lower.",
          target: "kidney_right",
          explain: "The liver displaces the right kidney downwards. The body's right is on your left when you face it.",
        },
      },
    ],
  },
  {
    id: "brain-spine",
    title: "The brain and the path of the spinal cord",
    objective: "Find the brain inside the skull, and trace the bony canal that carries the spinal cord.",
    gaps: "The spinal cord and nerves are not in the model. You follow the canal that houses the cord, not the cord itself.",
    requires: ["skull", "brain", "vertebral_column", "pelvis"],
    sources: [OS.skull, OS.cns, OS.spine],
    steps: [
      {
        title: "The skull",
        text: "The rounded brain case surrounds the brain. The facial bones in front enclose the eyeballs and support the teeth.",
        relation: "The skull rests on the first cervical vertebra, the atlas.",
        hide: ["skin"],
        highlight: ["skull"],
        frame: ["skull"],
        direction: [0.7, 0.1, 0.8],
        zoom: 1.2,
      },
      {
        title: "Inside: the brain",
        text: "The brain almost completely fills the cranial cavity. Its largest part, the cerebrum, is folded into ridges (gyri) and grooves (sulci), and a deep fissure divides it into left and right hemispheres.",
        relation: "The cerebrum sits on top, with the cerebellum below it at the back.",
        hide: ["skin", "teeth"],
        highlight: ["brain"],
        frame: ["brain"],
        direction: [0.9, 0.1, 0.4],
        zoom: 1.5,
      },
      {
        title: "Cerebellum and brain stem",
        text: "Seen from behind and below, the finely folded cerebellum sits under the back of the cerebrum, behind the brain stem, which points down towards the spine.",
        relation: "The brain stem connects to the spinal cord, which leaves the skull through the foramen magnum.",
        hide: ["skin", "skull", "teeth"],
        highlight: ["brain"],
        frame: ["brain"],
        direction: [1, 0, -0.25],
        zoom: 1.3,
        question: {
          kind: "choice",
          q: "Which opening lets the spinal cord leave the skull?",
          options: ["The intervertebral foramen", "The foramen magnum", "The acetabulum"],
          answer: 1,
          explain: "The foramen magnum is the large opening in the occipital bone. Intervertebral foramina are the exits for spinal nerves.",
        },
      },
      {
        title: "The vertebral canal",
        text: "Seen from behind, 24 vertebrae stack up. Their foramina line up to form a continuous canal for the spinal cord.",
        relation: "Spinal nerves leave between neighbouring vertebrae, through the intervertebral foramina.",
        hide: ["skin", "rib_cage", "scapula_left", "scapula_right", ...LUNGS, "heart", "liver", "stomach"],
        highlight: ["vertebral_column"],
        frame: ["vertebral_column"],
        direction: [-0.55, 0.08, -1],
        zoom: 0.85,
      },
      {
        title: "Where the cord ends",
        text: "The spinal cord is shorter than the vertebral column. Below it, the nerve roots continue as a bundle called the cauda equina.",
        relation: "The lumbar vertebrae lead to the sacrum, which is part of the pelvis.",
        hide: ["skin", "rib_cage", "liver", "stomach", "small_intestine", "large_intestine", "kidney_left", "kidney_right", "pancreas", "spleen", "urinary_bladder"],
        highlight: ["vertebral_column", "pelvis"],
        frame: ["pelvis"],
        direction: [-0.5, 0.15, -1],
        zoom: 1.5,
        question: {
          kind: "choice",
          q: "What does the cauda equina consist of?",
          options: ["Fused vertebrae", "Nerve roots below the end of the spinal cord", "Muscles of the lower back"],
          answer: 1,
          explain: "The bundle of nerve roots resembles a horse's tail, which is what its name means.",
        },
      },
    ],
  },
  {
    id: "upper-limb",
    title: "The upper limb: biceps and bones",
    objective: "Follow one muscle from its origin to its insertion, and name the bones it acts on.",
    gaps: "Biceps brachii is the only arm muscle in the model, so the limb's other muscle layers can't be dissected.",
    requires: ["biceps_brachii_left", "humerus_left", "scapula_left", "forearm_bones_left", "hand_bones_left"],
    sources: [OS.armMuscles, OS.girdle, OS.upperLimb],
    steps: [
      {
        title: "Beneath the skin",
        text: "The biceps brachii lies at the front of the upper arm. It flexes the forearm.",
        relation: "In the body, fascia lies between it and the skin.",
        hide: ["skin"],
        highlight: ["biceps_brachii_left"],
        frame: ["humerus_left"],
        direction: [0.5, 0.05, 1],
        zoom: 1.3,
      },
      {
        title: "Two heads on the scapula",
        text: "The long head starts at the supraglenoid tubercle and the short head at the coracoid process.",
        relation: "Both origins are on the scapula, so the muscle crosses the shoulder as well as the elbow.",
        hide: ["skin", "rib_cage", "lung_left", "clavicle_left"],
        highlight: ["biceps_brachii_left", "scapula_left"],
        frame: ["scapula_left"],
        direction: [0.3, 0.2, 1],
        zoom: 1.5,
      },
      {
        title: "Insertion on the radius",
        text: "Follow the muscle down to the radial tuberosity, just below the elbow on the radius.",
        relation: "Pulling here bends the elbow, and it also rotates the radius to turn the palm up.",
        hide: ["skin"],
        highlight: ["biceps_brachii_left", "forearm_bones_left"],
        frame: ["forearm_bones_left"],
        direction: [0.3, 0.1, 1],
        zoom: 1.2,
        question: {
          kind: "choice",
          q: "Which two movements of the forearm does the biceps produce?",
          options: ["Extension and pronation", "Flexion and supination", "Extension and supination"],
          answer: 1,
          explain: "It flexes the forearm and takes part in supinating it.",
        },
      },
      {
        title: "Beneath the muscle: the humerus",
        text: "Remove the biceps to expose the shaft of the humerus.",
        relation: "In the body, the brachialis lies deep to the biceps and would still cover part of the bone.",
        hide: ["skin", "biceps_brachii_left"],
        highlight: ["humerus_left"],
        frame: ["humerus_left"],
        direction: [0.5, 0.05, 1],
        zoom: 1.2,
        question: {
          kind: "find",
          q: "Click the pair of bones in the left forearm.",
          target: "forearm_bones_left",
          explain: "The radius lies on the thumb side and the ulna on the little-finger side.",
        },
      },
      {
        title: "The hand",
        text: "The limb ends in 27 bones: 8 carpals, 5 metacarpals and 14 phalanges.",
        relation: "The carpals meet the distal radius at the wrist.",
        hide: ["skin", "biceps_brachii_left"],
        highlight: ["hand_bones_left"],
        frame: ["hand_bones_left"],
        direction: [0.6, 0.1, 1],
        zoom: 1.2,
      },
    ],
  },
];

export const SEQUENCE_BY_ID = Object.fromEntries(SEQUENCES.map((s) => [s.id, s])) as Record<string, Sequence>;
