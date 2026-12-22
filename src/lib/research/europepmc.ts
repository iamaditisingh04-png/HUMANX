import "server-only";
import { cachedGet, HOUR } from "./http";
import { DOI, paperId, type IdKind } from "./ids";
import { readJats, text } from "./xml";
import type { AbstractPart, FullText, Notice, Paper, Reference } from "./types";

/**
 * Europe PMC REST API (EMBL-EBI): https://europepmc.org/RestfulWebService
 * Open, no key. Gives abstracts, publication types, MeSH, licence, corrections, references, and the
 * full text of open-access articles.
 */
const BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest";
export const PAGE_SIZE = 12;

interface Raw {
  id?: string;
  source?: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  authorList?: { author?: { fullName?: string; collectiveName?: string }[] };
  journalInfo?: { journal?: { title?: string } };
  bookOrReportDetails?: { publisher?: string };
  pubYear?: string;
  firstPublicationDate?: string;
  abstractText?: string;
  pubTypeList?: { pubType?: string[] };
  meshHeadingList?: { meshHeading?: { majorTopic_YN?: string; descriptorName?: string }[] };
  keywordList?: { keyword?: string[] };
  isOpenAccess?: string;
  inEPMC?: string;
  license?: string;
  citedByCount?: number;
  hasReferences?: string;
  commentCorrectionList?: { commentCorrection?: { type?: string; reference?: string; id?: string; source?: string }[] };
}

interface SearchJson {
  hitCount?: number;
  nextCursorMark?: string;
  resultList?: { result?: Raw[] };
}

/** Structured abstracts arrive with `<h4>` headings; anything else is one part. */
export function readAbstract(raw: string | undefined): AbstractPart[] | null {
  if (!raw?.trim()) return null;
  const parts: AbstractPart[] = [];
  const chunks = raw.split(/<h4>([\s\S]*?)<\/h4>/);
  if (chunks[0] && text(chunks[0])) parts.push({ label: null, text: text(chunks[0]) });
  for (let i = 1; i < chunks.length; i += 2) {
    const t = text(chunks[i + 1] ?? "");
    if (t) parts.push({ label: text(chunks[i]).replace(/[:.]$/, "") || null, text: t });
  }
  return parts.length ? parts : null;
}

const NOTICE: Record<string, Notice["type"]> = { "retraction in": "retraction", "expression of concern in": "concern", "erratum in": "correction", "correction in": "correction" };

function toPaper(r: Raw): Paper | null {
  if (!r.title || !r.id) return null;
  const src = r.source ?? "";
  const kind: IdKind | null = r.pmid ? "pmid" : src === "PPR" ? "ppr" : r.pmcid ? "pmc" : null;
  if (!kind) return null;
  const value = kind === "pmid" ? r.pmid! : kind === "ppr" ? r.id : r.pmcid!;
  const authors = r.authorList?.author?.map((a) => a.fullName ?? a.collectiveName ?? "").filter(Boolean) ?? [];
  const fallbackAuthors = authors.length ? authors : (r.authorString?.replace(/\.$/, "").split(", ").filter(Boolean) ?? []);
  return {
    id: paperId(kind, value),
    kind: src === "PPR" ? "preprint" : "article",
    pmid: r.pmid ?? null,
    pmcid: r.pmcid ?? null,
    doi: r.doi && DOI.test(r.doi) ? r.doi : null,
    title: text(r.title).replace(/\.$/, ""),
    authors: fallbackAuthors.slice(0, 50),
    authorsTotal: fallbackAuthors.length,
    journal: r.journalInfo?.journal?.title ?? (src === "PPR" && r.bookOrReportDetails?.publisher ? `${r.bookOrReportDetails.publisher} (preprint server)` : null),
    book: null,
    date: r.firstPublicationDate ?? r.pubYear ?? null,
    abstract: readAbstract(r.abstractText),
    pubTypes: r.pubTypeList?.pubType ?? [],
    mesh: (r.meshHeadingList?.meshHeading ?? []).flatMap((m) => (m.descriptorName ? [{ name: m.descriptorName, major: m.majorTopic_YN === "Y" }] : [])),
    keywords: r.keywordList?.keyword?.slice(0, 20) ?? [],
    openAccess: r.isOpenAccess === "Y",
    license: r.license ?? null,
    sourceUrl: r.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/` : `https://europepmc.org/article/${src}/${r.id}`,
    providers: ["Europe PMC"],
    citedBy: typeof r.citedByCount === "number" ? r.citedByCount : null,
    notices: (r.commentCorrectionList?.commentCorrection ?? []).flatMap((c) => {
      const type = NOTICE[(c.type ?? "").toLowerCase()];
      if (!type) return [];
      return [{ type, reference: c.reference ?? null, url: c.source === "MED" && c.id && /^\d+$/.test(c.id) ? `https://pubmed.ncbi.nlm.nih.gov/${c.id}/` : null }];
    }),
    coi: null,
    hasReferences: r.hasReferences === "Y",
  };
}

export async function searchEuropePmc(query: string, cursor: string, newest: boolean): Promise<{ papers: Paper[]; total: number; next: string | null }> {
  const p = new URLSearchParams({ query, format: "json", resultType: "core", pageSize: String(PAGE_SIZE), cursorMark: cursor });
  if (newest) p.set("sort", "P_PDATE_D desc");
  const json = await cachedGet<SearchJson>("Europe PMC", `${BASE}/search?${p}`, HOUR);
  const results = json.resultList?.result ?? [];
  const papers = results.flatMap((r) => toPaper(r) ?? []);
  const next = json.nextCursorMark && json.nextCursorMark !== cursor && results.length === PAGE_SIZE ? json.nextCursorMark : null;
  return { papers, total: json.hitCount ?? papers.length, next };
}

export async function europePmcRecord(kind: IdKind, value: string): Promise<Paper | null> {
  const query = kind === "pmid" ? `EXT_ID:${value} AND SRC:MED` : kind === "ppr" ? `EXT_ID:${value} AND SRC:PPR` : `PMCID:${value}`;
  const json = await cachedGet<SearchJson>("Europe PMC", `${BASE}/search?${new URLSearchParams({ query, format: "json", resultType: "core", pageSize: "1" })}`, 6 * HOUR);
  const r = json.resultList?.result?.[0];
  return r ? toPaper(r) : null;
}

/** Europe PMC's records for PubMed ids (abstracts, open access, licence), in one request. */
export async function europePmcByPmids(pmids: string[]): Promise<Paper[]> {
  const ids = pmids.filter((id) => /^\d+$/.test(id)).slice(0, 25);
  if (!ids.length) return [];
  const query = `(${ids.map((id) => `EXT_ID:${id}`).join(" OR ")}) AND SRC:MED`;
  const json = await cachedGet<SearchJson>("Europe PMC", `${BASE}/search?${new URLSearchParams({ query, format: "json", resultType: "core", pageSize: String(ids.length) })}`, 6 * HOUR);
  return (json.resultList?.result ?? []).flatMap((r) => toPaper(r) ?? []);
}

/**
 * Full text, only for open-access articles under a Creative Commons licence, which allows it to be
 * shown with attribution. Everything else stays at the publisher.
 */
export function fullTextAllowed(p: Paper): { ok: true } | { ok: false; why: string } {
  if (p.kind === "book") return { ok: false, why: "Book chapters are read on NCBI Bookshelf." };
  if (!p.pmcid) return { ok: false, why: "No open full text is indexed for this paper. Read it at the source; it may need a subscription." };
  if (!p.openAccess) return { ok: false, why: "The full text is not open access, so HUMANX shows the abstract only. Read it at the source." };
  if (!p.license || !/^cc/i.test(p.license)) return { ok: false, why: "The full text is free to read but not under an open licence, so HUMANX does not reproduce it. Read it at the source." };
  return { ok: true };
}

export async function europePmcFullText(pmcid: string): Promise<FullText | null> {
  const xml = await cachedGet<string>("Europe PMC", `${BASE}/${pmcid}/fullTextXML`, 24 * HOUR, "text");
  return readJats(xml, `Europe PMC open-access full text (${pmcid})`);
}

interface RefJson {
  hitCount?: number;
  referenceList?: { reference?: { id?: string; source?: string; title?: string; authorString?: string; journalAbbreviation?: string; pubYear?: number | string; doi?: string }[] };
}

export async function europePmcReferences(kind: IdKind, value: string): Promise<{ references: Reference[]; total: number }> {
  const src = kind === "pmid" ? "MED" : kind === "ppr" ? "PPR" : "PMC";
  const json = await cachedGet<RefJson>("Europe PMC", `${BASE}/${src}/${value}/references?format=json&pageSize=100`, 24 * HOUR);
  const references = (json.referenceList?.reference ?? []).map((r) => ({
    title: r.title ? text(r.title) : null,
    authors: r.authorString ?? null,
    journal: r.journalAbbreviation ?? null,
    year: r.pubYear ? String(r.pubYear) : null,
    id: r.source === "MED" && r.id && /^\d+$/.test(r.id) ? paperId("pmid", r.id) : null,
    doi: r.doi && DOI.test(r.doi) ? r.doi : null,
  }));
  return { references, total: json.hitCount ?? references.length };
}
