import type { Notice, Paper } from "./types";

/**
 * The same paper often comes back from more than one provider. Records are matched by PMID, then
 * DOI, then their own id, and merged field by field: a field is only ever copied from a provider,
 * never filled in by HUMANX.
 */

export const matchKey = (p: Paper) => (p.pmid ? `pmid:${p.pmid}` : p.doi ? `doi:${p.doi.toLowerCase()}` : `id:${p.id}`);

const noticeKey = (n: Notice) => `${n.type}|${n.url ?? n.reference ?? ""}`;
const structured = (p: Paper) => !!p.abstract?.some((a) => a.label);

/** `a` is the richer base record (Europe PMC); `b` fills what it lacks (PubMed). */
export function mergePaper(a: Paper, b: Paper): Paper {
  const notices = new Map<string, Notice>();
  for (const n of [...a.notices, ...b.notices]) notices.set(noticeKey(n), n);
  const authors = b.authors.length > a.authors.length ? b.authors : a.authors;
  return {
    ...a,
    pmid: a.pmid ?? b.pmid,
    pmcid: a.pmcid ?? b.pmcid,
    doi: a.doi ?? b.doi,
    authors,
    authorsTotal: Math.max(a.authorsTotal, b.authorsTotal),
    journal: a.journal ?? b.journal,
    date: (a.date?.length ?? 0) >= (b.date?.length ?? 0) ? (a.date ?? b.date) : b.date,
    abstract: structured(b) && !structured(a) ? b.abstract : (a.abstract ?? b.abstract),
    pubTypes: [...new Set([...a.pubTypes, ...b.pubTypes])],
    // PubMed marks main topics on every heading; prefer its list when it has one.
    mesh: b.mesh.length ? b.mesh : a.mesh,
    keywords: a.keywords.length ? a.keywords : b.keywords,
    notices: [...notices.values()],
    coi: a.coi ?? b.coi,
    providers: [...new Set([...a.providers, ...b.providers])],
  };
}

/** Interleaves result lists (so no single provider decides the order) and merges duplicates. */
export function mergeLists(...lists: Paper[][]): Paper[] {
  const out: Paper[] = [];
  const at = new Map<string, number>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++)
    for (const list of lists) {
      const p = list[i];
      if (!p) continue;
      const key = matchKey(p);
      const j = at.get(key);
      if (j === undefined) {
        at.set(key, out.length);
        out.push(p);
      } else out[j] = mergePaper(out[j], p);
    }
  return out;
}
