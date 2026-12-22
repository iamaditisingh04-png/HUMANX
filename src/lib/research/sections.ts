import type { AbstractPart, FullText, Paper } from "./types";

/**
 * Parts of a paper that the source itself labels. Structured abstracts carry headings such as
 * BACKGROUND, METHODS, RESULTS; open full texts carry section titles. Nothing is inferred: when the
 * source does not separate a part, the answer is null.
 */

export type Aspect = "question" | "methods" | "findings" | "conclusions";

const LABELS: Record<Aspect, RegExp> = {
  question: /^(background|introduction|objectives?|aims?|purpose|context|rationale|importance)\b/i,
  methods: /^(methods?|materials and methods|design|study design|setting|participants|patients|methodology|data sources|study selection|eligibility|interventions?|measurements)\b/i,
  findings: /^(results?|findings|main results|outcomes?|main outcomes? and measures)\b/i,
  conclusions: /^(conclusions?|interpretation|discussion|implications|significance)\b/i,
};

export function abstractAspect(parts: AbstractPart[] | null, aspect: Aspect): string | null {
  const hits = (parts ?? []).filter((p) => p.label && LABELS[aspect].test(p.label.trim()));
  return hits.length ? hits.map((p) => p.text).join(" ") : null;
}

/** Limitations as the paper states them: a section, or a paragraph headed "Limitations". */
export function statedLimitations(full: FullText | null): { text: string; where: string } | null {
  if (!full) return null;
  const section = full.sections.find((s) => s.role === "limitations");
  if (section) return { text: section.paragraphs.map((p) => p.text).join(" "), where: section.title };
  for (const s of full.sections)
    for (const p of s.paragraphs)
      if (p.heading && /limitation/i.test(p.heading)) return { text: p.text, where: `${s.title} › ${p.heading}` };
  return null;
}

// MeSH "check tags": NLM records who was studied on nearly every indexed paper.
const CHECK_TAGS = ["Humans", "Animals", "Male", "Female", "Infant, Newborn", "Infant", "Child, Preschool", "Child", "Adolescent", "Young Adult", "Adult", "Middle Aged", "Aged", "Aged, 80 and over", "Pregnancy", "Mice", "Rats", "Swine", "Dogs", "Zebrafish", "Cells, Cultured", "In Vitro Techniques"];

/** Who or what was studied, from NLM's indexing. Null when the record has no such headings. */
export function indexedPopulation(p: Pick<Paper, "mesh">): string[] | null {
  const names = new Set(p.mesh.map((m) => m.name));
  const found = CHECK_TAGS.filter((t) => names.has(t));
  return found.length ? found : null;
}
