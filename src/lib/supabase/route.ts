import type { SupabaseClient } from "@supabase/supabase-js";
import { json } from "@/lib/medical/route-utils";
import { currentUser, serverSupabase } from "./server";
import { windowLimiter } from "@/lib/server/limits";

/**
 * Common checks for the student-data routes: accounts set up, request from HUMANX itself, a verified
 * signed-in student, and a per-student request limit. Queries then run as that student (RLS applies).
 */
const perMinute = windowLimiter(60_000, 10_000);
const limited = (key: string, max: number) => perMinute(key, max) > 0;

export async function studentRequest(request: Request, maxPerMinute = 30): Promise<{ sb: SupabaseClient; uid: string } | { refuse: Response }> {
  const refuse = (error: string, status: number) => ({ refuse: json({ error }, status) });
  const origin = request.headers.get("origin");
  if (origin && request.method !== "GET") {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (!URL.canParse(origin) || new URL(origin).host !== host) return refuse("This request did not come from HUMANX.", 403);
  }
  const sb = await serverSupabase();
  if (!sb) return refuse("Accounts are not set up on this HUMANX server.", 503);
  const uid = await currentUser(sb);
  if (!uid) return refuse("Sign in to save your progress.", 401);
  if (limited(`${uid}:${new URL(request.url).pathname}`, maxPerMinute)) return refuse("Too many requests. Try again in a minute.", 429);
  return { sb, uid };
}
