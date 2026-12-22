import { json } from "@/lib/medical/route-utils";
import { COURSE_ID, ITEM_ID } from "@/lib/courses/server";
import { readBody, rpc } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";

/** POST {lesson, hours} → a classroom session for one lesson of a published course; you are its host. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 10);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request);
  const hours = Number(b?.hours ?? 1);
  if (typeof b?.lesson !== "string" || !ITEM_ID.test(b.lesson)) return json({ error: "Pick a lesson." }, 400);
  if (!Number.isInteger(hours) || hours < 1 || hours > 8) return json({ error: "A session lasts 1 to 8 hours." }, 400);
  const r = await rpc<{ id: string; code: string }[]>(s.sb, "create_course_room", { p_course: id, p_lesson: b.lesson, p_hours: hours });
  return "refuse" in r ? r.refuse : json({ room: r.data[0] });
}
