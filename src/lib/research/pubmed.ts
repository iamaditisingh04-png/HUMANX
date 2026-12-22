import "server-only";
import { cachedGet, HOUR, ncbiParams } from "./http";
import { DOI, paperId } from "./ids";
import { all, attr, first, text } from "./xml";
import type { Notice, Paper } from "./types";

/**
 * PubMed through NCBI E-utilities: https://www.ncbi.nlm.nih.gov/books/NBK25501/
 * ESearch + ESummary for result lists, EFetch for one record (structured abstract, publication
 * types, MeSH, conflict-of-interest statement, corrections and retractions).
 */
const BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

interface ESearch {
  esearchresult?: { count?: string; idlist?: string[]; ERROR?: string };
}
interface ESummaryDoc {
  uid: string;
  title?: string;
  fulljournalname?: string;
  source?: string;
  sortpubdate?: string;
  pubdate?: string;
  authors?: { name: string; authtype?: string }[];
  pubtype?: string[];
  articleids?: { idtype: string; value: string }[];
}

const isoDate = (raw: string | undefined) => {
  const m = /^(\d{4})\/(\d{2})\/(\d{2})/.exec(raw ?? "");
  return m ? `${m[1]}-${m[2]}-${m[3]}` : (/\d{4}/.exec(raw ?? "")?.[0] ?? null);
};

function fromSummary(d: ESummaryDoc): Paper | null {
  if (!d.title || !/^\d+$/.test(d.uid)) return null;
  const ids = Object.fromEntries((d.articleids ?? []).map((a) => [a.idtype, a.value]));
  const authors = (d.authors ?? []).filter((a) => a.authtype !== "CollectiveName" || a.name).map((a) => a.name);
  const pmc = /^PMC\d+$/.test(ids.pmc ?? "") ? ids.pmc : null;
  return {
    id: paperId("pmid", d.uid),
    kind: "article",
    pmid: d.uid,
    pmcid: pmc,
    doi: ids.doi && DOI.test(ids.doi) ? ids.doi : null,
    title: text(d.title).replace(/\.$/, ""),
    authors,
    authorsTotal: authors.length,
    journal: d.fulljournalname ?? d.source ?? null,
    book: null,
    date: isoDate(d.sortpubdate) ?? isoDate(d.pubdate),
    abstract: null,
    pubTypes: d.pubtype ?? [],
    mesh: [],
    keywords: [],
    openAccess: false,
    license: null,
    sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${d.uid}/`,
    providers: ["PubMed"],
    citedBy: null,
    notices: [],
    coi: null,
    hasReferences: false,
  };
}

export async function searchPubMed(term: string, start: number, size: number, newest: boolean): Promise<{ papers: Paper[]; total: number }> {
  const search = await cachedGet<ESearch>("PubMed", `${BASE}/esearch.fcgi?${ncbiParams({ db: "pubmed", retmode: "json", term, retstart: String(start), retmax: String(size), sort: newest ? "pub_date" : "relevance" })}`, HOUR);
  if (search.esearchresult?.ERROR) throw new Error(`PubMed: ${search.esearchresult.ERROR}`);
  const ids = search.esearchresult?.idlist ?? [];
  const total = Number(search.esearchresult?.count ?? 0);
  if (!ids.length) return { papers: [], total };
  const summary = await cachedGet<{ result?: Record<string, unknown> }>("PubMed", `${BASE}/esummary.fcgi?${ncbiParams({ db: "pubmed", retmode: "json", id: ids.join(",") })}`, 6 * HOUR);
  const result = summary.result ?? {};
  return { papers: ids.flatMap((id) => fromSummary(result[id] as ESummaryDoc) ?? []), total };
}

const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };
function pubDate(xml: string): string | null {
  const d = first(xml, "PubDate");
  if (!d) return null;
  const y = first(d.inner, "Year")?.inner;
  if (!y) return /\d{4}/.exec(text(d.inner))?.[0] ?? null;
  const raw = first(d.inner, "Month")?.inner ?? "";
  const m = /^\d{1,2}$/.test(raw) ? raw.padStart(2, "0") : MONTHS[raw.slice(0, 3).toLowerCase()];
  const day = first(d.inner, "Day")?.inner;
  return m ? (day ? `${y}-${m}-${day.padStart(2, "0")}` : `${y}-${m}`) : y;
}

const REF_TYPE: Record<string, Notice["type"]> = { RetractionIn: "retraction", ExpressionOfConcernIn: "concern", ErratumIn: "correction" };

/** One PubMed record from EFetch XML. */
export function readPubMedArticle(xml: string): Paper | null {
  const article = first(xml, "PubmedArticle");
  if (!article) return null;
  const a = article.inner;
  const pmid = first(a, "PMID")?.inner.trim();
  const title = first(a, "ArticleTitle");
  if (!pmid || !/^\d+$/.test(pmid) || !title) return null;
  const abstract = first(a, "Abstract");
  const parts = abstract ? all(abstract.inner, "AbstractText").map((t) => ({ label: attr(t.attrs, "Label"), text: text(t.inner) })).filter((t) => t.text) : [];
  const authors = all(first(a, "AuthorList")?.inner ?? "", "Author").flatMap((au) => {
    const last = first(au.inner, "LastName")?.inner;
    const ini = first(au.inner, "Initials")?.inner;
    const coll = first(au.inner, "CollectiveName")?.inner;
    return last ? [text(`${last} ${ini ?? ""}`)] : coll ? [text(coll)] : [];
  });
  const ids = Object.fromEntries(all(first(a, "PubmedData")?.inner.match(/<ArticleIdList>[\s\S]*?<\/ArticleIdList>/)?.[0] ?? "", "ArticleId").map((i) => [attr(i.attrs, "IdType"), i.inner.trim()]));
  const notices = all(first(a, "CommentsCorrectionsList")?.inner ?? "", "CommentsCorrections").flatMap((c) => {
    const type = REF_TYPE[attr(c.attrs, "RefType") ?? ""];
    if (!type) return [];
    const id = first(c.inner, "PMID")?.inner.trim();
    return [{ type, reference: text(first(c.inner, "RefSource")?.inner ?? "") || null, url: id && /^\d+$/.test(id) ? `https://pubmed.ncbi.nlm.nih.gov/${id}/` : null }];
  });
  const coi = first(a, "CoiStatement");
  return {
    id: paperId("pmid", pmid),
    kind: "article",
    pmid,
    pmcid: /^PMC\d+$/.test(ids.pmc ?? "") ? ids.pmc! : null,
    doi: ids.doi && DOI.test(ids.doi) ? ids.doi : null,
    title: text(title.inner).replace(/\.$/, ""),
    authors,
    authorsTotal: authors.length,
    journal: text(first(first(a, "Journal")?.inner ?? "", "Title")?.inner ?? "") || null,
    book: null,
    date: pubDate(a),
    abstract: parts.length ? parts : null,
    pubTypes: all(a, "PublicationType").map((t) => text(t.inner)),
    mesh: all(a, "MeshHeading").flatMap((h) => {
      const d = first(h.inner, "DescriptorName");
      if (!d) return [];
      const major = attr(d.attrs, "MajorTopicYN") === "Y" || all(h.inner, "QualifierName").some((q) => attr(q.attrs, "MajorTopicYN") === "Y");
      return [{ name: text(d.inner), major }];
    }),
    keywords: all(a, "Keyword").map((k) => text(k.inner)).slice(0, 20),
    openAccess: false,
    license: null,
    sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    providers: ["PubMed"],
    citedBy: null,
    notices,
    coi: coi ? text(coi.inner) || null : null,
    hasReferences: false,
  };
}

export async function pubmedRecord(pmid: string): Promise<Paper | null> {
  const xml = await cachedGet<string>("PubMed", `${BASE}/efetch.fcgi?${ncbiParams({ db: "pubmed", id: pmid, retmode: "xml" })}`, 6 * HOUR, "text");
  return readPubMedArticle(xml);
}
