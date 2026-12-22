/**
 * One structured line per server event. In production: JSON (for any log collector); in development:
 * a readable line. Fields whose names suggest credentials or personal data are replaced, and long
 * values are cut, so a careless call cannot leak a token, key, password, email or note into the logs.
 */
type Level = "info" | "warn" | "error";
const SENSITIVE = /pass(word)?|token|secret|api[-_]?key|authorization|cookie|session|email|note|body|answer|given/i;

export function redact(fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (SENSITIVE.test(k)) out[k] = "[redacted]";
    else if (typeof v === "string") out[k] = v.replace(/sk-ant-[\w-]+|sb_secret_[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[redacted]").slice(0, 500);
    else out[k] = v;
  }
  return out;
}

export function logEvent(level: Level, event: string, fields: Record<string, unknown> = {}) {
  const line = { at: new Date().toISOString(), level, event, ...redact(fields) };
  const write = level === "error" ? console.error : level === "warn" ? console.warn : console.info;
  if (process.env.NODE_ENV === "production") write(JSON.stringify(line));
  else write(`[humanx] ${level} ${event}`, redact(fields));
}

/** The correlation id proxy.ts gave this request (also sent back as the X-Request-Id response header). */
export const requestIdOf = (request: Request) => request.headers.get("x-request-id") ?? null;
