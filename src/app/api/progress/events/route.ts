import { json } from "@/lib/medical/route-utils";
import { readText } from "@/lib/server/body";
import { logEvent } from "@/lib/server/log";
import { studentRequest } from "@/lib/supabase/route";
import { readAll } from "@/lib/supabase/pages";
import { fromRow, toRow, validateEvent, type EventRow, type LearningEvent } from "@/features/progress/events";

/**
 * The signed-in student's learning events.
 * GET  → { events } (their own only: Row Level Security).
 * POST { events: [...] } → { saved, refused } — each event is checked against HUMANX's own content;
 *      an id already stored is skipped, so retries never double-count.
 */
const MAX_BATCH = 100;
const MAX_BODY = 60_000;
const READ_LIMIT = 20_000;

export async function GET(request: Request) {
  const s = await studentRequest(request, 20);
  if ("refuse" in s) return s.refuse;
  // Newest first, page by page (the API returns at most 1000 rows per request).
  const { rows, error, truncated } = await readAll<EventRow>((from, to) => s.sb.from("learning_events").select("id,kind,ref,topic,system,correct,score,world,at").order("at", { ascending: false }).order("id").range(from, to), READ_LIMIT);
  if (error) {
    logEvent("error", "progress_read_failed", { error });
    return json({ error: "Your progress could not be loaded. Try again shortly." }, 502);
  }
  const events = rows.flatMap((r) => fromRow(r) ?? []).reverse();
  return json({ events, truncated });
}

export async function POST(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const raw = await readText(request, MAX_BODY);
  if (raw === null) return json({ error: "Too much at once." }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "The request could not be read." }, 400);
  }
  const list = (body as { events?: unknown })?.events;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_BATCH) return json({ error: `Send between 1 and ${MAX_BATCH} events.` }, 400);
  const now = Date.now();
  const ok: LearningEvent[] = [];
  const refused: { id: unknown; error: string }[] = [];
  for (const item of list) {
    const v = validateEvent(item, now);
    if ("error" in v) refused.push({ id: (item as { id?: unknown })?.id, error: v.error });
    else ok.push(v);
  }
  if (ok.length) {
    const rows = ok.map((e) => ({ ...toRow(e), user_id: s.uid }));
    const { error } = await s.sb.from("learning_events").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) {
      logEvent("error", "progress_save_failed", { error: error.message, code: error.code });
      const full = error.message.includes("daily event limit");
      return json({ error: full ? "Today's progress limit is reached; it resets tomorrow." : "Your progress could not be saved. It is kept on this device and will be sent again." }, full ? 429 : 502);
    }
  }
  // Refused events are bad data, not a network problem: the browser drops them instead of retrying.
  return json({ saved: ok.map((e) => e.id), refused });
}
