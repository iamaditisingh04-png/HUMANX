import { TOPIC_BY_ID } from "./anatomy";

/**
 * A search, as the browser asks for it, and the query each provider receives.
 * Browsers never send provider syntax: words are checked here, and field tags are added here.
 */

export type Field = "all" | "title" | "author";
export type TypeFilter = "systematic-review" | "meta-analysis" | "rct" | "review";
export type Sort = "relevance" | "newest";

export interface Search {
  q: string;
  field: Field;
  /** A HUMANX research topic: searches its MeSH heading. */
  topic: string | null;
  type: TypeFilter | null;
  openAccess: boolean;
  sort: Sort;
}

export const FIELD_LABEL: Record<Field, string> = { all: "Any field", title: "Title", author: "Author" };
export const TYPE_LABEL: Record<TypeFilter, string> = { "systematic-review": "Systematic reviews", "meta-analysis": "Meta-analyses", rct: "Randomised trials", review: "Reviews" };

const WORDS = /^[\p{L}\p{N} .,'()-]{2,120}$/u;
const AUTHOR = /^[\p{L} .'-]{2,60}$/u;

/** Reads a search from URL parameters; null when nothing valid was asked. */
export function readSearch(params: URLSearchParams): Search | { error: string } {
  const field = (["all", "title", "author"] as const).find((f) => f === params.get("field")) ?? "all";
  const rawTopic = params.get("topic");
  const topic = rawTopic && TOPIC_BY_ID.has(rawTopic) ? rawTopic : null;
  if (rawTopic && !topic) return { error: "Unknown research topic." };
  const q = (params.get("q") ?? "").replace(/\s+/g, " ").trim();
  if (q && !(field === "author" ? AUTHOR : WORDS).test(q))
    return { error: field === "author" ? "Write an author's name with letters only, like Smith J." : "Search with letters, numbers and basic punctuation (2–120 characters)." };
  if (!q && !topic) return { error: "Type something to search for, or pick a topic." };
  const type = (["systematic-review", "meta-analysis", "rct", "review"] as const).find((t) => t === params.get("type")) ?? null;
  return { q, field, topic, type, openAccess: params.get("oa") === "1", sort: params.get("sort") === "newest" ? "newest" : "relevance" };
}

export function searchParams(s: Search): URLSearchParams {
  const p = new URLSearchParams();
  if (s.q) p.set("q", s.q);
  if (s.field !== "all") p.set("field", s.field);
  if (s.topic) p.set("topic", s.topic);
  if (s.type) p.set("type", s.type);
  if (s.openAccess) p.set("oa", "1");
  if (s.sort !== "relevance") p.set("sort", s.sort);
  return p;
}

/** Words without characters that mean something to either provider. */
const plain = (q: string) => q.replace(/[()]/g, " ").replace(/\b(AND|OR|NOT)\b/g, (w) => w.toLowerCase()).replace(/\s+/g, " ").trim();

const EPMC_TYPE: Record<TypeFilter, string> = { "systematic-review": "Systematic Review", "meta-analysis": "Meta-Analysis", rct: "Randomized Controlled Trial", review: "review" };
const PUBMED_TYPE: Record<TypeFilter, string> = { "systematic-review": "systematic review[pt]", "meta-analysis": "meta-analysis[pt]", rct: "randomized controlled trial[pt]", review: "review[pt]" };

export function europePmcQuery(s: Search): string {
  const parts: string[] = [];
  const topic = s.topic ? TOPIC_BY_ID.get(s.topic) : null;
  if (topic) parts.push(`MESH:"${topic.mesh}"`);
  if (s.q) parts.push(s.field === "title" ? `TITLE:"${plain(s.q)}"` : s.field === "author" ? `AUTH:"${plain(s.q)}"` : `(${plain(s.q)})`);
  if (s.type) parts.push(`PUB_TYPE:"${EPMC_TYPE[s.type]}"`);
  if (s.openAccess) parts.push("OPEN_ACCESS:y");
  // Topic searches reach Europe PMC only when PubMed is down: its MESH field also matches text-mined concepts.
  parts.push(topic ? "SRC:MED" : "(SRC:MED OR SRC:PMC OR SRC:PPR)");
  return parts.join(" AND ");
}

export function pubmedQuery(s: Search): string {
  const parts: string[] = [];
  const topic = s.topic ? TOPIC_BY_ID.get(s.topic) : null;
  if (topic) parts.push(`"${topic.mesh}"[majr]`);
  if (s.q) parts.push(s.field === "title" ? `"${plain(s.q)}"[ti]` : s.field === "author" ? `"${plain(s.q)}"[au]` : `(${plain(s.q)})`);
  if (s.type) parts.push(PUBMED_TYPE[s.type]);
  if (s.openAccess) parts.push("free full text[sb]");
  return parts.join(" AND ");
}

/** Bookshelf has no type or author filters worth applying; it is searched by words or topic only. */
export function bookshelfQuery(s: Search): string | null {
  if (s.field === "author") return null;
  const topic = s.topic ? TOPIC_BY_ID.get(s.topic) : null;
  const words = [topic ? `"${topic.mesh}"` : "", s.q ? plain(s.q) : ""].filter(Boolean).join(" ");
  return words || null;
}

/** A short description of a search, for history lists. */
export function describeSearch(s: Search): string {
  const topic = s.topic ? TOPIC_BY_ID.get(s.topic)?.label : null;
  const what = [topic, s.q ? (s.field === "author" ? `by ${s.q}` : s.field === "title" ? `title "${s.q}"` : `"${s.q}"`) : null].filter(Boolean).join(" · ");
  const filters = [s.type ? TYPE_LABEL[s.type] : null, s.openAccess ? "open access" : null, s.sort === "newest" ? "newest first" : null].filter(Boolean);
  return filters.length ? `${what} (${filters.join(", ")})` : what;
}
