import type { FullText, Section } from "./types";

/**
 * Small, dependency-free readers for the XML the providers return (PubMed records and JATS full
 * text). They only extract text; markup is never passed on to the page.
 */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Text content: tags removed, entities decoded, whitespace collapsed. */
export const text = (xml: string) => decode(xml.replace(/<\/?(?:sub|sup|i|b|u|em|strong|italic|bold|sc|underline)(?:\s[^>]*)?>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/ ([,.;:)])/g, "$1").replace(/\( /g, "(").trim();

/** Inner XML of every `<tag …>…</tag>` (not nested in itself). */
export function all(xml: string, tag: string): { attrs: string; inner: string }[] {
  const out: { attrs: string; inner: string }[] = [];
  const re = new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  for (const m of xml.matchAll(re)) out.push({ attrs: m[1] ?? "", inner: m[2] });
  return out;
}
export const first = (xml: string, tag: string) => all(xml, tag)[0] ?? null;
export const attr = (attrs: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)?.[1] ?? null;

/** Top-level elements named `tag` inside `xml`, with nesting of the same tag respected. */
export function topLevel(xml: string, tag: string): { attrs: string; inner: string }[] {
  const out: { attrs: string; inner: string }[] = [];
  const re = new RegExp(`<(/?)${tag}(\\s[^>]*)?>`, "g");
  let depth = 0;
  let start = 0;
  let attrs = "";
  for (const m of xml.matchAll(re)) {
    if (m[0].endsWith("/>")) continue;
    if (!m[1]) {
      if (depth === 0) {
        start = m.index! + m[0].length;
        attrs = m[2] ?? "";
      }
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) out.push({ attrs, inner: xml.slice(start, m.index) });
    }
  }
  return out;
}

const ROLE: [RegExp, Section["role"]][] = [
  [/limitation/i, "limitations"],
  [/^(introduction|background)/i, "introduction"],
  [/(method|materials|patients and|participants|study design|experimental procedures)/i, "methods"],
  [/^results?\b|^findings/i, "results"],
  [/^discussion/i, "discussion"],
  [/^conclusions?/i, "conclusions"],
];
export function roleOf(title: string, secType: string | null): Section["role"] {
  const byType: Record<string, Section["role"]> = { intro: "introduction", methods: "methods", "materials|methods": "methods", results: "results", discussion: "discussion", conclusions: "conclusions" };
  if (secType && byType[secType]) return byType[secType];
  for (const [re, role] of ROLE) if (re.test(title)) return role;
  return "other";
}

const MAX_SECTIONS = 30;
// Publisher back matter that some archives place inside the body.
const BACK_MATTER = /^(footnotes?|notes|contributor information|supplementary (information|materials?|data)|associated data|electronic supplementary material)$/i;
const MAX_PARAGRAPHS = 80;

/** Paragraphs of a section, with sub-section titles carried as headings. Figures and tables are left out. */
function paragraphs(inner: string): Section["paragraphs"] {
  const body = inner.replace(/<(fig|table-wrap|disp-formula|supplementary-material)[\s\S]*?<\/\1>/g, "");
  const out: Section["paragraphs"] = [];
  let heading: string | null = null;
  const re = /<title>([\s\S]*?)<\/title>|<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g;
  for (const m of body.matchAll(re)) {
    if (m[1] !== undefined) heading = text(m[1]) || null;
    else {
      const t = text(m[2]);
      if (t) out.push({ heading, text: t });
      heading = null;
    }
    if (out.length >= MAX_PARAGRAPHS) break;
  }
  return out;
}

/** Sections of a JATS article body (Europe PMC full text). Only what the article itself contains. */
export function readJats(xml: string, source: string): FullText | null {
  const body = first(xml, "body");
  if (!body) return null;
  const sections: Section[] = [];
  for (const sec of topLevel(body.inner, "sec").slice(0, MAX_SECTIONS)) {
    const titleM = /^\s*(?:<label>[\s\S]*?<\/label>\s*)?<title>([\s\S]*?)<\/title>/.exec(sec.inner);
    const title = titleM ? text(titleM[1]) : "";
    const rest = titleM ? sec.inner.slice(titleM[0].length) : sec.inner;
    const paras = paragraphs(rest);
    if (!title || !paras.length || BACK_MATTER.test(title)) continue;
    sections.push({ title, role: roleOf(title, attr(sec.attrs, "sec-type")), paragraphs: paras });
  }
  if (!sections.length) return null;
  const lic = first(xml, "license");
  return { sections, licenseText: lic ? text(lic.inner).slice(0, 600) : null, source };
}
