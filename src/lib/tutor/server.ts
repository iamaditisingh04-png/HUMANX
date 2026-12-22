import "server-only";
import { readJsonObject } from "@/lib/server/body";
import { logEvent } from "@/lib/server/log";
import Anthropic from "@anthropic-ai/sdk";
import { json } from "@/lib/medical/route-utils";
import { clientKey, windowLimiter } from "@/lib/server/limits";

/**
 * Shared plumbing for the AI routes. The key is read here, on the server, and never leaves it.
 * Without ANTHROPIC_API_KEY every AI route answers 503 and the interface uses its labelled demo.
 */
export const MODEL = "claude-opus-5-5";
export const BETAS = ["server-side-fallback-2026-07-01"];
export const aiReady = () => Boolean(process.env.ANTHROPIC_API_KEY);

let client: Anthropic | null = null;
export const anthropic = () => (client ??= new Anthropic({ timeout: 60_000, maxRetries: 1 }));

// Limits kept in memory: per visitor, and a ceiling for the whole server process, so neither one
// person nor many addresses together can run up unbounded AI spend. (Several server instances each
// keep their own count; set a spending limit with the AI provider as the final backstop.)
const MAX_PER_VISITOR = 12;
const MAX_PER_PROCESS = 240;
const perMinute = windowLimiter(60_000);
function limited(visitor: string): number {
  return perMinute(`v:${visitor}`, MAX_PER_VISITOR) || perMinute("all", MAX_PER_PROCESS);
}

const MAX_BODY = 24_000;

/** Checks every AI request: configured, same site, small enough, valid JSON, within the limit. */
export async function readRequest(request: Request): Promise<{ body: Record<string, unknown> } | { refuse: Response }> {
  const refuse = (error: string, status: number) => ({ refuse: json({ error }, status) });
  if (!aiReady()) return refuse("No AI backend is configured.", 503);
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (!URL.canParse(origin) || new URL(origin).host !== host) return refuse("This request did not come from HUMANX.", 403);
  }
  const body = await readJsonObject(request, MAX_BODY);
  if (body === "too-large") return refuse("That is too much text for one request.", 413);
  if (body === "invalid") return refuse("The request could not be read.", 400);
  const wait = limited(clientKey(request));
  if (wait) return refuse(`That's a lot of questions in one minute. Try again in ${wait} seconds.`, 429);
  return { body: body as Record<string, unknown> };
}

/** A message a student can act on. Details go to the server log only. */
export function describeError(err: unknown): { error: string; status: number } {
  if (err instanceof Anthropic.APIConnectionTimeoutError) return { error: "The AI service took too long to answer.", status: 504 };
  if (err instanceof Anthropic.RateLimitError) return { error: "The AI service is busy. Try again in a moment.", status: 429 };
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    logEvent("error", "ai_credentials_rejected");
    return { error: "The AI backend is not set up correctly.", status: 503 };
  }
  if (err instanceof Anthropic.APIConnectionError) return { error: "The AI service could not be reached.", status: 502 };
  if (err instanceof Anthropic.APIError) {
    logEvent("error", "ai_api_error", { status: err.status, error: err.message });
    return { error: "The AI service returned an error.", status: 502 };
  }
  logEvent("error", "ai_request_failed", { error: err instanceof Error ? err.message : String(err) });
  return { error: "The AI tutor could not finish this answer.", status: 502 };
}

/** One structured (JSON schema) reply, for quizzes and summaries. Throws on refusal or truncation. */
export async function structured<T>(system: string, prompt: string, schema: Record<string, unknown>, signal: AbortSignal): Promise<T> {
  const res = await anthropic().beta.messages.create(
    {
      model: MODEL,
      max_tokens: 12_000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      system,
      messages: [{ role: "user", content: prompt }],
    },
    { signal },
  );
  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") throw new Error(`stopped: ${res.stop_reason}`);
  return JSON.parse(res.content.map((b) => (b.type === "text" ? b.text : "")).join("")) as T;
}
