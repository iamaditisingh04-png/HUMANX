/**
 * Splits a MedlinePlus health-topic FullSummary (HTML) into the sections the Disease Explorer
 * shows. The text is never rewritten — only grouped:
 *  - Newer summaries are organised by question headings ("What causes asthma?") → used directly.
 *  - Older summaries are plain paragraphs → each sentence is assigned by keyword and the
 *    section is flagged `sorted` so the UI can say it was grouped automatically.
 * Pure and dependency-free (shared by the API route and tests).
 */
export type SectionKey = "overview" | "causes" | "symptoms" | "diagnosis" | "treatment" | "prevention" | "other";

export type SummaryBlock = { type: "p"; text: string } | { type: "ul"; items: { text: string; sub: string[] }[] };

export interface SummarySection {
  key: SectionKey;
  /** Original heading from the source when there was one. */
  heading: string | null;
  blocks: SummaryBlock[];
  /** True when grouped by keyword rather than by a heading in the source. */
  sorted: boolean;
}

export interface ParsedSummary {
  sections: SummarySection[];
  structured: boolean;
  /** Credit line found at the end of older summaries, e.g. "NIH: National Institute of …". */
  credit: string | null;
}

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " " };
const decode = (s: string) =>
  s.replace(/&(lt|gt|amp|quot|apos|nbsp|#39);/g, (m) => ENTITIES[m] ?? m).replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)));

const clean = (s: string) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

export function classifyHeading(h: string): SectionKey {
  const t = h.toLowerCase();
  if (/symptom|signs?\b/.test(t)) return "symptoms";
  if (/diagnos|tests?\b/.test(t)) return "diagnosis";
  if (/treat|manage|medicines? for/.test(t)) return "treatment";
  if (/prevent/.test(t)) return "prevention";
  if (/cause|risk|who (is|gets)|trigger/.test(t)) return "causes";
  if (/^what (is|are)\b/.test(t)) return "overview";
  return "other";
}

function classifySentence(s: string): SectionKey | null {
  const t = s.toLowerCase();
  if (/diagnos|\btests?\b/.test(t)) return "diagnosis";
  if (/\btreat(s|ed|ing|ment|ments)?\b|\btransplant|\bsurgery\b/.test(t)) return "treatment";
  if (/\bsymptoms?\b|\bsigns? of\b/.test(t)) return "symptoms";
  if (/\bprevent/.test(t)) return "prevention";
  if (/\bcaus(e|es|ed)\b|\brisk\b/.test(t)) return "causes";
  return null;
}

/** Index just past the element closing the one opened at `start` (handles nesting of the same tag). */
function matchClose(html: string, start: number, tag: string): number {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return re.lastIndex;
  }
  return html.length;
}

function parseList(html: string): SummaryBlock {
  const inner = html.replace(/^<[uo]l\b[^>]*>|<\/[uo]l>$/gi, "");
  const items: { text: string; sub: string[] }[] = [];
  let i = 0;
  while (i < inner.length) {
    const open = inner.slice(i).search(/<li\b/i);
    if (open < 0) break;
    const start = i + open;
    const end = matchClose(inner, start, "li");
    const li = inner.slice(start, end).replace(/^<li\b[^>]*>|<\/li>$/gi, "");
    const nested = /<[uo]l\b[\s\S]*<\/[uo]l>/i.exec(li);
    const sub = nested ? [...nested[0].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => clean(m[1])).filter(Boolean) : [];
    const text = clean(nested ? li.replace(nested[0], "") : li);
    if (text || sub.length) items.push({ text, sub });
    i = end;
  }
  return { type: "ul", items };
}

type Token = { kind: "heading" | "p"; text: string } | { kind: "list"; block: SummaryBlock };

function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < html.length) {
    const rest = html.slice(i);
    const tag = /^<(p|ul|ol|h\d)\b/i.exec(rest)?.[1]?.toLowerCase();
    if (tag) {
      const end = matchClose(html, i, tag);
      const chunk = html.slice(i, end);
      if (tag === "ul" || tag === "ol") tokens.push({ kind: "list", block: parseList(chunk) });
      else if (tag.startsWith("h")) tokens.push({ kind: "heading", text: clean(chunk) });
      else if (clean(chunk)) tokens.push({ kind: "p", text: clean(chunk) });
      i = end;
      continue;
    }
    // Bare text between block elements: MedlinePlus uses it for question headings.
    const next = rest.search(/<(p|ul|ol|h\d)\b/i);
    const text = clean(next < 0 ? rest : rest.slice(0, next));
    if (text) tokens.push({ kind: text.endsWith("?") && text.length < 140 ? "heading" : "p", text });
    i = next < 0 ? html.length : i + next;
  }
  return tokens;
}

const CREDIT = /^(NIH|National|Centers for|U\.S\.|Office of|Agency for)\b[^.]*$/;

export function parseSummary(raw: string): ParsedSummary {
  // Fields arrive XML-escaped HTML; search-hit <span>s are dropped.
  const html = decode(decode(raw)).replace(/<\/?span\b[^>]*>/gi, "");
  const tokens = tokenize(html);
  let credit: string | null = null;
  const body = tokens.filter((t) => {
    if (t.kind === "p" && CREDIT.test(t.text)) {
      credit = t.text;
      return false;
    }
    return true;
  });

  const structured = body.some((t) => t.kind === "heading");
  const sections: SummarySection[] = [];
  const push = (key: SectionKey, heading: string | null, block: SummaryBlock, sorted: boolean) => {
    const last = sections.at(-1);
    if (last && last.key === key && last.heading === heading) last.blocks.push(block);
    else sections.push({ key, heading, blocks: [block], sorted });
  };

  if (structured) {
    let key: SectionKey = "overview";
    let heading: string | null = null;
    for (const t of body) {
      if (t.kind === "heading") {
        key = classifyHeading(t.text);
        heading = t.text;
      } else push(key, heading, t.kind === "list" ? t.block : { type: "p", text: t.text }, false);
    }
  } else {
    let key: SectionKey = "overview";
    for (const t of body) {
      if (t.kind === "list") {
        push(key, null, t.block, true); // a list belongs with the sentence that introduces it
        continue;
      }
      if (t.kind !== "p") continue;
      let paraKey: SectionKey | null = null;
      for (const sentence of t.text.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
        key = classifySentence(sentence) ?? paraKey ?? "overview";
        paraKey = key;
        const last = sections.at(-1);
        const lastBlock = last?.blocks.at(-1);
        // Consecutive sentences of the same paragraph and section stay one paragraph.
        if (last && last.key === key && lastBlock?.type === "p" && (lastBlock as { para?: unknown }).para === t) lastBlock.text += ` ${sentence}`;
        else {
          const block = { type: "p" as const, text: sentence };
          Object.defineProperty(block, "para", { value: t, enumerable: false });
          push(key, null, block, true);
        }
      }
    }
  }

  // Merge same-key sections that ended up apart (keeps source order inside each).
  const merged: SummarySection[] = [];
  for (const s of sections) {
    const same = merged.find((m) => m.key === s.key && (s.key !== "other" || m.heading === s.heading));
    if (same) same.blocks.push(...s.blocks);
    else merged.push({ ...s, blocks: [...s.blocks] });
  }
  return { sections: merged, structured, credit };
}
