import { DISEASE_PROFILES } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { baseName, baseOf, membersOfBase, organTopic } from "@/data/topics";
import { BANK } from "@/features/challenge-arena/bank/all";
import { SEQUENCES } from "@/features/dissection/content/sequences";
import { immersiveHref } from "@/features/immersive/routes";
import { SIMS } from "@/features/living-human/content";
import { topicForOrgan } from "@/lib/research/anatomy";
import { withReturn } from "@/lib/navigation";

/**
 * One structure, followed through every world.
 *
 * Everything is keyed by the model's stable structure ids (`heart`, `kidney_left` …) and their base
 * (`kidney`), never by display names. A world is listed only when it has real content for the structure:
 * a simulation that shows it, a guided dissection that uncovers it, a condition that affects it, Arena
 * questions filed under it, or a MeSH heading HUMANX maps it to.
 */

export type CrossWorld = "explorer" | "living" | "dissection" | "pathology" | "arena" | "immersive" | "research";

export interface CrossLink {
  world: CrossWorld;
  /** What the link opens, e.g. "Heartbeat simulation". */
  label: string;
  /** Why it is relevant, from the content itself. */
  detail: string;
  href: string;
}

export const CROSS_WORLD_TITLE: Record<CrossWorld, string> = {
  explorer: "Body Explorer",
  living: "Living Human",
  dissection: "Dissection Lab",
  pathology: "Pathology Lab",
  arena: "Challenge Arena",
  immersive: "Immersive Mode",
  research: "Research Lab",
};

const overlaps = (ids: readonly string[], members: Set<string>) => ids.some((id) => members.has(id) || members.has(baseOf(id)));

/** Arena questions about the structure (left and right count as one). */
export const arenaQuestionsFor = (organId: string) => BANK.filter((q) => q.topic === organTopic(organId));

/**
 * Where else the structure can be studied. `from` is the page the student is on (for the "back" link);
 * the current world is left out.
 */
export function structureLinks(organId: string, from: { path: string; query?: string; world?: CrossWorld } = { path: "/explorer" }): CrossLink[] {
  const organ = ORGANS[organId];
  if (!organ) return [];
  const members = new Set([organId, baseOf(organId), ...membersOfBase(baseOf(organId))]);
  const name = baseName(organId);
  const back = from.path + (from.query ? `?${from.query.replace(/^\?/, "")}` : "");
  const out: CrossLink[] = [];

  out.push({ world: "explorer", label: `${name} in 3D`, detail: "Focus, isolate and inspect it in the atlas.", href: withReturn(`/explorer?focus=${organId}`, back) });

  for (const sim of SIMS)
    if (overlaps([...sim.highlight, ...sim.frame.organIds], members)) out.push({ world: "living", label: `${sim.title} simulation`, detail: sim.short, href: withReturn(`/living?sim=${sim.id}`, back) });

  for (const seq of SEQUENCES)
    if (seq.steps.some((st) => overlaps([...st.highlight, ...st.frame], members))) out.push({ world: "dissection", label: seq.title, detail: seq.objective, href: withReturn(`/dissection?guide=${seq.id}`, back) });

  const conditions = DISEASE_PROFILES.flatMap((d) => {
    const hit = d.affected.find((a) => members.has(a.id));
    return hit ? [{ d, primary: hit.role === "primary" }] : [];
  }).sort((a, b) => Number(b.primary) - Number(a.primary));
  for (const { d, primary } of conditions)
    out.push({ world: "pathology", label: d.name, detail: primary ? "Mainly affects this structure." : "Also involves this structure.", href: withReturn(`/diseases?id=${d.id}`, back) });

  const questions = arenaQuestionsFor(organId).length;
  if (questions) out.push({ world: "arena", label: `Questions on the ${name.toLowerCase()}`, detail: `${questions} question${questions === 1 ? "" : "s"} in the Arena's bank.`, href: withReturn(`/arena?topic=${organTopic(organId)}`, back) });

  out.push({ world: "immersive", label: `${name} up close`, detail: "Travel to it in the full-screen spatial view.", href: immersiveHref({ path: from.path, query: from.query, focus: organId }) });

  const topic = topicForOrgan(organId);
  if (topic) out.push({ world: "research", label: `Research on the ${name.toLowerCase()}`, detail: `Papers indexed under MeSH “${topic.mesh}”.`, href: withReturn(`/research?topic=${encodeURIComponent(topic.id)}`, back) });

  return out.filter((l) => l.world !== from.world);
}
