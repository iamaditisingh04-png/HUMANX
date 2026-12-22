/**
 * Reads a request body as text, refusing anything over `max` bytes without reading it all into memory:
 * the declared Content-Length is checked first, then the stream is cut off as soon as it passes `max`.
 * Returns null when the body is too large (callers answer 413).
 */
export async function readText(request: Request, max: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** A JSON object body of at most `max` bytes: the object, "too-large", or "invalid". */
export async function readJsonObject(request: Request, max: number): Promise<Record<string, unknown> | "too-large" | "invalid"> {
  const raw = await readText(request, max);
  if (raw === null) return "too-large";
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : "invalid";
  } catch {
    return "invalid";
  }
}
