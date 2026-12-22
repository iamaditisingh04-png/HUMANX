import { json } from "@/lib/medical/route-utils";
import { europePmcByPmids, searchEuropePmc } from "@/lib/research/europepmc";
import { upstreamMessage } from "@/lib/research/http";
import { matchKey, mergeLists, mergePaper } from "@/lib/research/merge";
import { searchPubMed } from "@/lib/research/pubmed";
import { europePmcQuery, pubmedQuery, readSearch } from "@/lib/research/query";
import { decodeCursor, encodeCursor, limitOr } from "@/lib/research/route";
import type { Paper, ProviderStatus, SearchResponse } from "@/lib/research/types";

/**
 * GET /api/research/search?q=&field=&topic=&type=&oa=1&sort=newest&next=
 * Keyword searches ask Europe PMC and PubMed in parallel; either can fail without taking the search down.
 *
 * Topic searches promise papers whose main topic is the MeSH heading. Only PubMed's [majr] index answers
 * that: Europe PMC's MESH field also matches concepts text-mined from the text, so a surgical trial that
 * names heart failure as an exclusion criterion matches "Heart Failure". PubMed therefore finds topic
 * results and Europe PMC adds its details to each. If PubMed cannot be reached, Europe PMC answers alone,
 * and the response says its matches are looser.
 */
export async function GET(request: Request) {
  const refused = limitOr(request, 40);
  if (refused) return refused;
  const url = new URL(request.url);
  const search = readSearch(url.searchParams);
  if ("error" in search) return json({ error: search.error }, 400);
  const decoded = decodeCursor(url.searchParams.get("next"));
  if (!decoded) return json({ error: "That page of results has expired. Search again." }, 400);
  const newest = search.sort === "newest";
  const topic = !!search.topic;
  const fresh = !url.searchParams.get("next");
  let cursor = topic && fresh ? { e: null, p: 0 } : decoded;
  const pageSize = topic ? 20 : 8;

  const [epmc, pubmed] = await Promise.allSettled([
    cursor.e === null ? Promise.resolve(null) : searchEuropePmc(europePmcQuery(search), cursor.e, newest),
    cursor.p === null ? Promise.resolve(null) : searchPubMed(pubmedQuery(search), cursor.p, pageSize, newest),
  ]);
  // Topic search, PubMed down: fall back to Europe PMC so the search still works, and say how it differs.
  let fallback: Awaited<ReturnType<typeof searchEuropePmc>> | null = null;
  let fallbackError: unknown = null;
  if (topic && fresh && pubmed.status === "rejected") {
    fallback = await searchEuropePmc(europePmcQuery(search), "*", newest).catch((e) => ((fallbackError = e), null));
    cursor = { e: "*", p: 0 };
  }

  const providers: ProviderStatus[] = [];
  const lists: Paper[][] = [];
  let nextE: string | null = null;
  let nextP: number | null = null;
  if (fallback || fallbackError) {
    if (fallback) {
      providers.push({ provider: "Europe PMC", ok: true, total: fallback.total, note: "Europe PMC also matches papers that only mention this heading, so some results may be off-topic." });
      lists.push(fallback.papers);
      nextE = fallback.next;
    } else providers.push({ provider: "Europe PMC", ok: false, total: null, error: upstreamMessage(fallbackError, "Europe PMC") });
  } else if (cursor.e !== null) {
    if (epmc.status === "fulfilled" && epmc.value) {
      providers.push({ provider: "Europe PMC", ok: true, total: epmc.value.total });
      lists.push(epmc.value.papers);
      nextE = epmc.value.next;
    } else providers.push({ provider: "Europe PMC", ok: false, total: null, error: upstreamMessage(epmc.status === "rejected" ? epmc.reason : null, "Europe PMC") });
  }
  if (cursor.p !== null) {
    if (pubmed.status === "fulfilled" && pubmed.value) {
      providers.push({ provider: "PubMed", ok: true, total: pubmed.value.total });
      lists.push(pubmed.value.papers);
      const after = cursor.p + pageSize;
      nextP = after < pubmed.value.total && pubmed.value.papers.length ? after : null;
    } else providers.push({ provider: "PubMed", ok: false, total: null, error: upstreamMessage(pubmed.status === "rejected" ? pubmed.reason : null, "PubMed") });
  }
  if (providers.length && providers.every((p) => !p.ok)) return json({ error: "No research source could be reached. Try again in a moment.", providers }, 502);

  // PubMed's lists carry no abstracts: fetch Europe PMC's records for those papers in one request.
  let papers = mergeLists(...lists);
  const bare = papers.filter((p) => !p.abstract && p.pmid && !p.providers.includes("Europe PMC"));
  if (bare.length) {
    let detailsFailed = false;
    const found = await europePmcByPmids(bare.map((p) => p.pmid!)).catch(() => ((detailsFailed = true), [] as Paper[]));
    if (topic && !providers.some((p) => p.provider === "Europe PMC"))
      providers.push(
        detailsFailed
          ? { provider: "Europe PMC", ok: false, total: null, error: "Abstracts and open-access details could not be added." }
          : { provider: "Europe PMC", ok: true, total: null, note: "Adds abstracts, open-access status and citation counts to these papers." },
      );
    const byKey = new Map(found.map((p) => [matchKey(p), p]));
    papers = papers.map((p) => {
      const e = byKey.get(matchKey(p));
      return e ? mergePaper(e, p) : p;
    });
  }

  const body: SearchResponse = { papers, providers, next: nextE !== null || nextP !== null ? encodeCursor({ e: nextE, p: nextP }) : null };
  return json(body, 200, 600);
}
