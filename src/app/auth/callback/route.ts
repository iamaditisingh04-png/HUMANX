import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/supabase/config";
import { serverSupabase } from "@/lib/supabase/server";

/** The sign-in email's link lands here: the one-time code becomes a session cookie, then back into HUMANX. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const sb = await serverSupabase();
  if (!sb || !code) return NextResponse.redirect(new URL(`/learning?signin=failed`, url.origin));
  const { error } = await sb.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(error ? `/learning?signin=failed` : next, url.origin));
}
