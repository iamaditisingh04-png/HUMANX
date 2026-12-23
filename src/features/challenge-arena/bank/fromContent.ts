import type { SystemId } from "@/types/anatomy";
import { DISEASE_PROFILES, DISEASE_SYSTEMS, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { FACTS } from "@/data/facts";
import { ORGANS } from "@/data/organs";
import { bookshelfUrl, PATHOLOGY } from "@/data/pathology";
import { SYSTEM_BY_ID } from "@/data/systems";
import { baseLower, baseName, baseOf, membersOfBase, ORGAN_BASES, simSystem, type TopicKey } from "@/data/topics";
import type { SourceLink } from "@/features/ai-tutor/types";
import { variantsWith } from "@/lib/modelConfig";
import { covering, FINDABLE, frameFor, pelvicFrame } from "@/features/dissection/content/questions";
import { notesFor } from "@/features/dissection/content/structures";
import { SIMS } from "@/features/living-human/content";
import type { ArenaQuestion, Category, Difficulty } from "../types";
import { seeded, shuffle } from "./build";

/**
 * Questions made from HUMANX's existing sourced content: structure notes, Living Human lessons
 * and Pathology Lab entries. Nothing is made up here. Wrong options are picked once, from a seed
 * based on the question's id, so the bank is the same for everyone and every time.
 */
const organ = (base: string) => ORGANS[membersOfBase(base)[0]];
const system = (base: string): SystemId => organ(base).system;
const note = (base: string) => notesFor(membersOfBase(base)[0])!;
const sourceOf = (base: string): SourceLink => ({ label: note(base).source.title, url: note(base).source.url });
const PLURAL = new Set(["uterine_ligaments", "teeth", "lung", "kidney", "forearm_bones", "hand_bones", "foot_bones", "tibia_fibula"]);
const thisIs = (base: string) => `${PLURAL.has(base) ? "These are" : "This is"} the ${baseLower(base)}.`;
const firstSentence = (s: string) => /^.*?[.!?](?=\s|$)/.exec(s)?.[0] ?? s;

/** Structures asked about. The spinal cord is left out: only the female model has it, and it lies hidden in the spine. */
export const IN_MODEL = ORGAN_BASES.filter((b) => b !== "spinal_cord");
const EASY = new Set(["skull", "teeth", "rib_cage", "pelvis", "femur", "brain", "heart", "lung", "stomach", "liver", "kidney", "skin", "hand_bones", "foot_bones", "vertebral_column", "quadriceps", "biceps_brachii", "urinary_bladder", "trachea"]);

const about = (base: string, id: string, category: Category, difficulty: Difficulty, q: string, idea = id) => ({
  id,
  category,
  difficulty,
  system: system(base),
  topic: `organ:${base}` as TopicKey,
  structure: base,
  q,
  explain: `${thisIs(base)} ${note(base).beginner}`,
  source: sourceOf(base),
  idea,
});

const bodies = (b: string) => variantsWith(membersOfBase(b));
const sameBody = (a: string, b: string) => bodies(a).some((v) => bodies(b).includes(v));

/** Wrong answers: neighbours first, because they are the useful mistakes. */
function others(base: string, n: number, seed: string, avoid: (b: string) => boolean = () => false): string[] {
  const rng = seeded(seed);
  // Reproductive structures are only offered as mistakes for each other, within one body, so older questions keep their options.
  const own = system(base) === "reproductive";
  const pool = IN_MODEL.filter((b) => b !== base && b !== "skin" && !avoid(b) && (system(b) !== "reproductive" || (own && sameBody(base, b))));
  const near = shuffle(pool.filter((b) => organ(b).region === organ(base).region || system(b) === system(base)), rng).slice(0, n - 1);
  return [...near, ...shuffle(pool.filter((b) => !near.includes(b)), rng)].slice(0, n);
}

/** What is taken away so the structure can be seen. */
export const cleared = (base: string) => {
  const target = membersOfBase(base);
  // The lungs wrap around the heart: only a sliver of it shows until they are gone.
  return [...new Set([...target.flatMap(covering), ...(base === "heart" ? ["lung_left", "lung_right"] : [])])].filter((id) => !target.includes(id));
};

const identify = IN_MODEL.filter((b) => b !== "skin").map(
  (b): ArenaQuestion => ({
    ...about(b, `identify-${b}`, "identification", EASY.has(b) ? "beginner" : "intermediate", system(b) === "muscular" ? "Which muscle is highlighted?" : PLURAL.has(b) ? "Which structures are highlighted?" : "Which structure is highlighted?"),
    type: "identify",
    options: [b, ...others(b, 3, `identify-${b}`)].map(baseName),
    target: membersOfBase(b),
    hide: cleared(b),
    frame: ["Thorax", "Abdomen", "Trunk"].includes(organ(b).region) || system(b) === "reproductive" ? frameFor(membersOfBase(b)[0]) : membersOfBase(b),
  }),
);

/** Visible from the front and large enough to click once their covering is removed. */
export const FIND_BASES = [...new Set(FINDABLE.map(baseOf))];
/** Shows a whole region, so the camera itself doesn't give the answer away. */
export function regionFrame(b: string): string[] {
  const { region } = organ(b);
  // Small bones need a closer view to be clickable, still with neighbours in sight.
  if (b === "patella") return ["tibia_fibula_left", "tibia_fibula_right"];
  if (b === "clavicle") return ["rib_cage"];
  const pelvic = pelvicFrame(membersOfBase(b)[0]);
  if (pelvic) return pelvic;
  if (region === "Head" || region === "Neck") return ["skull", "clavicle_left", "clavicle_right"];
  if (region === "Lower limb" || b === "pelvis") return ["pelvis", "tibia_fibula_left", "tibia_fibula_right"];
  if (["Thorax", "Abdomen", "Trunk"].includes(region) && !["clavicle", "scapula"].includes(b)) return ["rib_cage", "pelvis"];
  return ["skull", "humerus_left", "humerus_right", "rib_cage"];
}
const find = (b: string, id: string, d: Difficulty, q: string, extra: Partial<Pick<ArenaQuestion, "explain" | "idea">> = {}): ArenaQuestion => ({
  ...about(b, id, "identification", d, q),
  ...extra,
  type: "find",
  target: membersOfBase(b),
  hide: cleared(b),
  frame: regionFrame(b),
});
const one = (b: string) => (membersOfBase(b).length > 1 ? `either ${b === "lung" || b === "kidney" ? b : baseLower(b)}` : `the ${baseLower(b)}`);
const findByName = FIND_BASES.map((b) => find(b, `find-${b}`, "beginner", `Select ${one(b)} on the model.`));
const findByClue = FIND_BASES.map((b) => find(b, `find-clue-${b}`, "intermediate", `Find this structure on the model: “${FACTS[b].clue}.”`, { idea: `clue-${b}` }));

/** One anatomical detail that belongs to one structure only. All come from the structure notes. */
const DETAIL: Record<string, string> = {
  pelvis: "Find the structure that carries the acetabulum, the socket of the hip joint.",
  humerus: "Find the bone whose trochlea articulates with the ulna.",
  femur: "Find the bone with the linea aspera along the back of its shaft.",
  skull: "Find the structure whose bones are mostly joined by sutures.",
  patella: "Find the body’s largest sesamoid bone.",
  brain: "Find the organ whose hemispheres are linked by the corpus callosum.",
  stomach: "Find the organ with a fundus and a pylorus.",
  heart: "Find the organ whose apex lies just left of the sternum.",
  large_intestine: "Find the organ with a right and a left colic flexure.",
  small_intestine: "Find the organ made up of the duodenum, jejunum and ileum.",
  kidney: "Find an organ built from nephrons.",
  liver: "Find the organ that the hepatic portal vein enters at the porta hepatis.",
  clavicle: "Find the bone that meets the manubrium at one end and the acromion at the other.",
  lung: "Find an organ covered by visceral pleura.",
  biceps_brachii: "Find the muscle that inserts on the radial tuberosity.",
  quadriceps: "Find the muscle group that includes rectus femoris.",
  uterus: "Find the organ whose middle layer is the myometrium.",
  ovary: "Find an organ in which follicles develop.",
  testis: "Find an organ that contains seminiferous tubules.",
};
const findByDetail = FIND_BASES.filter((b) => DETAIL[b]).map((b) => find(b, `find-detail-${b}`, "advanced", DETAIL[b], { explain: `${thisIs(b)} ${note(b).advanced}` }));

const byClue = IN_MODEL.map(
  (b): ArenaQuestion => ({
    ...about(b, `clue-${b}`, "function", EASY.has(b) ? "beginner" : "intermediate", `Which structure is this? “${FACTS[b].clue}.”`),
    type: "choice",
    options: [b, ...others(b, 3, `clue-${b}`)].map(baseName),
  }),
);

const ONE_WORD: Record<string, string> = { thyroid: "thyroid", quadriceps: "quadriceps", vertebral_column: "vertebra", rib_cage: "rib", forearm_bones: "radius", tibia_fibula: "tibia", hand_bones: "carpal", foot_bones: "talus", urinary_bladder: "bladder" };
const mentions = (text: string, b: string) => text.toLowerCase().includes(ONE_WORD[b] ?? baseLower(b).replace(/s$/, ""));
/** Identify by position. Structures mentioned in the description are never wrong answers. */
const byPosition = IN_MODEL.filter((b) => !note(b).relations.toLowerCase().includes(baseLower(b).replace(/s$/, ""))).map((b): ArenaQuestion => {
  const text = note(b).relations;
  return {
    ...about(b, `position-${b}`, "location", "intermediate", `Which structure is described by its position? “${text}”`),
    type: "choice",
    options: [b, ...others(b, 3, `position-${b}`, (x) => mentions(text, x) || system(x) === system(b))].map(baseName),
  };
});

/** "Where is it?" from the structure's own location text. Lungs and kidneys are described one side at a time, so they are left out. */
const placeOf = (b: string) => organ(b).location.replace(/ \((left|right)\)/, "");
const whereIs = IN_MODEL.filter((b) => b !== "skin" && b !== "lung" && b !== "kidney").map((b): ArenaQuestion => {
  const rng = seeded(`where-${b}`);
  // Wrong answers come from other regions, so no two places could both be right.
  const wrong = shuffle(IN_MODEL.filter((x) => x !== "skin" && x !== "lung" && x !== "kidney" && organ(x).region !== organ(b).region), rng).slice(0, 3);
  return {
    ...about(b, `where-${b}`, "location", "beginner", `Where ${PLURAL.has(b) ? "are" : "is"} the ${baseLower(b)}?`),
    explain: `${placeOf(b)} ${note(b).relations}`,
    type: "choice",
    options: [b, ...wrong].map(placeOf),
  };
});

const statements = IN_MODEL.flatMap((b): ArenaQuestion[] => {
  const first = firstSentence(note(b).beginner);
  return [
    { ...about(b, `true-${b}`, "function", "beginner", first), type: "truefalse", answer: true, explain: note(b).beginner.slice(first.length).trim() || note(b).relations },
    { ...about(b, `myth-${b}`, "function", "intermediate", FACTS[b].myth), type: "truefalse", answer: false, explain: FACTS[b].fix },
  ];
});

const BASIC_TERMS = new Set(["Epidermis", "Enamel", "Incisor", "Carpals", "Flexion", "Extension", "Bile", "Peristalsis", "Cerebral cortex", "Brain stem", "Intervertebral disc", "Head of the femur"]);
const DETAILED_TERMS = new Set(
  "Foramen magnum|Primary curve|Sternal angle|Acetabulum|Sacroiliac joint|Glenoid cavity|Coracoid process|Intertubercular groove|Trochlea|Capitulum|Radial tuberosity|Linea aspera|Tibial tuberosity|Medial malleolus|Talus|Parafollicular cells|Isthmus|Carina|Trachealis|Hilum|Mediastinum|Aortic hiatus|Esophageal hiatus|Porta hepatis|Fundus|Pylorus|Ruga|Retroperitoneal|Islets of Langerhans|Ileum|Left colic flexure|Red pulp|White pulp|Renal hilum|Detrusor|Trigone|Patellar ligament|Quadriceps tendon|Origin|Insertion".split("|"),
);
/** Terms whose definitions overlap, so one is never offered as a wrong answer for the other. */
const ALIKE = [
  ["Hilum", "Renal hilum", "Porta hepatis"],
  ["Patellar ligament", "Quadriceps tendon", "Tibial tuberosity", "Sesamoid bone"],
  ["Carpals", "Metacarpals", "Tarsals"],
  ["Duodenum", "Jejunum", "Ileum"],
  ["Base", "Apex"],
];
/** Definitions that only make sense beside their structure's name get it added here. */
const FULLER: Record<string, string> = {
  Duodenum: "First and shortest part of the small intestine; receives bile and pancreatic juice.",
  Jejunum: "Middle part of the small intestine.",
  Ileum: "Last part of the small intestine; joins the cecum.",
  "Linea aspera": "Rough line for muscle attachment on the back of the femur’s shaft.",
  "Porta hepatis": "The “gate” of the liver, where its vessels enter.",
};
const TERMS = IN_MODEL.flatMap((b) => note(b).terms.map((t) => ({ term: t.term, def: FULLER[t.term] ?? t.def, base: b })));
const inText = (t: string) => (/Langerhans/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t.toLowerCase());
const terms = TERMS.map((t): ArenaQuestion => {
  const id = `term-${t.base}-${t.term.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  const rng = seeded(id);
  const pool = TERMS.filter((x) => x.term !== t.term && !ALIKE.some((g) => g.includes(x.term) && g.includes(t.term)));
  // Other terms of the same structure first, then of the same body system.
  const same = pool.filter((x) => x.base === t.base);
  const near = pool.filter((x) => x.base !== t.base && system(x.base) === system(t.base));
  const far = pool.filter((x) => system(x.base) !== system(t.base));
  const wrong = [same, near, far].flatMap((g) => shuffle(g, rng)).slice(0, 3);
  return {
    ...about(t.base, id, "terminology", BASIC_TERMS.has(t.term) ? "beginner" : DETAILED_TERMS.has(t.term) ? "advanced" : "intermediate", `In the study of the ${baseLower(t.base)}, what does “${inText(t.term)}” mean?`),
    type: "choice",
    options: [t.def, ...wrong.map((w) => w.def)],
    explain: `${t.term}: ${t.def.charAt(0).toLowerCase()}${t.def.slice(1)} ${note(t.base).beginner}`,
  };
});

const GROUPS: [id: string, difficulty: Difficulty, bases: string[]][] = [
  ["match-organs", "beginner", ["heart", "lung", "kidney", "liver"]],
  ["match-digestion", "beginner", ["esophagus", "stomach", "small_intestine", "large_intestine"]],
  ["match-axial", "beginner", ["skull", "vertebral_column", "rib_cage", "pelvis"]],
  ["match-leg", "intermediate", ["femur", "patella", "tibia_fibula", "foot_bones"]],
  ["match-arm", "intermediate", ["clavicle", "humerus", "forearm_bones", "hand_bones"]],
  ["match-glands", "intermediate", ["thyroid", "pancreas", "spleen", "urinary_bladder"]],
];
const matches = [
  ...GROUPS.map(
    ([id, difficulty, bases]): ArenaQuestion => ({
      ...about(bases[0], id, "function", difficulty, "Match each structure with its description."),
      topic: `system:${system(bases[0])}`,
      type: "match",
      pairs: bases.map((b) => ({ left: baseName(b), right: FACTS[b].clue })),
      explain: "Each description fits only one of these structures.",
    }),
  ),
  {
    ...about("heart", "match-systems", "relationships", "beginner", "Match each structure with its body system."),
    topic: "system:cardiovascular",
    type: "match",
    pairs: ["brain", "aorta", "trachea", "femur"].map((b) => ({ left: baseName(b), right: `${SYSTEM_BY_ID[system(b)].name} system` })),
    explain: "Organs of one system work together, and they also depend on the other systems.",
  } satisfies ArenaQuestion,
];

/** Which of a simulation's sources covers each lesson question, where it isn't the first one. */
const LESSON_SOURCE: Record<string, number> = {
  "circulation-beginner-1": 1,
  "circulation-advanced-2": 1,
  "neural-beginner-1": 1,
  "neural-beginner-2": 3,
  "neural-advanced-1": 1,
  "neural-advanced-2": 3,
  "neural-advanced-3": 4,
  "muscle-beginner-1": 1,
  "muscle-beginner-2": 2,
};
const lessons = SIMS.flatMap((s) =>
  (["beginner", "advanced"] as const).flatMap((level) =>
    s[level].quiz.map((x, i): ArenaQuestion => {
      const id = `lesson-${s.id}-${level}-${i + 1}`;
      const from = s.sources[LESSON_SOURCE[id.slice(7)] ?? 0];
      return {
        id,
        category: "physiology",
        system: simSystem(s.id),
        difficulty: level,
        topic: `simulation:${s.id}`,
        structure: s.highlight[0] ? baseOf(s.highlight[0]) : null,
        q: x.q,
        explain: x.explain,
        source: { label: `${from.publisher}, ${from.title}`, url: from.url },
        idea: id,
        type: "choice",
        options: [x.options[x.answer], ...x.options.filter((_, j) => j !== x.answer)],
      };
    }),
  ),
);

/** Only conditions whose stages follow one another. In the rest, several changes happen together. */
const SEQUENCED = ["atherosclerosis", "coronary_artery_disease", "pneumonia", "alzheimers", "multiple_sclerosis", "cirrhosis", "peptic_ulcer", "kidney_stones", "ckd", "diabetes_type1", "diabetes_type2"];

function disease(d: DiseaseProfile): ArenaQuestion[] {
  const name = inSentence(d.name);
  const p = PATHOLOGY[d.id];
  const bases = [...new Set(d.affected.map((a) => baseOf(a.id)))];
  const primary = [...new Set(d.affected.filter((a) => a.role === "primary").map((a) => baseOf(a.id)))];
  const make = (kind: string, difficulty: Difficulty, q: string, explain: string) => ({
    id: `${kind}-${d.id}`,
    category: "pathology" as const,
    system: d.system,
    difficulty,
    topic: `disease:${d.id}` as TopicKey,
    structure: primary.find((b) => b !== "spinal_cord") ?? null,
    q,
    explain,
    source: { label: `StatPearls: ${p.bookshelf.title}`, url: bookshelfUrl(p.bookshelf.id) },
    idea: `${kind}-${d.id}`,
  });
  // Statements from conditions that share no system and no structure, so they are false here.
  const strangers = shuffle(
    DISEASE_PROFILES.filter((o) => o.system !== d.system && !o.affected.some((a) => bases.includes(baseOf(a.id)))),
    seeded(`change-${d.id}`),
  );
  const touched = new Set(bases.map((b) => organ(b).system));
  const systems = shuffle(
    [...DISEASE_SYSTEMS, "skeletal" as const, "integumentary" as const].filter((s) => s !== d.system && !touched.has(s)),
    seeded(`system-${d.id}`),
  ).slice(0, 3);
  const wrong = strangers.at(-1)!;
  const out: ArenaQuestion[] = [
    { ...make("system", "beginner", `Which body system is mainly involved in ${name}?`, p.overview), type: "choice", options: [d.system, ...systems].map((s) => SYSTEM_BY_ID[s].name) },
    { ...make("change", "intermediate", `What changes in the body with ${name}?`, d.changes.slice(1).join(" ")), type: "choice", options: [d.changes[0], ...strangers.slice(0, 2).map((o) => o.changes[0])] },
    { ...make("healthy", "intermediate", `Which statement describes healthy anatomy, without ${name}?`, "The other statements describe what changes in this condition."), type: "choice", options: [d.healthy, ...d.changes.slice(0, 2)] },
    { ...make("swap", "intermediate", `This happens in ${name}: “${wrong.changes[0]}”`, `That describes ${inSentence(wrong.name)}. In ${name}: ${d.changes[0]}`), type: "truefalse", answer: false },
    { ...make("sign", "intermediate", `This happens in ${name}: “${d.changes[1]}”`, p.overview), type: "truefalse", answer: true },
  ];
  if (SEQUENCED.includes(d.id)) out.push({ ...make("stages", "advanced", `Order the stages of ${name}.`, p.stages.map((s) => `${s.title}: ${s.text}`).join(" ")), type: "order", steps: p.stages.map((s) => s.title) });
  if (primary.length === 1 && FIND_BASES.includes(primary[0])) {
    const why = d.affected.find((a) => baseOf(a.id) === primary[0])!.note;
    out.push({ ...make("where", "intermediate", `Find the structure mainly affected by ${name}.`, `${thisIs(primary[0])} ${why}`), type: "find", target: membersOfBase(primary[0]), hide: cleared(primary[0]), frame: regionFrame(primary[0]) });
  }
  return out;
}

/** `right` is null where the condition's own first listed change is the answer. */
function matchConditions(id: string, difficulty: Difficulty, q: string, pairs: [diseaseId: string, right: string | null][]): ArenaQuestion {
  const all = pairs.map(([x, right]) => ({ d: DISEASE_PROFILES.find((y) => y.id === x)!, right }));
  const { d } = all[0];
  return {
    id,
    category: "pathology",
    system: d.system,
    difficulty,
    topic: `disease:${d.id}`,
    structure: null,
    q,
    explain: "Each condition has its full entry in the Pathology Lab.",
    source: { label: `StatPearls: ${PATHOLOGY[d.id].bookshelf.title}`, url: bookshelfUrl(PATHOLOGY[d.id].bookshelf.id) },
    idea: id,
    type: "match",
    pairs: all.map((x) => ({ left: x.d.name, right: x.right ?? x.d.changes[0] })),
  };
}
const diseaseMatches = [
  matchConditions("match-where-1", "beginner", "Match each condition with where it mainly occurs.", [["asthma", "The airways"], ["cirrhosis", "The liver"], ["ckd", "The kidneys"], ["parkinsons", "The brain"]]),
  matchConditions("match-where-2", "beginner", "Match each condition with where it mainly occurs.", [["pneumonia", "The air sacs of the lungs"], ["peptic_ulcer", "The lining of the stomach or duodenum"], ["diabetes_type1", "The pancreas"], ["atherosclerosis", "The walls of the arteries"]]),
  matchConditions("match-change-1", "advanced", "Match each condition with its key change.", [["alzheimers", null], ["kidney_stones", null], ["copd", "Walls between many air sacs are destroyed."], ["diabetes_type2", null]]),
  matchConditions("match-change-2", "advanced", "Match each condition with its key change.", [["multiple_sclerosis", null], ["diabetes_type1", null], ["atherosclerosis", null], ["cirrhosis", null]]),
];

export const FROM_CONTENT: ArenaQuestion[] = [...identify, ...findByName, ...findByClue, ...findByDetail, ...byClue, ...byPosition, ...whereIs, ...statements, ...terms, ...matches, ...lessons, ...DISEASE_PROFILES.flatMap(disease), ...diseaseMatches];
