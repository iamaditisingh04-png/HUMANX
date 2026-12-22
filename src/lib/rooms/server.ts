import type { SupabaseClient } from "@supabase/supabase-js";
import { readJsonObject } from "@/lib/server/body";
import { logEvent } from "@/lib/server/log";
import { json } from "@/lib/medical/route-utils";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads a small JSON body; null when it is missing, too large or not an object. */
export async function readBody(request: Request, max = 8000): Promise<Record<string, unknown> | null> {
  const body = await readJsonObject(request, max);
  return typeof body === "object" ? body : null;
}

/** Database refusals are written for students (see the SQL functions); anything else stays in the log. */
export function rpcError(error: { message: string; code?: string }) {
  if (error.code === "P0001") {
    const stale = error.message === "stale";
    return json({ error: stale ? "Someone changed the view at the same moment. Showing the latest." : error.message, stale }, stale ? 409 : 403);
  }
  logEvent("error", "rpc_failed", { code: error.code, error: error.message });
  return json({ error: "The session could not be updated. Try again." }, 502);
}

export async function rpc<T>(sb: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<{ data: T } | { refuse: Response }> {
  const { data, error } = await sb.rpc(fn, args);
  return error ? { refuse: rpcError(error) } : { data: data as T };
}
