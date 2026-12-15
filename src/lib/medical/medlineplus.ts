import "server-only";
import type { ConditionDetail, HealthTopic, MedicalApiResult } from "./types";
import { parseSummary } from "./summarySections";

/**
 * MedlinePlus Web Service (U.S. National Library of Medicine).
 * Docs: https://medlineplus.gov/about/developers/webservices/
 * Returns XML; parsed with a small, dependency-free reader for the documented fields.
 */
const ENDPOINT = "https://wsearch.nlm.nih.gov/ws/query";
const ONE_DAY = 86400;

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " " };

function decode(s: string) {
  return s
    .replace(/&(lt|gt|amp|quot|apos|nbsp|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)));
}

/** XML-decoded HTML → plain text (search-hit <span>s, <p>, <li> removed). */
function toText(raw: string) {
  return decode(decode(raw)) // fields are HTML that is itself XML-escaped
    .replace(/<\/?(p|li|ul|ol|h\d|br)\b[^>]*>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function firstSentences(text: string, max = 320) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = cut.lastIndexOf(". ");
  return (end > 120 ? cut.slice(0, end + 1) : cut.trimEnd() + "…");
}

export function parseMedlinePlus(xml: string): { total: number; items: HealthTopic[] } {
  const total = Number(/<count>(\d+)<\/count>/.exec(xml)?.[1] ?? 0);
  const items: HealthTopic[] = [];
  for (const doc of xml.matchAll(/<document[^>]*\burl="([^"]+)"[^>]*>([\s\S]*?)<\/document>/g)) {
    const fields = new Map<string, string[]>();
    for (const c of doc[2].matchAll(/<content name="([^"]+)">([\s\S]*?)<\/content>/g)) {
      fields.set(c[1], [...(fields.get(c[1]) ?? []), toText(c[2])]);
    }
    const title = fields.get("title")?.[0];
    const url = decode(doc[1]);
    if (!title || !url.startsWith("https://medlineplus.gov/")) continue;
    items.push({
      title,
      url,
      summary: firstSentences(fields.get("FullSummary")?.[0] ?? fields.get("snippet")?.[0] ?? ""),
      altTitles: (fields.get("altTitle") ?? []).slice(0, 3),
      organization: fields.get("organizationName")?.[0] ?? null,
    });
  }
  return { total, items };
}

const SOURCE = {
  name: "MedlinePlus",
  url: "https://medlineplus.gov/",
  attribution: "MedlinePlus, U.S. National Library of Medicine (NLM)",
};

async function query(term: string, max: number) {
  const url = `${ENDPOINT}?db=healthTopics&retmax=${max}&term=${encodeURIComponent(term)}`;
  const res = await fetch(url, {
    next: { revalidate: ONE_DAY }, // health-topic pages change rarely
    signal: AbortSignal.timeout(8000),
    headers: { Accept: "application/xml" },
  });
  if (!res.ok) throw new Error(`MedlinePlus responded ${res.status}`);
  return res.text();
}

/**
 * One specific health-topic page, split into sections. Only the exact `pageUrl` is accepted,
 * so a search that ranks a related topic first never substitutes the wrong page.
 */
export async function getMedlinePlusTopic(term: string, pageUrl: string): Promise<MedicalApiResult<ConditionDetail>> {
  const xml = await query(term, 10);
  const items: ConditionDetail[] = [];
  for (const doc of xml.matchAll(/<document[^>]*\burl="([^"]+)"[^>]*>([\s\S]*?)<\/document>/g)) {
    if (decode(doc[1]) !== pageUrl) continue;
    const field = (name: string) => [...doc[2].matchAll(new RegExp(`<content name="${name}">([\\s\\S]*?)<\\/content>`, "g"))].map((m) => m[1]);
    const summary = field("FullSummary")[0];
    if (!summary) continue;
    const parsed = parseSummary(summary);
    items.push({
      title: toText(field("title")[0] ?? ""),
      url: pageUrl,
      altTitles: field("altTitle").map(toText).slice(0, 4),
      organization: field("organizationName").map(toText)[0] ?? null,
      ...parsed,
    });
    break;
  }
  return { source: SOURCE, query: term, total: items.length, items, fetchedAt: new Date().toISOString() };
}

export async function searchMedlinePlus(term: string, max = 5): Promise<MedicalApiResult<HealthTopic>> {
  const { total, items } = parseMedlinePlus(await query(term, max));
  return {
    source: SOURCE,
    query: term,
    total,
    items,
    fetchedAt: new Date().toISOString(),
  };
}
