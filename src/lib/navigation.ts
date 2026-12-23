/** Links between worlds that remember where the student came from. */

/** Pages a "back" link may return to, with the name shown on it. */
export const RETURN_PLACES: Readonly<Record<string, string>> = {
  "/explorer": "Body Explorer",
  "/tour": "Guided journey",
  "/compare": "Compare bodies",
  "/living": "Living Human",
  "/dissection": "Dissection Lab",
  "/diseases": "Pathology Lab",
  "/arena": "Challenge Arena",
  "/intelligence": "HUMANX Intelligence",
  "/library": "Medical library",
  "/learning": "My learning",
  "/research": "Research Lab",
  "/courses": "Courses",
};

/**
 * A "back" target: only one of the HUMANX pages above (or a paper or course under them), with a plain query.
 * Anything else (another site, a protocol-relative URL, markup) is refused.
 */
export function safeReturn(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 500) return null;
  const m = /^(\/[a-z]+)((?:\/[\w-]+)*)(\?[\w%=&.:+,-]*)?$/.exec(raw);
  if (!m || !Object.hasOwn(RETURN_PLACES, m[1])) return null;
  if (m[2] && m[1] !== "/research" && m[1] !== "/courses") return null;
  return raw;
}

/** The name of the place a return link goes back to. */
export const returnLabel = (path: string) => RETURN_PLACES[path.split(/[/?]/, 2).join("/")] ?? "previous page";

/** Adds `back=<here>` to an internal link. */
export function withReturn(href: string, back: string | null | undefined): string {
  const b = safeReturn(back);
  if (!b) return href;
  return `${href}${href.includes("?") ? "&" : "?"}back=${encodeURIComponent(b)}`;
}

export const explorerHref = (organ: string, back: string) => withReturn(`/explorer?focus=${encodeURIComponent(organ)}`, back);
