import "server-only";
import { logEvent } from "@/lib/server/log";
import { clientKey, windowLimiter } from "@/lib/server/limits";
import { getOrgan } from "@/data/organs";
import { medicalQueryFor } from "@/data/medicalQueries";
import { getProfile, type DiseaseProfile } from "@/data/diseaseProfiles";

/** Free-text search terms: short, plain characters only (no PubMed field syntax from clients). */
const SAFE_TERM = /^[\p{L}\p{N} ,.'-]{2,80}$/u;

export type ResolvedQuery =
  | { kind: "organ"; organId: string; topic: string; mesh: string }
  | { kind: "disease"; profile: DiseaseProfile }
  | { kind: "term"; term: string };

/** Accepts `?organ=<id>` (known structure), `?disease=<id>` (Disease Explorer entry) or `?q=<term>`; null when invalid. */
export function resolveQuery(url: string): ResolvedQuery | null {
  const params = new URL(url).searchParams;
  const organId = params.get("organ");
  if (organId) {
    const organ = getOrgan(organId);
    if (!organ) return null;
    return { kind: "organ", organId, ...medicalQueryFor(organ.id, organ.name) };
  }
  const diseaseId = params.get("disease");
  if (diseaseId) {
    const profile = getProfile(diseaseId);
    return profile ? { kind: "disease", profile } : null;
  }
  const q = params.get("q")?.trim();
  if (q && SAFE_TERM.test(q)) return { kind: "term", term: q };
  return null;
}

export function json(body: unknown, status = 200, maxAge = 0) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": maxAge > 0 ? `public, max-age=${maxAge}, stale-while-revalidate=${maxAge * 4}` : "no-store",
    },
  });
}

export function upstreamError(source: string, err: unknown) {
  const timeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
  logEvent("warn", "upstream_failed", { source, timeout, error: err instanceof Error ? err.message : String(err) });
  return json({ error: timeout ? `${source} did not respond in time.` : `${source} is unavailable right now.` }, timeout ? 504 : 502);
}

// Medical lookups call NLM services; 40 a minute per visitor keeps HUMANX well inside NLM's limits.
const perMinute = windowLimiter(60_000);
export function medicalLimit(request: Request, max = 40): Response | null {
  const wait = perMinute(clientKey(request), max);
  return wait ? json({ error: `Too many lookups in one minute. Try again in ${wait} seconds.` }, 429) : null;
}
