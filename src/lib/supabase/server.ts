import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "./config";

/**
 * A Supabase client acting as the signed-in student (their cookie session), so Row Level Security
 * applies to every query. Null when Supabase is not configured.
 */
export async function serverSupabase(): Promise<SupabaseClient | null> {
  if (!supabaseConfigured) return null;
  // Loaded only when accounts are set up, so the AI routes (and their tests) run without it.
  const { cookies } = await import("next/headers");
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only: proxy.ts refreshes them instead.
        }
      },
    },
  });
}

/** The verified id of the signed-in student, or null. Checks the token's signature, not just its presence. */
export async function currentUser(sb: SupabaseClient): Promise<string | null> {
  const { data, error } = await sb.auth.getClaims();
  const sub = data?.claims?.sub;
  return !error && typeof sub === "string" ? sub : null;
}
