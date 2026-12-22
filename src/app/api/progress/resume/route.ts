import { json } from "@/lib/medical/route-utils";
import { readJsonObject } from "@/lib/server/body";
import { studentRequest } from "@/lib/supabase/route";
import { readResume } from "@/features/progress/resume";

/** Where to pick up unfinished activities. GET → { points }, PUT { activity, state } → saves, DELETE ?activity= → removes. */
export async function GET(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const { data, error } = await s.sb.from("resume_points").select("activity,state,updated_at");
  if (error) return json({ error: "Could not load where you left off." }, 502);
  const points = (data ?? []).flatMap((r) => readResume(r.activity, r.state) ?? []);
  return json({ points });
}

export async function PUT(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const read = await readJsonObject(request, 4096);
  if (read === "too-large") return json({ error: "Too much at once." }, 413);
  const body = read === "invalid" ? null : (read as { activity?: unknown; state?: unknown });
  const point = readResume(body?.activity, body?.state);
  if (!point) return json({ error: "That is not something HUMANX can resume." }, 400);
  const { error } = await s.sb.from("resume_points").upsert({ user_id: s.uid, activity: point.activity, state: point.state, updated_at: new Date().toISOString() });
  if (error) return json({ error: "Could not save where you left off." }, 502);
  return json({ ok: true });
}

export async function DELETE(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const activity = new URL(request.url).searchParams.get("activity");
  if (activity !== "tour" && activity !== "path") return json({ error: "Unknown activity." }, 400);
  const { error } = await s.sb.from("resume_points").delete().eq("activity", activity);
  if (error) return json({ error: "Could not clear it." }, 502);
  return json({ ok: true });
}
