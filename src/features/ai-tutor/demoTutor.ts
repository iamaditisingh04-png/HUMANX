import type { SystemId } from "@/types/anatomy";
import { getProfile, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { FACTS, LINKS, SYSTEM_SOURCE, type Link } from "@/data/facts";
import { getOrgan, ORGANS } from "@/data/organs";
import { bookshelfUrl, PATHOLOGY } from "@/data/pathology";
import { SYSTEM_BY_ID } from "@/data/systems";
import { baseLower, baseName, baseOf, getTopic, membersOfBase, simSystem } from "@/data/topics";
import { getQuestion } from "@/features/challenge-arena/bank/all";
import { answerText, givenText, grade, type Given } from "@/features/challenge-arena/engine";
import type { ArenaQuestion } from "@/features/challenge-arena/types";
import { notesFor } from "@/features/dissection/content/structures";
import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import type { SourceLink, TutorAnswer, TutorContext, TutorLevel } from "./types";
import { organsIn, suggestActions, systemsIn, tourFor, understand } from "./understand";

/**
 * BUILT-IN DEMONSTRATION MODE — not AI.
 * Answers are assembled with simple rules from HUMANX's own sourced content (structure notes,
 * lessons, condition entries). Nothing is generated: if the content doesn't cover a question,
 * the answer says so.
 */

const LIMIT = "This is the built-in demo, not AI. It picks from HUMANX's written content and cannot reason beyond it.";

type Part = Omit<TutorAnswer, "actions" | "topic">;
type Section = TutorAnswer["sections"][number];

/** Names that take "are" and "do". */
const PLURAL = new Set(["teeth", "lung", "kidney", "forearm_bones", "hand_bones", "foot_bones", "tibia_fibula"]);
const be = (id: string) => (PLURAL.has(baseOf(id)) ? "are" : "is");
const doVerb = (id: string) => (PLURAL.has(baseOf(id)) ? "do" : "does");

function organSources(base: string): SourceLink[] {
  const note = notesFor(membersOfBase(base)[0]);
  const name = baseLower(base);
  return [
    ...(note ? [{ label: note.source.title, url: note.source.url }] : []),
    { label: `MedlinePlus search: ${name}`, url: `https://vsearch.nlm.nih.gov/vivisimo/cgi-bin/query-meta?v%3Aproject=medlineplus&v%3Asources=medlineplus-bundle&query=${encodeURIComponent(name)}` },
  ];
}

const diseaseSources = (d: DiseaseProfile): SourceLink[] => [
  { label: `MedlinePlus: ${d.name}`, url: d.medlinePlus.url },
  { label: d.nih.label, url: d.nih.url },
  { label: `StatPearls: ${PATHOLOGY[d.id].bookshelf.title}`, url: bookshelfUrl(PATHOLOGY[d.id].bookshelf.id) },
];

const does = (d: DiseaseProfile) => (d.id === "kidney_stones" ? "do" : "does");

/** The five questions the Pathology Lab suggests; each maps onto a part of the condition's entry. */
export const pathologyQuestions = (d: DiseaseProfile) => {
  const name = inSentence(d.name);
  return {
    develops: `How ${does(d)} ${name} develop?`,
    organs: `Which organs are affected by ${name}?`,
    simply: `Explain the mechanism of ${name} simply`,
    compare: `What changes between healthy and affected tissue in ${name}?`,
    connection: `How ${does(d)} ${name} relate to another body system?`,
  };
};

function pathologyAnswer(q: string, d: DiseaseProfile, level: TutorLevel): Part | null {
  const p = PATHOLOGY[d.id];
  const asked = pathologyQuestions(d);
  let part: { title: string; sections: Section[] } | null = null;
  if (/another (body )?system|other systems?|relate to/i.test(q)) part = { title: asked.connection, sections: [{ heading: "Connection", points: [p.connection] }] };
  else if (/which (organ|structure|part)|organs? (does|are|is)|structures? are/i.test(q))
    part = { title: asked.organs, sections: [{ heading: "Structures", points: d.affected.map((a) => `${ORGANS[a.id]?.name ?? a.id}: ${a.note}`) }, { heading: "In the 3D model", points: [d.modelNote] }] };
  else if (/symptom|signs? of/i.test(q)) part = { title: `Symptoms of ${inSentence(d.name)}`, sections: [{ heading: "Common symptoms", points: p.symptoms }] };
  else if (/diagnos|tested for|detect/i.test(q)) part = { title: `How clinicians diagnose ${inSentence(d.name)}`, sections: [{ heading: "Diagnosis in general", points: [p.diagnosis] }] };
  else if (/treat|therap|manage/i.test(q)) part = { title: `Treatment of ${inSentence(d.name)}`, sections: [{ heading: "Treatment in general", points: [p.treatment] }] };
  else if (/healthy|normal|compare|differen/i.test(q)) part = { title: asked.compare, sections: [{ heading: "Healthy", points: [d.healthy] }, { heading: "Affected", points: d.changes }] };
  else if (/simpl/i.test(q)) part = { title: asked.simply, sections: [{ heading: "In one idea", points: [p.overview] }, { heading: "Step by step", points: p.stages.map((s) => s.title) }] };
  else if (/develop|mechanism|progress|stage|cause/i.test(q))
    part = { title: asked.develops, sections: [{ heading: "Causes and risk factors", points: p.causes }, { heading: "Stages", points: p.stages.map((s) => (level === "beginner" ? `${s.title}.` : `${s.title}. ${s.text}`)) }] };
  else if (/^\s*(what (is|are)|explain|tell me about|describe)\b/i.test(q) && !/affect|happen/i.test(q))
    part = { title: d.name, sections: [{ heading: "Overview", points: [p.overview] }, { heading: "Healthy anatomy", points: [d.healthy] }, { heading: "What changes", points: level === "beginner" ? d.changes.slice(0, 2) : d.changes }] };
  if (!part) return null;
  return {
    ...part,
    established: ["Summarised by HUMANX from the MedlinePlus, NIH and NCBI Bookshelf pages listed as sources."],
    uncertain: ["How a condition develops varies between people.", LIMIT],
    sources: diseaseSources(d),
  };
}

function diseaseEffect(d: DiseaseProfile, base: string | null, level: TutorLevel): Part {
  const hit = base ? d.affected.find((a) => baseOf(a.id) === base) : undefined;
  const name = inSentence(d.name);
  const sections: Section[] = [];
  if (base && !hit) sections.push({ heading: `${PLURAL.has(base) ? "Are" : "Is"} the ${baseLower(base)} affected?`, points: [`HUMANX does not list the ${baseLower(base)} among the structures ${name} mainly affects.`] });
  if (hit && base) sections.push({ heading: `Effect on the ${baseLower(base)}`, points: [hit.note] });
  sections.push({ heading: "Normal anatomy", points: [d.healthy] });
  sections.push({ heading: `What changes in ${name}`, points: level === "beginner" ? d.changes.slice(0, 2) : d.changes });
  if (level === "advanced") {
    sections.push({ heading: "Mechanism", points: PATHOLOGY[d.id].stages.map((s) => `${s.title}. ${s.text}`) });
    sections.push({ heading: "Structures involved", points: d.affected.map((a) => `${ORGANS[a.id]?.name ?? a.id} (${a.role}): ${a.note}`) });
  }
  return {
    title: base ? `How ${does(d)} ${name} affect the ${baseLower(base)}?` : `How ${does(d)} ${name} change the body?`,
    sections,
    established: ["The changes listed are well-established features of this condition, summarised by HUMANX from the NIH sources below."],
    uncertain: ["How a condition affects a particular person varies. Only a clinician who examines someone can judge that.", d.modelNote, LIMIT],
    sources: diseaseSources(d),
  };
}

/** Function, position, system or connections of one structure, at the chosen level. */
function organAnswer(q: string, base: string, level: TutorLevel): Part {
  const ids = membersOfBase(base);
  const o = ORGANS[ids[0]];
  const note = notesFor(o.id);
  const fact = FACTS[base];
  const system = SYSTEM_BY_ID[o.system];
  const name = baseLower(base);
  const related = [...new Set(ids.flatMap((id) => ORGANS[id].related).filter((id) => ORGANS[id] && !ids.includes(id)).map(baseName))];
  const where = note?.relations ?? o.location;
  const links = LINKS.filter((l) => l.organs.slice(0, 2).includes(base));
  const tail: Pick<Part, "established" | "uncertain" | "sources"> = {
    established: [note ? `Follows ${note.source.title}.` : `From HUMANX's reference entry for the ${name}.`],
    uncertain: [...(note?.modelNote ? [note.modelNote] : []), LIMIT],
    sources: organSources(base),
  };
  const nearby: Section[] = related.length ? [{ heading: "Nearby and related structures", points: [related.join(", ")] }] : [];

  if (/which system|what system|belong/i.test(q))
    return { title: `Which system ${doVerb(base)} the ${name} belong to?`, sections: [{ heading: "System", points: [`The ${name} ${PLURAL.has(base) ? "belong" : "belongs"} to the ${system.name.toLowerCase()} system.`, system.summary] }], ...tail };
  if (/surround|next to|near|neighbou?r|beside|around it|where|locat|position/i.test(q)) return { title: `Where ${be(base)} the ${name}?`, sections: [{ heading: "Position", points: [where] }, ...nearby], ...tail };
  if (/connect|relat|other organs|work with/i.test(q))
    return {
      title: `How ${doVerb(base)} the ${name} connect to other structures?`,
      sections: [...nearby, ...links.map((l) => ({ heading: l.title, points: level === "advanced" ? l.mechanism : level === "intermediate" ? l.steps : [l.simple] }))],
      ...tail,
      sources: [...tail.sources, ...links.flatMap((l) => l.sources.map(asLink))].filter((s, i, all) => all.findIndex((x) => x.url === s.url) === i),
    };

  const terms: Section[] = note?.terms.length ? [{ heading: "Key terms", points: note.terms.map((t) => `${t.term}: ${t.def}`) }] : [];
  const sections: Section[] =
    level === "beginner"
      ? [
          { heading: "In simple words", points: [note?.beginner ?? o.description] },
          ...(fact?.likeness ? [{ heading: "A way to picture it", points: [`${fact.likeness} This is only a comparison.`] }] : []),
          { heading: "Where it is", points: [where] },
        ]
      : level === "intermediate"
        ? [{ heading: "What it does", points: o.functions }, { heading: "Structure", points: [o.description] }, { heading: "Position", points: [where] }, ...terms]
        : [{ heading: "Structure", points: [note?.advanced ?? o.description] }, { heading: "Functions", points: o.functions }, ...links.map((l) => ({ heading: l.title, points: l.mechanism })), { heading: "Position", points: [where] }, ...terms];
  return { title: `What ${doVerb(base)} the ${name} do?`, sections, ...tail };
}

const asLink = (s: { title: string; url: string }): SourceLink => ({ label: s.title, url: s.url });

function simAnswer(id: SimId, level: TutorLevel): Part {
  const s = SIM_BY_ID[id];
  const l = level === "advanced" ? s.advanced : s.beginner;
  return {
    title: s.title,
    sections: [
      { heading: "In short", points: [l.what] },
      { heading: "Step by step", points: l.how },
      { heading: "Why it matters", points: [level === "beginner" ? l.why : s.advanced.why] },
      ...(level === "beginner" ? [] : [{ heading: "Key terms", points: l.terms.map((t) => `${t.term}: ${t.def}`) }, { heading: "Structures involved", points: s.structures.map((x) => `${x.name}: ${x.role}`) }]),
    ],
    established: [`Textbook values for a healthy resting adult, from ${s.sources[0].publisher}.`],
    uncertain: ["The Living Human simulation is simplified for teaching. It is not a measurement.", LIMIT],
    sources: s.sources.map((x) => ({ label: `${x.publisher}: ${x.title}`, url: x.url })),
  };
}

function linkAnswer(l: Link, level: TutorLevel): Part {
  return {
    title: l.title,
    sections: [
      { heading: "The main idea", points: [l.simple] },
      ...(level === "advanced" ? [] : [{ heading: "Step by step", points: l.steps }]),
      ...(level === "beginner" ? [] : [{ heading: "Mechanism", points: l.mechanism }]),
    ],
    established: [`Follows ${l.sources.map((s) => s.title).join(" and ")}.`],
    uncertain: [LIMIT],
    sources: l.sources.map(asLink),
  };
}

/** Two structures without a written connection: an honest side-by-side. */
function pairAnswer(a: string, b: string): Part {
  const x = ORGANS[membersOfBase(a)[0]];
  const y = ORGANS[membersOfBase(b)[0]];
  const lists = (from: string, to: string) => membersOfBase(from).some((id) => ORGANS[id].related.some((r) => baseOf(r) === to));
  return {
    title: `How are the ${baseLower(a)} and the ${baseLower(b)} related?`,
    sections: [
      {
        heading: "Connection",
        points: [
          lists(a, b) || lists(b, a) ? `HUMANX lists the ${baseLower(a)} and the ${baseLower(b)} as related structures.` : "HUMANX does not list a direct connection between these two structures.",
          x.system === y.system ? `Both belong to the ${SYSTEM_BY_ID[x.system].name.toLowerCase()} system.` : `They belong to different systems: ${SYSTEM_BY_ID[x.system].name.toLowerCase()} and ${SYSTEM_BY_ID[y.system].name.toLowerCase()}.`,
        ],
      },
      { heading: baseName(a), points: [notesFor(x.id)?.relations ?? x.location, ...x.functions.slice(0, 2)] },
      { heading: baseName(b), points: [notesFor(y.id)?.relations ?? y.location, ...y.functions.slice(0, 2)] },
    ],
    established: ["Positions and functions come from HUMANX's reference entries."],
    uncertain: ["HUMANX has no written explanation of how these two work together, so this only compares them.", LIMIT],
    sources: [...organSources(a).slice(0, 1), ...organSources(b).slice(0, 1)],
  };
}

function systemAnswer(id: SystemId, level: TutorLevel): Part {
  const s = SYSTEM_BY_ID[id];
  const members = [...new Set(Object.values(ORGANS).filter((o) => o.system === id).map((o) => baseOf(o.id)))];
  const links = LINKS.filter((l) => l.systems.includes(id));
  const source = SYSTEM_SOURCE[id];
  return {
    title: `The ${s.name.toLowerCase()} system`,
    sections: [
      { heading: "What it does", points: [s.summary] },
      members.length
        ? {
            heading: "Structures you can see in HUMANX",
            points: level === "beginner" ? members.slice(0, 6).map((m) => notesFor(membersOfBase(m)[0])?.beginner ?? baseName(m)) : members.slice(0, 8).map((m) => `${baseName(m)}: ${ORGANS[membersOfBase(m)[0]].functions.slice(0, 2).join("; ")}`),
          }
        : { heading: "In HUMANX", points: ["The 3D model has no structures from this system yet, so there is nothing to show or quiz."] },
      ...(links.length ? [{ heading: "How it works with other systems", points: links.map((l) => (level === "advanced" ? `${l.title}: ${l.mechanism[0]}` : l.simple)) }] : []),
    ],
    established: source ? [`For the full section, read ${source.title}.`] : [],
    uncertain: ["The 3D model does not contain every structure of this system.", LIMIT],
    sources: source ? [asLink(source)] : [],
  };
}

function tourAnswer(id: TourId): Part {
  const t = TOURS[id];
  return {
    title: `A tour: ${t.title.charAt(0).toLowerCase()}${t.title.slice(1)}`,
    sections: [
      { heading: "Where we start", points: [t.steps[0].beginner] },
      { heading: `${t.steps.length} stops in the 3D body`, points: [t.steps.map((s) => s.title).join(" → ")] },
      { heading: "How it works", points: ["I highlight each structure, move the camera to it and explain it. Pause whenever you want to look around. It ends with a knowledge check."] },
    ],
    established: [],
    uncertain: [LIMIT],
    sources: [],
  };
}

const PERSONAL_ANSWER: Part = {
  title: "I can't help with personal medical questions",
  sections: [{ heading: "What I can do", points: ["Explain how body structures work and how diseases change them in general.", "Point you to trustworthy public health information."] }],
  established: [],
  uncertain: [],
  sources: [{ label: "MedlinePlus: health information", url: "https://medlineplus.gov/" }],
  safetyNote:
    "HUMANX can't diagnose conditions or recommend treatment for you or anyone else. Please talk to a doctor or another qualified health professional. If it's an emergency, contact your local emergency number.",
};

/** True when the student means the challenge question itself, not another topic they have named. */
const aboutChallenge = (q: string, ctx: TutorContext) =>
  !/\bquiz|\btour\b/i.test(q) &&
  (/\b(question|answer(ed)?|wrong|right|correct|mistake|case)\b/i.test(q) || (!organsIn(q).length && !systemsIn(q).length && /\b(this|it|why|explain|simpl\w*)\b/i.test(q) && !understand(q, { ...ctx, organId: null, systemId: null, diseaseId: null, simId: null, challenge: null }).topic));

/** Why a challenge answer was right or wrong, from the question's own sourced explanation. */
function challengeAnswer(q: ArenaQuestion, given: Given, level: TutorLevel): Part {
  const right = grade(q, given);
  const t = getTopic(q.topic);
  const plain = t?.kind === "organ" ? notesFor(membersOfBase(t.id)[0])?.beginner : t?.kind === "disease" ? PATHOLOGY[t.id]?.overview : t?.kind === "simulation" ? SIM_BY_ID[t.id as keyof typeof SIM_BY_ID].beginner.what : null;
  return {
    title: right ? "Why your answer is right" : "Why that answer is not right",
    sections: [
      { heading: "The question", points: [...(q.scene ? [q.scene] : []), q.q] },
      { heading: right ? "Your answer" : "Your answer and the right one", points: right ? [answerText(q)] : [`You answered: ${givenText(q, given)}`, `Right answer: ${answerText(q)}`] },
      { heading: "Why", points: [q.explain] },
      ...(plain && level === "beginner" && !q.explain.includes(plain) ? [{ heading: "In plain words", points: [plain] }] : []),
    ],
    established: [],
    uncertain: [...(q.scene ? ["The case is made up for teaching. It is not about a real person."] : []), LIMIT],
    sources: [q.source],
  };
}

/** A level asked for in the question wins for that one answer. */
export const levelOf = (q: string, level: TutorLevel): TutorLevel =>
  /\b(simple|simply|beginner|easy|easily)\b|like i'?m/i.test(q) ? "beginner" : /\b(advanced|in depth|technical(ly)?|in detail)\b/i.test(q) ? "advanced" : level;

export function demoAnswer(question: string, ctx: TutorContext): TutorAnswer {
  const q = question.trim();
  const level = levelOf(q, ctx.level);
  const u = understand(q, ctx);
  const finish = (part: Part): TutorAnswer => ({ ...part, topic: u.topic ?? undefined, actions: suggestActions(u, ctx) });

  if (u.personal) return PERSONAL_ANSWER;
  const asked = getQuestion(ctx.challenge?.id);
  if (asked && aboutChallenge(q, ctx)) return { ...finish(challengeAnswer(asked, ctx.challenge!.given, level)), topic: asked.topic };
  const tour = u.wantsTour && !u.disease ? tourFor(u) : null;
  if (tour) return finish(tourAnswer(tour));
  if (u.disease) {
    const named = u.organs[0] ?? null;
    return finish((!named && pathologyAnswer(q, u.disease, level)) || diseaseEffect(u.disease, named, level));
  }
  if (u.link) return finish(linkAnswer(u.link, level));
  if (u.organs.length >= 2) return finish(pairAnswer(u.organs[0], u.organs[1]));
  if (u.sim) return finish(simAnswer(u.sim, level));
  if (u.organ) return finish(organAnswer(q, u.organ, level));
  if (u.system) return finish(systemAnswer(u.system, level));
  if (u.wantsQuiz)
    return {
      title: "What should the quiz be about?",
      sections: [{ heading: "Choose a topic", points: ["Name it: “Quiz me on the heart” or “Quiz me on asthma”.", "Or select a structure in the 3D body first, then ask “Quiz me on this”."] }],
      established: [],
      uncertain: [LIMIT],
      sources: [],
    };
  return {
    title: "I don't have written content for that question",
    sections: [
      {
        heading: "Things you can ask",
        points: [
          "Name a structure: “What does the liver do?”",
          "Name a process: “How does breathing work?”",
          "Name a condition: “How does asthma develop?”",
          "Ask about a connection: “How do the kidneys regulate blood pressure?”",
          "Select something in the 3D body first, then ask “What does this do?”",
        ],
      },
    ],
    established: [],
    uncertain: [LIMIT],
    sources: [],
  };
}

/** Suggested questions for what the student is looking at. */
export function suggestions(ctx: TutorContext): string[] {
  const asked = getQuestion(ctx.challenge?.id);
  if (asked) return [grade(asked, ctx.challenge!.given) ? "Why is my answer right?" : "Why was my answer wrong?", "Explain this question more simply", "Quiz me on this"];
  const organ = getOrgan(ctx.organId);
  const disease = getProfile(ctx.diseaseId);
  if (disease) {
    const { organs, ...rest } = pathologyQuestions(disease);
    return [organ ? `How ${does(disease)} ${inSentence(disease.name)} affect the ${baseLower(organ.id)}?` : organs, ...Object.values(rest)];
  }
  if (organ) return [`What ${doVerb(organ.id)} the ${baseLower(organ.id)} do?`, "What structures surround it?", "How does it connect to other organs?", "Quiz me on this"];
  const system = ctx.systemId ?? (ctx.simId ? simSystem(ctx.simId) : null);
  if (system) {
    const name = SYSTEM_BY_ID[system].name.toLowerCase();
    return [ctx.simId ? "Explain this simulation" : `What does the ${name} system do?`, ...(Object.hasOwn(TOURS, system) ? [`Take me on a tour of the ${name} system`] : []), "Quiz me on this"];
  }
  return ["How does the heart pump blood?", "Take me on a tour of the cardiovascular system", "How do the kidneys regulate blood pressure?", "How do neurons transmit signals?"];
}
