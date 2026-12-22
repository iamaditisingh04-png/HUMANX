import { getTopic, type TopicKey } from "@/data/topics";
import { MEDICAL_QUERIES } from "@/data/medicalQueries";
import { DISEASE_PROFILES } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { membersOfBase } from "@/data/topics";
import type { SystemId } from "@/types/anatomy";

/**
 * Research topics and the anatomy they connect to.
 *
 * A link from research to a structure exists only through a MeSH heading (the National Library of
 * Medicine's indexing vocabulary) that HUMANX already maps to that structure or condition:
 * - structures: the MeSH major topics in data/medicalQueries.ts;
 * - conditions: the MeSH headings of the Pathology Lab's profiles;
 * - processes: the headings below, each checked against PubMed as a MeSH major topic.
 * A paper links to a structure only if NLM indexed it under that heading.
 */

export type TopicKind = "structure" | "condition" | "process";

export interface ResearchTopic {
  /** Stable id: `structure:heart`, `condition:asthma`, `process:myocardial-contraction`. */
  id: string;
  kind: TopicKind;
  label: string;
  /** The MeSH descriptor searched, exactly as NLM spells it. */
  mesh: string;
  system: SystemId;
  /** Body Explorer structure to open, when there is a reliable one. */
  organ: string | null;
  /** Pathology Lab condition, when there is one. */
  disease: string | null;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A structure id the Explorer can focus: paired structures open on their left member. */
function focusable(base: string): string | null {
  if (ORGANS[base]) return base;
  return membersOfBase(base)[0] ?? null;
}

const structures: ResearchTopic[] = Object.entries(MEDICAL_QUERIES).flatMap(([base, q]) => {
  const m = /^"([^"]+)"\[majr\]$/.exec(q.mesh);
  const organ = focusable(base);
  if (!m || !organ) return [];
  const info = ORGANS[organ];
  return [{ id: `structure:${base}`, kind: "structure" as const, label: info.name.replace(/ \((Left|Right)\)$/, ""), mesh: m[1], system: info.system, organ, disease: null }];
});

const conditions: ResearchTopic[] = DISEASE_PROFILES.flatMap((d) => {
  const m = /^"([^"]+)"\[majr\]$/.exec(d.mesh);
  if (!m) return [];
  const main = d.affected[0]?.id;
  return [{ id: `condition:${d.id}`, kind: "condition" as const, label: d.name, mesh: m[1], system: d.system, organ: main && ORGANS[main] ? main : null, disease: d.id }];
});

// Each heading was confirmed as a MeSH major topic in PubMed (December 2026). `organ` only where the
// process belongs to one structure modelled in HUMANX.
const PROCESSES: [mesh: string, system: SystemId, organ: string | null][] = [
  ["Myocardial Contraction", "cardiovascular", "heart"],
  ["Myocytes, Cardiac", "cardiovascular", "heart"],
  ["Heart Conduction System", "cardiovascular", "heart"],
  ["Coronary Circulation", "cardiovascular", "heart"],
  ["Blood Circulation", "cardiovascular", null],
  ["Hemodynamics", "cardiovascular", null],
  ["Vascular Resistance", "cardiovascular", null],
  ["Endothelium, Vascular", "cardiovascular", null],
  ["Pulmonary Gas Exchange", "respiratory", "lung_left"],
  ["Respiratory Mechanics", "respiratory", "lung_left"],
  ["Synaptic Transmission", "nervous", null],
  ["Neurons", "nervous", null],
  ["Blood-Brain Barrier", "nervous", "brain"],
  ["Glomerular Filtration Rate", "urinary", "kidney_left"],
  ["Digestion", "digestive", null],
  ["Gastrointestinal Microbiome", "digestive", null],
  ["Insulin Secretion", "endocrine", "pancreas"],
  ["Thyroid Hormones", "endocrine", "thyroid"],
  ["Bone Remodeling", "skeletal", null],
  ["Muscle Contraction", "muscular", null],
  ["Wound Healing", "integumentary", null],
];
const OTHER_CONDITIONS: [mesh: string, system: SystemId, organ: string | null][] = [
  ["Heart Failure", "cardiovascular", "heart"],
  ["Stroke", "nervous", "brain"],
  ["Osteoporosis", "skeletal", null],
];

const processes: ResearchTopic[] = PROCESSES.map(([mesh, system, organ]) => ({ id: `process:${slug(mesh)}`, kind: "process" as const, label: mesh.replace(/^(\w+), (\w+)$/, "$2 $1").replace(/^(.)/, (c) => c.toUpperCase()), mesh, system, organ: organ && ORGANS[organ] ? organ : null, disease: null }));
const extra: ResearchTopic[] = OTHER_CONDITIONS.map(([mesh, system, organ]) => ({ id: `condition:${slug(mesh)}`, kind: "condition" as const, label: mesh, mesh, system, organ: organ && ORGANS[organ] ? organ : null, disease: null }));

export const RESEARCH_TOPICS: readonly ResearchTopic[] = [...structures, ...conditions, ...extra, ...processes];
export const TOPIC_BY_ID: ReadonlyMap<string, ResearchTopic> = new Map(RESEARCH_TOPICS.map((t) => [t.id, t]));
const BY_MESH = new Map(RESEARCH_TOPICS.map((t) => [t.mesh.toLowerCase(), t]));

export const topicForOrgan = (organId: string) => RESEARCH_TOPICS.find((t) => t.kind === "structure" && (t.organ === organId || membersOfBase(t.id.slice(10)).includes(organId))) ?? null;
export const topicForDisease = (diseaseId: string) => TOPIC_BY_ID.get(`condition:${diseaseId}`) ?? null;

/** The HUMANX topics a paper is indexed under, main topics first. */
export function topicsOfPaper(mesh: readonly { name: string; major: boolean }[]): { topic: ResearchTopic; major: boolean }[] {
  const seen = new Set<string>();
  const out: { topic: ResearchTopic; major: boolean }[] = [];
  for (const m of [...mesh].sort((a, b) => Number(b.major) - Number(a.major))) {
    const t = BY_MESH.get(m.name.toLowerCase());
    if (t && !seen.has(t.id)) {
      seen.add(t.id);
      out.push({ topic: t, major: m.major });
    }
  }
  return out;
}

/** The HUMANX topic (for the tutor and the learning record) a research topic corresponds to, if any. */
export function tutorTopicOf(t: ResearchTopic | null | undefined): TopicKey | null {
  if (!t) return null;
  if (t.disease) return getTopic(`disease:${t.disease}`)?.key ?? null;
  if (t.organ) return getTopic(`organ:${t.organ.replace(/_(left|right)$/, "")}`)?.key ?? null;
  return getTopic(`system:${t.system}`)?.key ?? null;
}
