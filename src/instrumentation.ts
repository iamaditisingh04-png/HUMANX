import type { Instrumentation } from "next";

/** Runs once when a HUMANX server starts: reports configuration problems (never values). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkEnv } = await import("./lib/env");
  const { logEvent } = await import("./lib/server/log");
  const { features, problems } = checkEnv(process.env);
  logEvent("info", "config", { accounts: features.accounts, ai: features.ai, ncbiKey: features.ncbiKey });
  for (const problem of problems) logEvent("warn", "config_problem", { problem });
}

/** Server errors Next.js catches (rendering, route handlers): one structured line, no request body or cookies. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { logEvent } = await import("./lib/server/log");
  const e = err as Error & { digest?: string };
  logEvent("error", "request_error", {
    requestId: request.headers["x-request-id"] ?? null,
    method: request.method,
    path: request.path.split("?")[0],
    route: context.routePath,
    kind: context.routeType,
    digest: e?.digest ?? null,
    message: e?.message?.slice(0, 300) ?? String(err).slice(0, 300),
  });
};
