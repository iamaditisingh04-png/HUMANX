import "server-only";
import type { MedicalApiResult, ResearchArticle } from "./types";

/**
 * NCBI E-utilities (ESearch + ESummary) over PubMed.
 * Docs: https://www.ncbi.nlm.nih.gov/books/NBK25501/
 * Without an API key NCBI allows 3 requests/second; caching below keeps us far under that.
 * Optional: set NCBI_API_KEY in .env.local to raise the limit.
 */
const BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const SIX_HOURS = 21600;

function params(extra: Record<string, string>) {
  const p = new URLSearchParams({ db: "pubmed", retmode: "json", tool: "humanx", ...extra });
  if (process.env.NCBI_API_KEY) p.set("api_key", process.env.NCBI_API_KEY);
  return p.toString();
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { next: { revalidate: SIX_HOURS }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`NCBI responded ${res.status}`);
  return (await res.json()) as T;
}

interface ESearch {
  esearchresult?: { count?: string; idlist?: string[]; ERROR?: string };
}
interface ESummaryDoc {
  uid: string;
  title?: string;
  source?: string;
  pubdate?: string;
  authors?: { name: string }[];
  pubtype?: string[];
}
interface ESummary {
  result?: Record<string, ESummaryDoc | string[]> & { uids?: string[] };
}

/** `query` is a PubMed query string, e.g. `"Kidney"[majr] AND review[pt]`. */
export async function searchPubMed(query: string, max = 5): Promise<MedicalApiResult<ResearchArticle>> {
  const search = await getJson<ESearch>(`${BASE}/esearch.fcgi?${params({ term: query, retmax: String(max), sort: "relevance" })}`);
  if (search.esearchresult?.ERROR) throw new Error(`NCBI: ${search.esearchresult.ERROR}`);
  const ids = search.esearchresult?.idlist ?? [];
  const total = Number(search.esearchresult?.count ?? 0);

  let items: ResearchArticle[] = [];
  if (ids.length) {
    const summary = await getJson<ESummary>(`${BASE}/esummary.fcgi?${params({ id: ids.join(",") })}`);
    const result = summary.result ?? {};
    items = ids
      .map((id) => result[id])
      .filter((d): d is ESummaryDoc => !!d && !Array.isArray(d) && !!d.title)
      .map((d) => {
        const authors = d.authors?.map((a) => a.name) ?? [];
        return {
          pmid: d.uid,
          title: d.title!.replace(/\.$/, ""),
          journal: d.source ?? "",
          year: /\d{4}/.exec(d.pubdate ?? "")?.[0] ?? "",
          authors: authors.length > 2 ? `${authors[0]} et al.` : authors.join(", "),
          url: `https://pubmed.ncbi.nlm.nih.gov/${d.uid}/`,
          isReview: !!d.pubtype?.some((t) => /review/i.test(t)),
        };
      });
  }

  return {
    source: {
      name: "PubMed",
      url: "https://pubmed.ncbi.nlm.nih.gov/",
      attribution: "PubMed via NCBI E-utilities, U.S. National Library of Medicine",
    },
    query,
    total,
    items,
    fetchedAt: new Date().toISOString(),
  };
}
