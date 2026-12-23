import "server-only";
import { DISEASE_SYSTEMS, getProfile } from "@/data/diseaseProfiles";
import { LINKS, SYSTEM_SOURCE } from "@/data/facts";
import { getOrgan, ORGANS } from "@/data/organs";
import { bookshelfUrl, PATHOLOGY } from "@/data/pathology";
import { SYSTEM_BY_ID } from "@/data/systems";
import { baseName, baseOf, getTopic, membersOfBase, type Topic } from "@/data/topics";
import { WORLDS } from "@/data/worlds";
import { getQuestion } from "@/features/challenge-arena/bank/all";
import { answerText, givenText, grade, readGiven } from "@/features/challenge-arena/engine";
import { describeTour } from "@/features/ai-tutor/describeTour";
import { LEVELS, type SourceLink, type TutorContext, type TutorLevel } from "@/features/ai-tutor/types";
import { understand } from "@/features/ai-tutor/understand";
import { notesFor } from "@/features/dissection/content/structures";
import { SIM_BY_ID } from "@/features/living-human/content";
import { TOURS } from "@/features/tour-guide/tourSteps";
import { AVAILABLE_VARIANTS, DEFAULT_VARIANT, inModel, modelOf } from "@/lib/modelConfig";
import { getMedlinePlusTopic } from "@/lib/medical/medlineplus";

/** Keeps only ids that exist in HUMANX. Free text from the browser never reaches the context. */
export function readContext(raw: unknown): TutorContext {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const tour = c.tour as { id?: unknown; step?: unknown } | null | undefined;
  const tourId = typeof tour?.id === "string" ? tour.id : "";
  const step = Number(tour?.step);
  return {
    world: WORLDS.find((w) => w.id === c.world)?.id ?? null,
    organId: typeof c.organId === "string" && Object.hasOwn(ORGANS, c.organId) ? c.organId : null,
    systemId: typeof c.systemId === "string" && Object.hasOwn(SYSTEM_BY_ID, c.systemId) ? (c.systemId as TutorContext["systemId"]) : null,
    diseaseId: typeof c.diseaseId === "string" ? (getProfile(c.diseaseId)?.id ?? null) : null,
    simId: typeof c.simId === "string" && Object.hasOwn(SIM_BY_ID, c.simId) ? (c.simId as TutorContext["simId"]) : null,
    tour: describeTour(tourId, step) ? { id: tourId, step } : null,
    level: readLevel(c.level),
    variant: AVAILABLE_VARIANTS.find((v) => v === c.variant) ?? DEFAULT_VARIANT,
    challenge: readChallenge(c.challenge),
  };
}
/** The question is looked up here; the browser only says which one, and what was answered. */
function readChallenge(raw: unknown): TutorContext["challenge"] {
  const { id, given } = (raw && typeof raw === "object" ? raw : {}) as { id?: unknown; given?: unknown };
  const q = getQuestion(id);
  return q ? { id: q.id, given: readGiven(q, given) } : null;
}
export const readLevel = (v: unknown): TutorLevel => LEVELS.find((l) => l.key === v)?.key ?? "beginner";

export interface Reference {
  text: string;
  sources: SourceLink[];
}

/** Collects reference passages, each tied to a numbered source the answer may cite. */
class Passages {
  sources: SourceLink[] = [];
  parts: string[] = [];
  add(text: string, ...links: SourceLink[]) {
    const marks = links.map((l) => {
      const at = this.sources.findIndex((s) => s.url === l.url);
      return `[S${at >= 0 ? at + 1 : this.sources.push(l)}]`;
    });
    if (!this.parts.some((p) => p.startsWith(text))) this.parts.push(`${text}${marks.length ? ` ${marks.join(" ")}` : ""}`);
  }
}
const link = (s: { title: string; url: string }): SourceLink => ({ label: s.title, url: s.url });

async function addTopic(p: Passages, t: Topic, level: TutorLevel, variant = DEFAULT_VARIANT) {
  if (t.kind === "organ") {
    const o = ORGANS[membersOfBase(t.id)[0]];
    const n = notesFor(o.id, variant === "female");
    p.add(
      [
        `${baseName(t.id)}: ${SYSTEM_BY_ID[o.system].name} system. Functions: ${o.functions.join("; ")}.`,
        n ? `${level === "beginner" ? n.beginner : `${n.beginner} ${n.advanced}`} Position: ${n.relations}` : o.description,
        n?.modelNote ? `3D model: ${n.modelNote}` : "",
      ]
        .filter(Boolean)
        .join(" "),
      ...(n ? [link(n.source)] : []),
    );
  } else if (t.kind === "system") {
    const s = SYSTEM_BY_ID[t.system];
    const members = [...new Set(Object.values(ORGANS).filter((o) => o.system === t.system && inModel(variant, o.id)).map((o) => baseName(o.id)))];
    p.add(`${s.name} system: ${s.summary} Structures in the open 3D model (${variant}): ${members.join(", ") || "none"}.`, ...(SYSTEM_SOURCE[t.system] ? [link(SYSTEM_SOURCE[t.system]!)] : []));
  } else if (t.kind === "simulation") {
    const s = SIM_BY_ID[t.id as keyof typeof SIM_BY_ID];
    const l = level === "beginner" ? s.beginner : s.advanced;
    p.add(`${s.title}: ${l.what} Steps: ${l.how.join(" ")} Why it matters: ${l.why}`, ...s.sources.slice(0, 2).map((x) => ({ label: `${x.publisher}: ${x.title}`, url: x.url })));
  } else {
    const d = getProfile(t.id)!;
    const c = PATHOLOGY[d.id];
    p.add(
      `${d.name}. Overview: ${c.overview} Healthy anatomy: ${d.healthy} Changes: ${d.changes.join(" ")} Causes and risk factors: ${c.causes.join(" ")} How it develops: ${c.stages.map((s, i) => `${i + 1}. ${s.title}: ${s.text}`).join(" ")} Link to other systems: ${c.connection} Structures: ${d.affected.map((a) => `${ORGANS[a.id]?.name ?? a.id} (${a.role}): ${a.note}`).join(" ")} 3D model: ${d.modelNote}`,
      { label: d.nih.label, url: d.nih.url },
      { label: `StatPearls: ${c.bookshelf.title}`, url: bookshelfUrl(c.bookshelf.id) },
    );
    try {
      const page = (await getMedlinePlusTopic(d.medlinePlus.term, d.medlinePlus.url)).items[0];
      const text = page?.sections.map((s) => s.blocks.map((b) => (b.type === "p" ? b.text : b.items.map((i) => `${i.text} ${i.sub.join("; ")}`).join("; "))).join(" ")).join(" ");
      if (text) p.add(`MedlinePlus on ${d.name}: ${text.slice(0, 6000)}`, { label: `MedlinePlus: ${d.name}`, url: d.medlinePlus.url });
    } catch {
      // MedlinePlus is unavailable: the HUMANX entry and its other sources still apply.
    }
  }
}

/** Reference material for one topic, used to write quizzes. */
export async function topicReference(t: Topic, level: TutorLevel): Promise<Reference> {
  const p = new Passages();
  await addTopic(p, t, level);
  if (t.kind === "system") for (const base of [...new Set(Object.values(ORGANS).filter((o) => o.system === t.system).map((o) => baseOf(o.id)))].slice(0, 10)) await addTopic(p, getTopic(`organ:${base}`)!, level);
  return { text: p.parts.join("\n"), sources: p.sources };
}

/** What the question is about, what the student is looking at, and the passages that cover both. */
export async function questionReference(question: string, ctx: TutorContext): Promise<Reference & { view: string }> {
  const u = understand(question, ctx);
  const p = new Passages();
  const keys = [u.topic, ...u.organs.slice(0, 2).map((o) => `organ:${o}`), ctx.diseaseId && `disease:${ctx.diseaseId}`, ctx.organId && `organ:${baseOf(ctx.organId)}`, u.sim && `simulation:${u.sim}`, u.system && `system:${u.system}`];
  for (const key of [...new Set(keys)].slice(0, 4)) {
    const t = getTopic(key);
    if (t) await addTopic(p, t, ctx.level, ctx.variant);
  }
  const asked = getQuestion(ctx.challenge?.id);
  if (asked) p.add(`Challenge question: ${asked.scene ? `(Fictional teaching case: ${asked.scene}) ` : ""}${asked.q} Right answer: ${answerText(asked)}. Explanation: ${asked.explain}`, asked.source);
  const joint = u.link ?? (u.organ ? LINKS.find((l) => l.organs[0] === u.organ) : null);
  if (joint) p.add(`${joint.title}: ${joint.steps.join(" ")} Mechanism: ${joint.mechanism.join(" ")}`, ...joint.sources.map(link));

  const organ = getOrgan(ctx.organId);
  const tour = ctx.tour && describeTour(ctx.tour.id, ctx.tour.step);
  const variant = ctx.variant ?? DEFAULT_VARIANT;
  const reproductive = Object.values(ORGANS).some((o) => o.system === "reproductive" && inModel(variant, o.id));
  const view = [
    `World: ${WORLDS.find((w) => w.id === ctx.world)?.title ?? "none"}`,
    `3D body model: ${modelOf(variant)?.label ?? "none"}${reproductive ? "" : " (no reproductive organs modelled)"}`,
    `Selected structure: ${organ ? `${organ.name} (${SYSTEM_BY_ID[organ.system].name} system)` : "none"}`,
    ctx.systemId ? `System being studied: ${SYSTEM_BY_ID[ctx.systemId].name}` : "",
    `Open condition: ${getProfile(ctx.diseaseId)?.name ?? "none"}`,
    ctx.simId ? `Running simulation: ${SIM_BY_ID[ctx.simId].title}` : "",
    asked ? `Challenge question just answered: ${asked.q}\nThe student answered: ${givenText(asked, ctx.challenge!.given).replace(/[<>\n]/g, " ")} (${grade(asked, ctx.challenge!.given) ? "right" : "wrong"})\nRight answer: ${answerText(asked)}` : "",
    tour ? `Guided tour: ${tour.title}, at the stop “${tour.stop}”` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return { text: p.parts.join("\n\n"), sources: p.sources, view };
}

/** The ids the model may use in its action line. */
export const ACTION_GUIDE = `focusOrgan=<structure> | highlightStructure=<structure>,<structure> | startGuidedTour=<${Object.keys(TOURS).join("|")}> | openDisease=<condition> | openSimulation=<${Object.keys(SIM_BY_ID).join("|")}> | startKnowledgeCheck=<organ:structure or system:name or disease:condition>
Structures: ${[...new Set(Object.keys(ORGANS).map(baseOf))].filter((b) => b !== "spinal_cord").join(", ")}
Conditions: ${Object.keys(PATHOLOGY).join(", ")}
Systems: ${[...new Set([...Object.keys(SYSTEM_BY_ID), ...DISEASE_SYSTEMS])].join(", ")}`;
