/**
 * The search route with the network replaced: each research source can be made to fail,
 * to check what the Research Lab is told when a source is unavailable.
 */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { GET } from "@/app/api/research/search/route";
import type { SearchResponse } from "@/lib/research/types";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const epmcRecord = (pmid: string, title: string) => ({ id: pmid, source: "MED", pmid, title, authorString: "Doe J.", pubYear: "2024", abstractText: "An abstract.", isOpenAccess: "N" });
let ip = 0;
const get = async (query: string) => {
  // A different visitor per request, so the per-visitor rate limit stays out of the way.
  const res = await GET(new Request(`http://localhost/api/research/search?${query}`, { headers: { "x-forwarded-for": `10.0.0.${++ip}` } }));
  return { status: res.status, body: (await res.json()) as SearchResponse & { error?: string } };
};
function network({ pubmed, epmc }: { pubmed: "up" | "down"; epmc: "up" | "down" }, seen: string[] = []) {
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    seen.push(url);
    if (url.includes("eutils.ncbi.nlm.nih.gov")) {
      if (pubmed === "down") return new Response("unavailable", { status: 503 });
      if (url.includes("esearch")) return Response.json({ esearchresult: { count: "1", idlist: ["111"] } });
      return Response.json({ result: { uids: ["111"], "111": { uid: "111", title: "From PubMed.", authors: [{ name: "Roe K" }], fulljournalname: "J PubMed", sortpubdate: "2023/01/01 00:00", pubtype: ["Journal Article"], articleids: [] } } });
    }
    if (url.includes("ebi.ac.uk/europepmc")) {
      if (epmc === "down") throw new TypeError("fetch failed");
      return Response.json({ hitCount: 1, nextCursorMark: "*", resultList: { result: [epmcRecord(url.includes("EXT_ID") ? "111" : "222", "From Europe PMC.")] } });
    }
    throw new Error(`unexpected request ${url}`);
  }) as typeof fetch;
}

test("keyword search: either source can be down; the response says which", async () => {
  network({ pubmed: "down", epmc: "up" });
  const a = await get("q=keyword%20one");
  assert.equal(a.status, 200);
  assert.deepEqual(a.body.providers.map((p) => [p.provider, p.ok]), [["Europe PMC", true], ["PubMed", false]]);
  assert.match(a.body.providers[1].error!, /PubMed/);
  assert.deepEqual(a.body.papers.map((p) => p.id), ["pmid-222"]);

  network({ pubmed: "up", epmc: "down" });
  const b = await get("q=keyword%20two");
  assert.equal(b.status, 200);
  assert.deepEqual(b.body.providers.map((p) => [p.provider, p.ok]), [["Europe PMC", false], ["PubMed", true]]);
  assert.deepEqual(b.body.papers.map((p) => [p.id, p.abstract]), [["pmid-111", null]], "no abstract invented when Europe PMC cannot add one");

  network({ pubmed: "down", epmc: "down" });
  const c = await get("q=keyword%20three");
  assert.equal(c.status, 502);
  assert.match(c.body.error!, /No research source/);
});

test("topic search: PubMed finds main-topic papers, Europe PMC only adds details", async () => {
  const seen: string[] = [];
  network({ pubmed: "up", epmc: "up" }, seen);
  const r = await get("topic=structure%3Aheart&q=topic%20one");
  assert.equal(r.status, 200);
  assert.ok(seen.some((u) => u.includes("esearch") && decodeURIComponent(u).includes('"Heart"[majr]')));
  assert.ok(!seen.some((u) => u.includes("europepmc") && decodeURIComponent(u).includes("MESH:")), "Europe PMC's looser MESH field is not used");
  assert.deepEqual(r.body.papers.map((p) => [p.id, p.providers, p.abstract?.[0].text]), [["pmid-111", ["Europe PMC", "PubMed"], "An abstract."]]);
  assert.equal(r.body.providers[1].total, null);
  assert.match(r.body.providers[1].note!, /Adds abstracts/);
});

test("topic search with PubMed down falls back to Europe PMC and says its matches are looser", async () => {
  network({ pubmed: "down", epmc: "up" });
  const r = await get("topic=structure%3Aheart&q=topic%20two");
  assert.equal(r.status, 200);
  const epmc = r.body.providers.find((p) => p.provider === "Europe PMC")!;
  assert.equal(epmc.ok, true);
  assert.match(epmc.note!, /only mention this heading/);
  assert.equal(r.body.providers.find((p) => p.provider === "PubMed")!.ok, false);
  assert.deepEqual(r.body.papers.map((p) => p.id), ["pmid-222"]);

  network({ pubmed: "down", epmc: "down" });
  assert.equal((await get("topic=structure%3Aheart&q=topic%20three")).status, 502);
});
