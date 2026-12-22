import { json } from "@/lib/medical/route-utils";
import { UUID } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { buildRecap, type RoomEventRow } from "@/features/classroom/model";

/** GET → the session recap, from what was recorded only. Your own answers are shown only to you. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "Unknown session." }, 404);
  const s = await studentRequest(request, 20);
  if ("refuse" in s) return s.refuse;
  const [room, events, checks, questions] = await Promise.all([
    s.sb.from("rooms").select("title,topic,objectives,status").eq("id", id).maybeSingle(),
    s.sb.from("room_events").select("at,actor,kind,data").eq("room_id", id).order("id").limit(2000),
    s.sb.from("room_checks").select("id,question_id,closes_at,closed_at").eq("room_id", id).order("opened_at"),
    s.sb.from("room_chat").select("body,answered").eq("room_id", id).eq("kind", "question").order("id"),
  ]);
  if (!room.data) return json({ error: "You are not in this session." }, 404);
  if (events.error || checks.error || questions.error) return json({ error: "The recap could not be built." }, 502);
  const now = Date.now();
  const closed = (checks.data ?? []).filter((c) => c.closed_at || Date.parse(c.closes_at) <= now);
  const totals = await Promise.all(closed.map(async (c) => ({ id: c.id, rows: (await s.sb.rpc("check_totals", { p_check: c.id })).data ?? [] })));
  const mine = closed.length ? ((await s.sb.from("room_answers").select("check_id,given").in("check_id", closed.map((c) => c.id))).data ?? []) : [];
  const recap = buildRecap({
    events: (events.data ?? []) as RoomEventRow[],
    checks: closed.map((c) => ({ id: c.id, question_id: c.question_id, closed: true, totals: totals.find((t) => t.id === c.id)?.rows ?? [] })),
    mine: Object.fromEntries(mine.map((a) => [a.check_id, a.given])),
    questions: questions.data ?? [],
  });
  return json({ room: room.data, recap });
}
