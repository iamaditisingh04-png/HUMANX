/** HUMANX paper ids: one prefix per kind of identifier, safe in a URL path. */

export type IdKind = "pmid" | "ppr" | "pmc" | "nbk";

const PATTERNS: Record<IdKind, RegExp> = {
  pmid: /^pmid-([1-9]\d{0,8})$/,
  ppr: /^ppr-(PPR\d{1,10})$/,
  pmc: /^pmc-(PMC\d{1,10})$/,
  nbk: /^nbk-(NBK\d{1,10})$/,
};

export function parsePaperId(raw: unknown): { kind: IdKind; value: string } | null {
  if (typeof raw !== "string" || raw.length > 24) return null;
  for (const kind of Object.keys(PATTERNS) as IdKind[]) {
    const m = PATTERNS[kind].exec(raw);
    if (m) return { kind, value: m[1] };
  }
  return null;
}

export const paperId = (kind: IdKind, value: string) => `${kind}-${value}`;

export const isPaperId = (raw: unknown): raw is string => parsePaperId(raw) !== null;

/** DOIs as the source gives them; links always go through doi.org. */
export const DOI = /^10\.\d{4,9}\/\S{1,200}$/;
export const doiUrl = (doi: string) => `https://doi.org/${encodeURI(doi)}`;
