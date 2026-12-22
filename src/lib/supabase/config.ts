/**
 * Supabase settings. Only the project URL and the publishable (anon) key are used: both are meant
 * to be public, and every table is protected by Row Level Security. No secret key is used anywhere.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** False until the project's URL and key are set in .env.local: accounts are then simply unavailable. */
export const supabaseConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/.test(SUPABASE_URL) && SUPABASE_KEY.length > 20;

/** An internal path to return to after signing in (never another site). */
export function safeNext(next: string | null | undefined, fallback = "/learning"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
