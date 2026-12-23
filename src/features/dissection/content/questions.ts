import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { baseId } from "../layers";
import type { Staging } from "../labStore";

/** A knowledge check: choose an answer, or find the structure by clicking it on the model. */
export type Question = {
  q: string;
  explain: string;
  /** View set up for the question (what is removed and highlighted), and what the camera frames. */
  stage?: Staging;
  frame?: string[];
} & ({ kind: "choice"; options: string[]; answer: number } | { kind: "find"; target: string });

export type Topic = "identify" | "find" | "system" | "beneath" | "relation";

export const TOPIC_LABEL: Record<Topic, string> = {
  identify: "Name it",
  find: "Find it",
  system: "Which system?",
  beneath: "What lies beneath?",
  relation: "Relationships",
};

const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const shuffle = <T>(a: readonly T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** What has to come off before a structure can be seen from the front. */
export function covering(id: string): string[] {
  const { region } = ORGANS[id];
  const base = baseId(id);
  const out = ["skin"];
  if (base === "brain") out.push("skull", "teeth");
  if (region === "Thorax" || region === "Abdomen") out.push("rib_cage", ...(base === "breast" ? [] : ["breast_left", "breast_right"]));
  if (base === "pancreas" || base === "spleen") out.push("stomach", "liver", "large_intestine");
  if (base === "kidney") out.push("stomach", "liver", "large_intestine", "small_intestine", "pancreas");
  if (base === "esophagus" || base === "aorta") out.push("rib_cage", "lung_left", "lung_right", "heart", "trachea", "liver", "stomach");
  if (base === "humerus") out.push("biceps_brachii_left", "biceps_brachii_right");
  if (region === "Pelvis" && ORGANS[id].system === "reproductive") {
    out.push(...(["testis", "epididymis", "penis"].includes(base) ? (base === "penis" ? [] : ["penis"]) : ["pelvis", "small_intestine", "large_intestine", "urinary_bladder"]));
    if (["uterus", "cervix", "vagina", "ovary", "uterine_tube"].includes(base)) out.push("uterine_ligaments");
  }
  if (base === "breast") out.splice(out.indexOf("rib_cage"), 1);
  if (base === "femur") out.push("quadriceps_left", "quadriceps_right");
  return out.filter((x) => x !== id);
}

/** Visible from the front once their covering is removed: fair targets for clicking. */
export const FINDABLE = [
  "skull", "brain", "clavicle_left", "clavicle_right", "humerus_left", "humerus_right", "biceps_brachii_left", "biceps_brachii_right",
  "lung_left", "lung_right", "heart", "liver", "stomach", "small_intestine", "large_intestine", "kidney_left", "kidney_right",
  "uterus", "ovary_left", "ovary_right", "vagina", "breast_left", "breast_right", "testis_left", "testis_right", "penis",
  "pelvis", "femur_left", "femur_right", "patella_left", "patella_right", "quadriceps_left", "quadriceps_right",
];

/** Torso organs are shown in the context of the whole trunk; everything else fills the view. */
/** Reproductive organs are small: they are shown among their neighbours, close enough to see and click. */
export function pelvicFrame(id: string): string[] | null {
  if (ORGANS[id].region !== "Pelvis" || ORGANS[id].system !== "reproductive") return null;
  const base = baseId(id);
  if (["testis", "epididymis", "penis"].includes(base)) return ["penis", "testis_left", "testis_right"];
  if (["prostate", "seminal_vesicle"].includes(base)) return ["prostate", "urinary_bladder"];
  return ["ovary_left", "ovary_right", "uterus", "cervix"];
}

export const frameFor = (id: string) => pelvicFrame(id) ?? (["Thorax", "Abdomen", "Trunk"].includes(ORGANS[id].region) ? ["rib_cage", "pelvis"] : [id]);

/** Name without the side, for questions where the side doesn't matter. */
const plain = (id: string) => ORGANS[id].name.replace(/ \((Left|Right)\)$/, "");
const lower = (id: string) => plain(id).toLowerCase();

const BENEATH: Question[] = [
  { kind: "choice", q: "You remove the rib cage from the front. Which organs fill most of the space beneath it?", options: ["The lungs", "The kidneys", "The intestines"], answer: 0, explain: "The lungs fill both sides of the thoracic cavity, with the heart between them." },
  { kind: "choice", q: "Which bone lies beneath the quadriceps?", options: ["The tibia", "The femur", "The humerus"], answer: 1, explain: "The quadriceps covers the front of the femur, the single bone of the thigh." },
  { kind: "choice", q: "Which organ lies behind the stomach?", options: ["The pancreas", "The urinary bladder", "The thyroid gland"], answer: 0, explain: "The pancreas lies transversely in the retroperitoneum, behind the stomach." },
  { kind: "choice", q: "Which layer lies directly beneath the dermis?", options: ["Muscle", "The hypodermis", "Bone"], answer: 1, explain: "The hypodermis (superficial fascia) connects the skin to the fascia of the muscles and bones. It is not in this model." },
  { kind: "choice", q: "What does the brain case (cranial vault) enclose?", options: ["The brain", "The trachea", "The teeth"], answer: 0, explain: "The rounded brain case surrounds and protects the brain." },
];

const RELATION: Question[] = [
  { kind: "choice", q: "How does the trachea lie relative to the esophagus?", options: ["In front of it", "Behind it", "Inside it"], answer: 0, explain: "The esophagus borders the trachea posteriorly, so the trachea is anterior." },
  { kind: "choice", q: "Why is the right kidney lower than the left?", options: ["The stomach pushes it down", "The liver displaces it", "It is heavier"], answer: 1, explain: "The liver takes up space in the right upper quadrant and displaces the right kidney slightly." },
  { kind: "choice", q: "The left colic flexure lies just below which organ?", options: ["The spleen", "The liver", "The bladder"], answer: 0, explain: "The colon turns sharply just below the spleen, so this bend is also called the splenic flexure." },
  { kind: "choice", q: "How is the patella related to the quadriceps?", options: ["It is the muscle's origin", "It sits within the muscle's tendon", "They are unrelated"], answer: 1, explain: "The patella is a sesamoid bone, incorporated into the quadriceps tendon in front of the knee." },
  { kind: "choice", q: "Which structure does the head of the pancreas nestle into?", options: ["The curve of the duodenum", "The curve of the aortic arch", "The hilum of the kidney"], answer: 0, explain: "The C-shaped duodenum curves around the head of the pancreas." },
  { kind: "choice", q: "The scapula and clavicle together form which structure?", options: ["The pelvic girdle", "The pectoral girdle", "The thoracic cage"], answer: 1, explain: "The pectoral girdle attaches the upper limb to the axial skeleton." },
];

/** Builds a random question from the structures really in the loaded model; `avoid` = previous question's text. */
export function makeQuestion(topic: Topic, loadedIds: readonly string[], avoid?: string): Question {
  for (let i = 0; i < 12; i++) {
    const q = build(topic, loadedIds);
    if (key(q) !== avoid) return q;
  }
  return build(topic, loadedIds);
}
/** Identifies a question: "Name it" questions share their wording, so the target counts too. */
export const key = (q: Question) => `${q.q}|${q.stage?.highlight[0] ?? ""}`;

function build(topic: Topic, loadedIds: readonly string[]): Question {
  const pool = loadedIds.filter((id) => id !== "skin" && ORGANS[id]);
  switch (topic) {
    case "identify": {
      const id = pick(pool);
      // Distractors from the same region first, so the answer isn't given away by position alone.
      const others = shuffle(pool.filter((x) => baseId(x) !== baseId(id)));
      const names = [...others.filter((x) => ORGANS[x].region === ORGANS[id].region), ...others].map(plain);
      const options = shuffle([plain(id), ...[...new Set(names)].slice(0, 3)]);
      return {
        kind: "choice",
        q: ORGANS[id].system === "muscular" ? "Which muscle is highlighted?" : "Which structure is highlighted?",
        options,
        answer: options.indexOf(plain(id)),
        explain: `${plain(id)}. ${ORGANS[id].description}`,
        stage: { hidden: covering(id), highlight: [id] },
        frame: frameFor(id),
      };
    }
    case "find": {
      const id = pick(FINDABLE.filter((x) => loadedIds.includes(x)));
      const side = /_(left|right)$/.exec(id)?.[1];
      return {
        kind: "find",
        q: `Click the ${side ? `${side} ${lower(id).replace(/^(left|right) /, "")}` : lower(id)} on the model.`,
        target: id,
        explain: `${ORGANS[id].location}${side ? " Sides are the body's own: its left is on your right when you face it." : ""}`,
        stage: { hidden: covering(id), highlight: [] },
        frame: pelvicFrame(id) ?? ["rib_cage", "pelvis", ...(ORGANS[id].region === "Lower limb" ? ["tibia_fibula_left"] : []), ...(ORGANS[id].region === "Head" ? ["skull"] : [])],
      };
    }
    case "system": {
      const id = pick(pool);
      const right = ORGANS[id].system;
      const ids = shuffle([right, ...shuffle([...new Set(pool.map((x) => ORGANS[x].system))].filter((s) => s !== right)).slice(0, 3)]);
      return {
        kind: "choice",
        q: `To which system does the ${lower(id)} mainly belong?`,
        options: ids.map((s) => SYSTEM_BY_ID[s].name),
        answer: ids.indexOf(right),
        explain: `${SYSTEM_BY_ID[right].name}: ${SYSTEM_BY_ID[right].summary}`,
        stage: { hidden: covering(id), highlight: [id] },
        frame: frameFor(id),
      };
    }
    case "beneath":
      return pick(BENEATH);
    case "relation":
      return pick(RELATION);
  }
}
