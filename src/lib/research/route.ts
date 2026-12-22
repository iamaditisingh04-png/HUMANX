import "server-only";
import { json } from "@/lib/medical/route-utils";
import { visitorLimit } from "./http";

/** Shared refusals for the research routes. */
export function limitOr(request: Request, max: number): Response | null {
  const wait = visitorLimit(request, max);
  return wait ? json({ error: `That's a lot of searching in one minute. Try again in ${wait} seconds.` }, 429) : null;
}

/** Search position for both providers, opaque to the browser. */
export interface Cursor {
  e: string | null;
  p: number | null;
}
export const encodeCursor = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString("base64url");
export function decodeCursor(raw: string | null): Cursor | null {
  if (!raw) return { e: "*", p: 0 };
  if (raw.length > 400) return null;
  try {
    const c = JSON.parse(Buffer.from(raw, "base64url").toString()) as Cursor;
    const eOk = c.e === null || (typeof c.e === "string" && /^[\w*+/=-]{1,300}$/.test(c.e));
    const pOk = c.p === null || (Number.isInteger(c.p) && c.p >= 0 && c.p <= 9000);
    return eOk && pOk && (c.e !== null || c.p !== null) ? c : null;
  } catch {
    return null;
  }
}
