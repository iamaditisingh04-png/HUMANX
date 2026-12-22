import "server-only";
import { europePmcFullText, fullTextAllowed } from "./europepmc";
import { parsePaperId } from "./ids";
import { loadPaper } from "./load";
import type { FullText, Paper } from "./types";

/**
 * Loads papers for the assistant on the server, from the providers. The browser only names them:
 * no abstract or title it sends is ever used.
 */
export async function gatherPapers(ids: unknown, max: number): Promise<{ papers: { paper: Paper; full: FullText | null }[] } | { error: string; status: number }> {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > max) return { error: "Choose the papers to work with.", status: 400 };
  const parsed = [...new Set(ids)].map(parsePaperId);
  if (parsed.some((p) => !p)) return { error: "That is not a paper HUMANX can look up.", status: 400 };
  const papers: { paper: Paper; full: FullText | null }[] = [];
  for (const id of parsed) {
    const loaded = await loadPaper(id!);
    if ("error" in loaded) return { error: loaded.error, status: loaded.status };
    let full: FullText | null = null;
    if (fullTextAllowed(loaded.paper).ok) full = await europePmcFullText(loaded.paper.pmcid!).catch(() => null);
    papers.push({ paper: loaded.paper, full });
  }
  return { papers };
}
