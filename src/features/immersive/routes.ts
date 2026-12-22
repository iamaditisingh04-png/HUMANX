import { ORGANS } from "@/data/organs";

/** Pages Immersive Mode can be entered from, and what to call them on the way back. */
const PLACES: Record<string, string> = {
  "/": "World Hub",
  "/explorer": "Body Explorer",
  "/tour": "Guided Journey",
  "/living": "Living Human",
  "/dissection": "Dissection Lab",
  "/diseases": "Pathology Lab",
  "/arena": "Challenge Arena",
  "/intelligence": "HUMANX Intelligence",
  "/library": "Medical Library",
};

export interface Origin {
  path: string;
  /** Where to go back to, with the page's own place in it (a condition, a tour step). */
  href: string;
  title: string;
}
export const HUB: Origin = { path: "/", href: "/", title: PLACES["/"] };

/** Reads ?from=. Only HUMANX's own pages are accepted, so a link can never send someone elsewhere. */
export function readOrigin(from: string | null): Origin {
  if (!from?.startsWith("/") || from.startsWith("//") || from.includes("\\")) return HUB;
  const url = new URL(from, "http://humanx.local");
  return url.host === "humanx.local" && Object.hasOwn(PLACES, url.pathname) ? { path: url.pathname, href: url.pathname + url.search, title: PLACES[url.pathname] } : HUB;
}

/** The address of Immersive Mode from here, starting at a structure if one is selected. */
export function immersiveHref({ path, query = "", focus }: { path: string; query?: string; focus?: string | null }): string {
  const q = new URLSearchParams();
  if (path !== "/" && Object.hasOwn(PLACES, path)) q.set("from", path + (query ? `?${query.replace(/^\?/, "")}` : ""));
  if (focus && Object.hasOwn(ORGANS, focus)) q.set("focus", focus);
  const s = q.toString();
  return s ? `/immersive?${s}` : "/immersive";
}
