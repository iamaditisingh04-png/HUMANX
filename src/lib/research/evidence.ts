import type { Paper } from "./types";

/**
 * Study design, read only from the publication types and MeSH headings the source assigned.
 * There is no score: a design label says what kind of study it is, not how well it was done.
 */

export type Design =
  | "systematic-review"
  | "meta-analysis"
  | "rct"
  | "clinical-trial"
  | "observational"
  | "case-report"
  | "review"
  | "guideline"
  | "opinion"
  | "animal"
  | "preprint"
  | "textbook";

export const DESIGN: Record<Design, { label: string; about: string }> = {
  "systematic-review": {
    label: "Systematic review",
    about: "Gathers the studies on one question with a stated search and selection method. Its conclusions are limited by the studies it found and how it appraised them.",
  },
  "meta-analysis": {
    label: "Meta-analysis",
    about: "Combines the numbers from several studies statistically. Pooling studies that differ in population or method can hide real differences.",
  },
  rct: {
    label: "Randomised controlled trial",
    about: "Participants are assigned to groups by chance, which helps separate an intervention's effect from other causes. Size, blinding, follow-up and who took part still matter.",
  },
  "clinical-trial": {
    label: "Clinical trial",
    about: "Tests an intervention in people. The publication type alone does not say whether there was randomisation or a control group.",
  },
  observational: {
    label: "Observational study",
    about: "Observes people without assigning an intervention. It can show associations; other factors may explain them.",
  },
  "case-report": {
    label: "Case report",
    about: "Describes one patient or a few. Useful for spotting the unusual; it cannot show how common something is or what caused it.",
  },
  review: {
    label: "Review",
    about: "Summarises a field. Unless it is a systematic review, how studies were chosen is usually not stated.",
  },
  guideline: {
    label: "Guideline",
    about: "Recommendations from an organisation, for a particular setting and time. Not for personal medical decisions without a clinician.",
  },
  opinion: {
    label: "Editorial, comment or letter",
    about: "An author's view or response. It reports no new study of its own.",
  },
  animal: {
    label: "Studies in animals (indexed)",
    about: "Indexed with the MeSH heading for animals but not humans. Findings in animals often do not carry over to people.",
  },
  preprint: {
    label: "Preprint",
    about: "Shared before peer review. It may change or never be published in a journal.",
  },
  textbook: {
    label: "Textbook or reference chapter",
    about: "Educational reference material, not a primary study.",
  },
};

export const DESIGN_CAVEAT =
  "Publication type alone does not establish study quality. A well-run observational study can be more informative than a poorly run trial; read the methods and limitations.";

const norm = (t: string) => t.toLowerCase().replace(/[-_]/g, " ").trim();

/** Every design the metadata supports, most specific first. Empty when the metadata names none. */
export function designsOf(p: Pick<Paper, "pubTypes" | "mesh" | "kind">): Design[] {
  const types = new Set(p.pubTypes.map(norm));
  const has = (...names: string[]) => names.some((n) => types.has(n));
  const out: Design[] = [];
  if (p.kind === "book") out.push("textbook");
  if (p.kind === "preprint" || has("preprint")) out.push("preprint");
  if (has("systematic review")) out.push("systematic-review");
  if (has("meta analysis")) out.push("meta-analysis");
  if (has("randomized controlled trial")) out.push("rct");
  else if ([...types].some((t) => /^(controlled )?clinical trial/.test(t))) out.push("clinical-trial");
  if (has("observational study")) out.push("observational");
  if (has("case reports")) out.push("case-report");
  if (has("practice guideline", "guideline")) out.push("guideline");
  if (!out.includes("systematic-review") && has("review", "review article")) out.push("review");
  if (has("editorial", "comment", "letter")) out.push("opinion");
  const headings = new Set(p.mesh.map((m) => m.name));
  if (headings.has("Animals") && !headings.has("Humans")) out.push("animal");
  return out;
}

/** "Retracted" overrides everything; then corrections and concerns. */
export function noticeSummary(p: Pick<Paper, "notices" | "pubTypes">): { level: "retracted" | "concern" | "corrected" | null; text: string | null } {
  const retracted = p.notices.some((n) => n.type === "retraction" || n.type === "retracted") || p.pubTypes.some((t) => norm(t) === "retracted publication");
  if (retracted) return { level: "retracted", text: "This paper has been retracted. Its findings should not be relied on." };
  if (p.notices.some((n) => n.type === "concern")) return { level: "concern", text: "An expression of concern has been published about this paper." };
  if (p.notices.some((n) => n.type === "correction")) return { level: "corrected", text: "A correction (erratum) has been published for this paper." };
  return { level: null, text: null };
}

/** Short design labels for cards. */
export const designLabels = (p: Pick<Paper, "pubTypes" | "mesh" | "kind">) => designsOf(p).map((d) => DESIGN[d].label);

/** Whether two papers' designs differ enough that a direct comparison needs care. */
export function comparability(papers: Pick<Paper, "pubTypes" | "mesh" | "kind" | "title">[]): string[] {
  const notes: string[] = [];
  const designs = papers.map((p) => designsOf(p));
  const primary = designs.map((d) => d.find((x) => x !== "preprint") ?? "unknown");
  if (new Set(primary).size > 1)
    notes.push(`These papers have different designs (${[...new Set(primary)].map((d) => (d === "unknown" ? "design not indexed" : DESIGN[d as Design].label)).join(", ")}). Their findings answer different kinds of question and are not directly comparable.`);
  const animal = designs.map((d) => d.includes("animal"));
  if (animal.some(Boolean) && !animal.every(Boolean)) notes.push("Some are indexed as studies in animals and some are not: results in animals and in people should not be compared as equals.");
  if (designs.some((d) => d.includes("preprint"))) notes.push("At least one is a preprint and has not been peer reviewed.");
  if (primary.includes("unknown")) notes.push("For at least one paper the metadata names no study design; read its methods before comparing.");
  return notes;
}
