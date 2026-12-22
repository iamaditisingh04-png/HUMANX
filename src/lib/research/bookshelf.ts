import "server-only";
import { cachedGet, HOUR, ncbiParams } from "./http";
import { paperId } from "./ids";
import { decode, text } from "./xml";
import type { Paper } from "./types";

/**
 * NCBI Bookshelf (textbooks and reference works) through E-utilities, `db=books`.
 * Only chapters and whole books are kept; tables and figures listed as separate records are not.
 * Bookshelf gives no abstracts through this API, so chapters are read on Bookshelf itself.
 */
const BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

interface BookDoc {
  uid: string;
  title?: string;
  rtype?: string;
  pubdate?: string;
  chapteraccessionid?: string;
  bookaccessionid?: string;
  bookinfo?: string;
}

function toPaper(d: BookDoc): Paper | null {
  const acc = d.chapteraccessionid || d.bookaccessionid;
  if (!d.title || !acc || !/^NBK\d+$/.test(acc) || (d.rtype !== "chapter" && d.rtype !== "book")) return null;
  const titles = [...(d.bookinfo ?? "").matchAll(/<Title>([^<]+)<\/Title>/g)].map((m) => decode(m[1]).replace(/\s*\[Internet\]\.?$/, "").replace(/\.$/, ""));
  const publisher = /<PublicationStatement>([^<]+)<\/PublicationStatement>/.exec(d.bookinfo ?? "")?.[1];
  const book = titles[0] && titles[0] !== text(d.title) ? titles[0] : null;
  return {
    id: paperId("nbk", acc),
    kind: "book",
    pmid: null,
    pmcid: null,
    doi: null,
    title: text(d.title).replace(/\.$/, ""),
    authors: [],
    authorsTotal: 0,
    journal: publisher ? decode(publisher).replace(/\.$/, "") : null,
    book,
    date: /^\d{4}/.exec(d.pubdate ?? "")?.[0] ?? null,
    abstract: null,
    pubTypes: [d.rtype === "book" ? "Book" : "Book chapter"],
    mesh: [],
    keywords: [],
    openAccess: false,
    license: null,
    sourceUrl: `https://www.ncbi.nlm.nih.gov/books/${acc}/`,
    providers: ["NCBI Bookshelf"],
    citedBy: null,
    notices: [],
    coi: null,
    hasReferences: false,
  };
}

export async function searchBookshelf(term: string, size = 6): Promise<{ papers: Paper[]; total: number }> {
  const search = await cachedGet<{ esearchresult?: { count?: string; idlist?: string[] } }>("NCBI Bookshelf", `${BASE}/esearch.fcgi?${ncbiParams({ db: "books", retmode: "json", term, retmax: String(size * 2), sort: "relevance" })}`, 6 * HOUR);
  const ids = search.esearchresult?.idlist ?? [];
  const total = Number(search.esearchresult?.count ?? 0);
  if (!ids.length) return { papers: [], total };
  const summary = await cachedGet<{ result?: Record<string, unknown> }>("NCBI Bookshelf", `${BASE}/esummary.fcgi?${ncbiParams({ db: "books", retmode: "json", id: ids.join(",") })}`, 6 * HOUR);
  const result = summary.result ?? {};
  return { papers: ids.flatMap((id) => toPaper(result[id] as BookDoc) ?? []).slice(0, size), total };
}

export async function bookshelfRecord(acc: string): Promise<Paper | null> {
  const found = await searchBookshelf(`${acc}[accn]`, 1);
  return found.papers.find((p) => p.id === paperId("nbk", acc)) ?? null;
}
