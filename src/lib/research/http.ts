import "server-only";
import { logEvent } from "@/lib/server/log";
import { clientKey, windowLimiter } from "@/lib/server/limits";

/**
 * Outgoing requests to research providers: a time limit on every call, an in-memory cache, and
 * NCBI's published rate limit (3 requests a second, 10 with an API key) kept across all visitors.
 * Incoming requests are limited per visitor so one person cannot exhaust the providers' limits.
 */

const TIMEOUT_MS = 9000;
const RETRY_MS = 600;
const MAX_ENTRIES = 600;
const cache = new Map<string, { at: number; ttl: number; value: Promise<unknown> }>();

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

// NCBI: requests are spaced out, one queue for the whole server process.
let ncbiNext = 0;
async function ncbiTurn() {
  const gap = process.env.NCBI_API_KEY ? 110 : 350;
  const now = Date.now();
  const at = Math.max(now, ncbiNext);
  ncbiNext = at + gap;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

export class UpstreamError extends Error {
  readonly provider: string;
  readonly reason: "timeout" | "status" | "network" | "format";
  constructor(provider: string, reason: UpstreamError["reason"], detail: string) {
    super(`${provider}: ${detail}`);
    this.provider = provider;
    this.reason = reason;
  }
}

/** A GET with a time limit, cached for `ttl`. A failed request is not cached. */
export function cachedGet<T>(provider: string, url: string, ttl: number, as: "json" | "text" = "json"): Promise<T> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.value as Promise<T>;
  const value = (async () => {
    // One retry, after a short pause, for a dropped connection or a 429/5xx: these GETs are idempotent.
    // A timeout is not retried (the student has already waited 9 s), nor is any other status.
    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, RETRY_MS));
      if (url.includes("ncbi.nlm.nih.gov")) await ncbiTurn();
      try {
        res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: as === "json" ? "application/json" : "application/xml, text/xml" }, cache: "no-store" });
      } catch (err) {
        const timeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
        if (timeout || attempt) throw new UpstreamError(provider, timeout ? "timeout" : "network", err instanceof Error ? err.message : String(err));
        continue;
      }
      if (res.ok || !(res.status === 429 || res.status >= 500) || attempt) break;
    }
    if (!res!.ok) throw new UpstreamError(provider, "status", `responded ${res!.status}`);
    res = res!;
    try {
      return (as === "json" ? await res.json() : await res.text()) as T;
    } catch {
      throw new UpstreamError(provider, "format", "unreadable response");
    }
  })();
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(url, { at: Date.now(), ttl, value });
  value.catch(() => cache.delete(url));
  return value;
}

/** What a student is told when a provider fails. Details go to the server log. */
export function upstreamMessage(err: unknown, provider: string): string {
  if (err instanceof UpstreamError) {
    logEvent("warn", "upstream_failed", { source: err.provider, reason: err.reason, error: err.message });
    return err.reason === "timeout" ? `${provider} did not respond in time.` : `${provider} is unavailable right now.`;
  }
  logEvent("warn", "upstream_unreadable", { source: provider, error: err instanceof Error ? err.message : String(err) });
  return `${provider} returned something HUMANX could not read.`;
}

// Per visitor, in memory: bounds what one server process sends upstream.
const perVisitor = windowLimiter(MINUTE);
export const visitorLimit = (request: Request, max: number): number => perVisitor(`${clientKey(request)}|${max}`, max);

export function ncbiParams(extra: Record<string, string>): string {
  const p = new URLSearchParams({ tool: "humanx", ...extra });
  if (process.env.NCBI_API_KEY) p.set("api_key", process.env.NCBI_API_KEY);
  return p.toString();
}
