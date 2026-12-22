import "server-only";
import { bookshelfRecord } from "./bookshelf";
import { europePmcRecord } from "./europepmc";
import { upstreamMessage } from "./http";
import type { IdKind } from "./ids";
import { mergePaper } from "./merge";
import { pubmedRecord } from "./pubmed";
import type { Paper, ProviderStatus } from "./types";

/**
 * One paper from every provider that has it, merged. Works when one provider is down; reports
 * which ones answered.
 */
export async function loadPaper(id: { kind: IdKind; value: string }): Promise<{ paper: Paper; providers: ProviderStatus[] } | { error: string; status: number; providers: ProviderStatus[] }> {
  if (id.kind === "nbk") {
    try {
      const paper = await bookshelfRecord(id.value);
      const providers: ProviderStatus[] = [{ provider: "NCBI Bookshelf", ok: true, total: paper ? 1 : 0 }];
      return paper ? { paper, providers } : { error: "NCBI Bookshelf has no chapter with that id.", status: 404, providers };
    } catch (err) {
      return { error: upstreamMessage(err, "NCBI Bookshelf"), status: 502, providers: [{ provider: "NCBI Bookshelf", ok: false, total: null }] };
    }
  }
  const [epmc, pubmed] = await Promise.allSettled([europePmcRecord(id.kind, id.value), id.kind === "pmid" ? pubmedRecord(id.value) : Promise.resolve(null)]);
  const providers: ProviderStatus[] = [];
  providers.push(epmc.status === "fulfilled" ? { provider: "Europe PMC", ok: true, total: epmc.value ? 1 : 0 } : { provider: "Europe PMC", ok: false, total: null, error: upstreamMessage(epmc.reason, "Europe PMC") });
  if (id.kind === "pmid")
    providers.push(pubmed.status === "fulfilled" ? { provider: "PubMed", ok: true, total: pubmed.value ? 1 : 0 } : { provider: "PubMed", ok: false, total: null, error: upstreamMessage(pubmed.reason, "PubMed") });
  const a = epmc.status === "fulfilled" ? epmc.value : null;
  const b = pubmed.status === "fulfilled" ? pubmed.value : null;
  const paper = a && b ? mergePaper(a, b) : (a ?? b);
  if (paper) return { paper, providers };
  if (providers.every((p) => !p.ok)) return { error: "No research source could be reached. Try again in a moment.", status: 502, providers };
  return { error: "No source has a paper with that id.", status: 404, providers };
}
