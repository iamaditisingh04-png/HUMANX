import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/config";

const REQUEST_ID = /^[\w.:-]{8,100}$/;

/**
 * Runs before every page and API route:
 * 1. Gives the request a correlation id (X-Request-Id), passed to the route and returned to the browser,
 *    so a student's error report can be matched to the server log line without any personal data.
 * 2. Keeps a signed-in student's session fresh: refreshes the Supabase token and writes the new cookies
 *    before any page or route reads them. Skipped when accounts are not set up or there is no session.
 */
export async function proxy(request: NextRequest) {
  const incoming = request.headers.get("x-request-id");
  const id = incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set("x-request-id", id);
  const forward = () => {
    const r = NextResponse.next({ request: { headers } });
    r.headers.set("x-request-id", id);
    return r;
  };
  let response = forward();
  if (!supabaseConfigured || !request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, extra) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        headers.set("cookie", request.headers.get("cookie") ?? "");
        response = forward();
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(extra ?? {})) response.headers.set(k, v);
      },
    },
  });
  await sb.auth.getClaims();
  return response;
}

export const config = {
  // Pages and API routes only: not built files, models, MediaPipe assets or images.
  matcher: ["/((?!_next/static|_next/image|models/|mediapipe/|favicon|.*\\.(?:png|jpg|svg|glb|wasm|task|ico)$).*)"],
};
