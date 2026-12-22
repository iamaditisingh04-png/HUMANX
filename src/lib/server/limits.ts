import "server-only";

/**
 * Who a request is from, for rate limits. Forwarding headers are only as trustworthy as whatever set
 * them: a client can send its own X-Forwarded-For and X-Real-IP, and Next.js keeps a client's
 * X-Forwarded-For when one is present. So:
 * - on Vercel, X-Real-IP (Vercel sets it, replacing anything the client sent);
 * - behind your own proxies, set HUMANX_TRUSTED_PROXIES to how many there are (1 for one nginx or load
 *   balancer): the address that many entries from the right of X-Forwarded-For is used;
 * - otherwise, the right-most entry. That is the real socket address when the client sent no header,
 *   but a client talking to the server directly can choose it: per-visitor limits are then advisory,
 *   and only the per-process ceilings (see the AI routes) hold. Run production behind a proxy.
 */
export function clientKey(request: Request, env: Record<string, string | undefined> = process.env): string {
  const ok = (v: string | undefined) => (v && v.length <= 64 ? v : null);
  const chain = request.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  if (env.VERCEL === "1") return ok(request.headers.get("x-real-ip")?.trim()) ?? ok(chain[0]) ?? "local";
  const hops = Number(env.HUMANX_TRUSTED_PROXIES);
  if (Number.isInteger(hops) && hops > 0) return ok(chain[chain.length - hops]) ?? ok(chain[0]) ?? "local";
  return ok(chain[chain.length - 1]) ?? "local";
}

/** A sliding one-window limiter kept in this server process. Returns seconds to wait, or 0. */
export function windowLimiter(windowMs: number, maxKeys = 5000) {
  const hits = new Map<string, number[]>();
  return (key: string, max: number): number => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
    // Forget the oldest keys rather than everyone's history at once.
    if (!hits.has(key) && hits.size >= maxKeys) hits.delete(hits.keys().next().value!);
    hits.set(key, [...recent, now]);
    return 0;
  };
}
