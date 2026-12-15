import { ORGANS, getOrgan } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { getProfile, type DiseaseProfile } from "@/data/diseaseProfiles";
import type { OrganInfo } from "@/types/anatomy";
import type { TutorAnswer, TutorLevel } from "./tutorStore";

/**
 * LOCAL DEMONSTRATION MODE — not AI.
 * Answers are assembled with simple rules from HUMANX's built-in reference data
 * (organ descriptions, disease profiles). Nothing is generated or invented: if the data
 * doesn't cover a question, the answer says so.
 */

export interface TutorContext {
  organId: string | null;
  diseaseId: string | null;
  level: TutorLevel;
}

const PERSONAL =
  /\b(do i have|i have (a|an|been)|i('| a)m (having|feeling|sick)|my (symptoms?|pain|doctor|medications?|tests?|results?|scan|child|mother|father)|should i (take|stop|see|go)|diagnose me|what (medicine|drug|dose) should|am i (sick|ill|dying)|treat my|cure my)\b/i;

const plainName = (o: OrganInfo) => o.name.replace(/ \((Left|Right)\)/, "");
const medlineSearch = (term: string) =>
  `https://vsearch.nlm.nih.gov/vivisimo/cgi-bin/query-meta?v%3Aproject=medlineplus&v%3Asources=medlineplus-bundle&query=${encodeURIComponent(term)}`;

/** Finds a structure named in free text, e.g. "the lungs", "left kidney". */
function findOrganInText(text: string, exclude?: string): OrganInfo | null {
  const t = text.toLowerCase();
  let best: { organ: OrganInfo; len: number } | null = null;
  for (const o of Object.values(ORGANS)) {
    if (o.id === exclude) continue;
    const names = [o.name.toLowerCase(), plainName(o).toLowerCase(), o.id.replace(/_(left|right)$/, "").replace(/_/g, " ")];
    for (const n of names) {
      const stem = n.replace(/s$/, "");
      if (stem.length > 3 && t.includes(stem) && (!best || stem.length > best.len)) best = { organ: o, len: stem.length };
    }
  }
  if (best && exclude && best.organ.id.replace(/_(left|right)$/, "") === exclude.replace(/_(left|right)$/, "")) return null;
  return best?.organ ?? null;
}

function organSources(o: OrganInfo) {
  return [{ label: `MedlinePlus search: ${plainName(o)}`, url: medlineSearch(plainName(o)) }];
}

function diseaseSources(d: DiseaseProfile) {
  return [
    { label: `MedlinePlus — ${d.name}`, url: d.medlinePlus.url },
    { label: d.nih.label, url: d.nih.url },
  ];
}

const DEMO_LIMIT = "Demo mode only uses HUMANX's built-in reference text. It cannot reason beyond it or answer follow-up detail.";

function organFunction(o: OrganInfo, level: TutorLevel): TutorAnswer {
  const system = SYSTEM_BY_ID[o.system];
  const sections =
    level === "beginner"
      ? [
          { heading: "In simple terms", points: [o.functions[0] ? `The ${plainName(o).toLowerCase()}'s main job: ${o.functions[0].toLowerCase()}.` : o.description] },
          { heading: "What it does", points: o.functions },
          { heading: "Where it is", points: [o.location] },
        ]
      : [
          { heading: "Functions", points: o.functions },
          { heading: "Structure", points: [o.description, `Classified as: ${o.kind}, ${system.name.toLowerCase()} system, ${o.region.toLowerCase()} region.`] },
          { heading: "Location", points: [o.location] },
          ...(o.related.length ? [{ heading: "Related structures", points: o.related.filter((id) => ORGANS[id]).map((id) => ORGANS[id].name) }] : []),
        ];
  return {
    title: `What does the ${plainName(o).toLowerCase()} do?`,
    sections,
    established: [`These are standard anatomy facts from HUMANX's reference entry for the ${plainName(o).toLowerCase()}.`],
    uncertain: [DEMO_LIMIT],
    sources: organSources(o),
  };
}

function diseaseEffect(d: DiseaseProfile, o: OrganInfo | null, level: TutorLevel): TutorAnswer {
  const hit = o ? d.affected.find((a) => a.id === o.id) : undefined;
  const sections = [];
  if (o && !hit) {
    sections.push({
      heading: `Is the ${plainName(o).toLowerCase()} affected?`,
      points: [`HUMANX does not list the ${plainName(o).toLowerCase()} among the structures ${d.name.toLowerCase()} mainly affects.`],
    });
  }
  if (hit && o) sections.push({ heading: `Effect on the ${plainName(o).toLowerCase()}`, points: [hit.note] });
  sections.push({ heading: "Normal anatomy", points: [d.healthy] });
  sections.push({ heading: `What changes in ${d.name.toLowerCase()}`, points: level === "beginner" ? d.changes.slice(0, 2) : d.changes });
  if (level === "advanced") {
    sections.push({
      heading: "Structures involved",
      points: d.affected.map((a) => `${ORGANS[a.id]?.name ?? a.id} (${a.role}): ${a.note}`),
    });
  }
  return {
    title: o ? `How does ${d.name.toLowerCase()} affect the ${plainName(o).toLowerCase()}?` : `How does ${d.name.toLowerCase()} change the body?`,
    sections,
    established: ["The anatomy changes listed are well-established features of this condition, summarised by HUMANX with links to NIH sources."],
    uncertain: [
      "How a condition affects a particular person varies; only a clinician who examines someone can judge that.",
      d.modelNote,
      DEMO_LIMIT,
    ],
    sources: diseaseSources(d),
  };
}

function relationship(a: OrganInfo, b: OrganInfo): TutorAnswer {
  const linked = a.related.includes(b.id) || b.related.includes(a.id);
  const sameSystem = a.system === b.system;
  const points = [
    linked ? `HUMANX lists the ${plainName(a).toLowerCase()} and the ${plainName(b).toLowerCase()} as related structures.` : `HUMANX does not list a direct connection between these two structures.`,
    sameSystem
      ? `Both belong to the ${SYSTEM_BY_ID[a.system].name.toLowerCase()} system.`
      : `They belong to different systems: ${SYSTEM_BY_ID[a.system].name.toLowerCase()} and ${SYSTEM_BY_ID[b.system].name.toLowerCase()}.`,
  ];
  return {
    title: `How are the ${plainName(a).toLowerCase()} and ${plainName(b).toLowerCase()} related?`,
    sections: [
      { heading: "Connection", points },
      { heading: plainName(a), points: [a.location, ...a.functions.slice(0, 2)] },
      { heading: plainName(b), points: [b.location, ...b.functions.slice(0, 2)] },
    ],
    established: ["Locations and functions are standard anatomy from HUMANX's reference entries."],
    uncertain: ["Demo mode can only compare locations, systems and listed connections; it cannot explain how the two interact physiologically.", DEMO_LIMIT],
    sources: [...organSources(a), ...organSources(b)],
  };
}

export function demoAnswer(question: string, ctx: TutorContext): TutorAnswer {
  const q = question.trim();
  const level: TutorLevel = /simple|simply|beginner|easy|like i'?m/i.test(q) ? "beginner" : /advanced|detail|in depth|technical/i.test(q) ? "advanced" : ctx.level;
  const organ = getOrgan(ctx.organId) ?? findOrganInText(q);
  const disease = getProfile(ctx.diseaseId);

  if (PERSONAL.test(q)) {
    return {
      title: "I can't help with personal medical questions",
      sections: [
        {
          heading: "What I can do",
          points: ["Explain how body structures work and how diseases change them in general.", "Point you to trustworthy public health information."],
        },
      ],
      established: [],
      uncertain: [],
      sources: [{ label: "MedlinePlus — health information", url: "https://medlineplus.gov/" }],
      safetyNote:
        "HUMANX can't diagnose conditions or recommend treatment for you or anyone else. Please talk to a doctor or another qualified health professional. If it's an emergency, contact your local emergency number.",
    };
  }

  const other = organ ? findOrganInText(q, organ.id) : null;
  if (organ && other && /relat|connect|between|interact|and the|vs|versus/i.test(q)) return relationship(organ, other);
  if (disease && (/disease|affect|condition|change|damage|happen|how does/i.test(q) || !organ)) return diseaseEffect(disease, organ, level);
  if (organ) return organFunction(organ, level);
  if (disease) return diseaseEffect(disease, null, level);

  return {
    title: "Select something to ask about",
    sections: [
      {
        heading: "How to use the tutor",
        points: [
          "Select a structure in the 3D viewer (or name one in your question, e.g. “What does the liver do?”).",
          "Open a condition in the Disease Explorer to ask how it affects anatomy.",
          "Ask for a simple or an advanced explanation.",
        ],
      },
    ],
    established: [],
    uncertain: [DEMO_LIMIT],
    sources: [],
  };
}

/** Suggested questions for the current context. */
export function suggestions(organId: string | null, diseaseId: string | null): string[] {
  const organ = getOrgan(organId);
  const disease = getProfile(diseaseId);
  const out: string[] = [];
  if (organ) out.push(`What does the ${plainName(organ).toLowerCase()} do?`);
  if (disease) out.push(organ ? `How does ${disease.name.toLowerCase()} affect the ${plainName(organ).toLowerCase()}?` : `How does ${disease.name.toLowerCase()} change the body?`);
  if (organ) {
    const rel = organ.related.map((id) => ORGANS[id]).find(Boolean);
    if (rel) out.push(`How are the ${plainName(organ).toLowerCase()} and ${plainName(rel).toLowerCase()} related?`);
    out.push("Explain this in simple language", "Explain this at an advanced level");
  }
  if (!organ && !disease) out.push("What does the heart do?", "How are the heart and lungs related?");
  return out.slice(0, 4);
}
