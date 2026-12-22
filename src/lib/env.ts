/**
 * Checks HUMANX's environment variables at server start and says what is wrong in words, without ever
 * printing a value. Every variable is optional: missing ones switch a feature off, they never break it.
 *
 * Public (sent to browsers, by design): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 *   (or the older NEXT_PUBLIC_SUPABASE_ANON_KEY). Both are meant to be public; Row Level Security protects data.
 * Server only: ANTHROPIC_API_KEY (AI tutor and research assistant), NCBI_API_KEY (higher NCBI rate limit).
 * Never used, and must never be added: a Supabase service-role / secret key.
 */
export interface EnvCheck {
  features: { accounts: boolean; ai: boolean; ncbiKey: boolean };
  problems: string[];
}

type Env = Record<string, string | undefined>;

export function checkEnv(env: Env): EnvCheck {
  const problems: string[] = [];
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = (env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const urlOk = /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/.test(url);
  if (url && !urlOk) problems.push("NEXT_PUBLIC_SUPABASE_URL should look like https://<project>.supabase.co (no path or trailing slash). Accounts stay off.");
  if (url && !key) problems.push("NEXT_PUBLIC_SUPABASE_URL is set but NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not. Accounts stay off.");
  if (!url && key) problems.push("A Supabase key is set but NEXT_PUBLIC_SUPABASE_URL is not. Accounts stay off.");
  if (key && key.length <= 20) problems.push("The Supabase publishable key looks too short. Copy it again from Project Settings → API.");
  if (key.startsWith("sb_secret_") || /service_role/.test(decodeRole(key)))
    problems.push("The public Supabase key is a SECRET (service-role) key. Remove it now and rotate it in Supabase: it would be sent to every browser.");
  for (const name of Object.keys(env))
    if (/^NEXT_PUBLIC_.*(SECRET|SERVICE|ANTHROPIC|PRIVATE)/i.test(name)) problems.push(`${name} would be sent to every browser. Server secrets must not start with NEXT_PUBLIC_.`);
  if (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY) problems.push("A Supabase service-role/secret key is set. HUMANX never uses one; remove it from this server's environment.");
  const ai = env.ANTHROPIC_API_KEY?.trim() ?? "";
  if (ai && !ai.startsWith("sk-ant-")) problems.push("ANTHROPIC_API_KEY does not look like an Anthropic key (it should start with sk-ant-). The AI tutor will answer 503.");
  const ncbi = env.NCBI_API_KEY?.trim() ?? "";
  if (ncbi && !/^[0-9a-f]{36}$/i.test(ncbi)) problems.push("NCBI_API_KEY does not look like an NCBI key (36 hexadecimal characters). Requests use the lower anonymous limit.");
  return { features: { accounts: urlOk && key.length > 20, ai: ai.startsWith("sk-ant-"), ncbiKey: !!ncbi }, problems };
}

/** The role claim of a legacy JWT-style Supabase key, or "" (keys are not secrets to decode, only to classify). */
function decodeRole(key: string): string {
  const part = key.split(".")[1];
  if (!part) return "";
  try {
    return String((JSON.parse(Buffer.from(part, "base64url").toString()) as { role?: unknown }).role ?? "");
  } catch {
    return "";
  }
}
