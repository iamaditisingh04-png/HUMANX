import "server-only";
import type { Course, ResearchRef } from "@/features/courses/model";
import { parsePaperId } from "./ids";
import { loadPaper } from "./load";

/**
 * Before a course is published, every paper on its reading lists is looked up again at the source.
 * Titles, authors, journal and year are replaced by the source's own; a paper that no source has
 * stops publishing. If the sources cannot be reached, publishing waits rather than trusting the draft.
 */
export async function verifyReadingLists(course: Course): Promise<{ course: Course; problems: string[] } | { unreachable: true }> {
  const problems: string[] = [];
  const fresh = new Map<string, ResearchRef | null>();
  const ids = new Set(course.modules.flatMap((m) => m.lessons.flatMap((l) => l.blocks.flatMap((b) => (b.type === "research" ? b.papers.map((p) => p.id) : [])))));
  for (const id of ids) {
    const parsed = parsePaperId(id);
    const loaded = parsed ? await loadPaper(parsed) : null;
    if (loaded && "error" in loaded && loaded.status !== 404) return { unreachable: true };
    if (!loaded || "error" in loaded) {
      fresh.set(id, null);
      continue;
    }
    const p = loaded.paper;
    fresh.set(id, { id, title: p.title, authors: p.authors.length > 3 ? `${p.authors.slice(0, 3).join(", ")} et al.` : p.authors.join(", "), journal: p.journal ?? p.book, year: /^\d{4}/.exec(p.date ?? "")?.[0] ?? null, url: p.sourceUrl, note: "" });
  }
  const modules = course.modules.map((m) => ({
    ...m,
    lessons: m.lessons.map((l) => ({
      ...l,
      blocks: l.blocks.map((b) => {
        if (b.type !== "research") return b;
        for (const p of b.papers) if (!fresh.get(p.id)) problems.push(`“${p.title}” in “${l.title || "Untitled lesson"}” could not be found at its source. Remove it or choose another paper.`);
        return { ...b, papers: b.papers.map((p) => (fresh.get(p.id) ? { ...fresh.get(p.id)!, note: p.note } : p)) };
      }),
    })),
  }));
  return { course: { ...course, modules }, problems: [...new Set(problems)] };
}
