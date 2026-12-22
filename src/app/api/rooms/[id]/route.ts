import { json } from "@/lib/medical/route-utils";
import { readBody, rpc, UUID } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { publishedCourse } from "@/lib/courses/server";
import { findLesson, type Lesson } from "@/features/courses/model";
import { checkQuestion, readGiven, readPatch, readState } from "@/features/classroom/model";

/**
 * GET  → everything a member needs to show the session (also used to resync after reconnecting).
 * POST {type, …} → one change. The route checks the input against HUMANX content; the database
 * function checks the caller's role, the room's status and the state version.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "Unknown session." }, 404);
  const s = await studentRequest(request, 60);
  if ("refuse" in s) return s.refuse;
  const [room, members, state, chat, checks] = await Promise.all([
    s.sb.from("rooms").select("id,code,title,topic,objectives,status,expires_at,created_at,host_id").eq("id", id).maybeSingle(),
    s.sb.from("room_members").select("user_id,display_name,avatar,role,muted,removed,joined_at,left_at").eq("room_id", id).order("joined_at"),
    s.sb.from("room_state").select("version,state,updated_at").eq("room_id", id).maybeSingle(),
    s.sb.from("room_chat").select("id,user_id,kind,body,at,answered").eq("room_id", id).order("id", { ascending: false }).limit(100),
    s.sb.from("room_checks").select("id,question_id,opened_at,closes_at,closed_at").eq("room_id", id).order("opened_at", { ascending: false }).limit(20),
  ]);
  if (room.error || members.error || state.error || chat.error || checks.error) return json({ error: "The session could not be loaded." }, 502);
  // Row Level Security returns nothing to non-members.
  if (!room.data || !state.data) return json({ error: "You are not in this session." }, 404);
  const me = members.data.find((m) => m.user_id === s.uid);
  if (!me || me.removed) return json({ error: "You were removed from this session." }, 403);
  const ids = checks.data.map((c) => c.id);
  const answers = ids.length ? await s.sb.from("room_answers").select("check_id,given").in("check_id", ids) : { data: [] };
  // A session started from a course (Phase 10). Without that migration the columns do not exist: no lesson.
  const link = await s.sb.from("rooms").select("course_id,lesson_id").eq("id", id).maybeSingle();
  let lesson: { courseId: string; courseTitle: string; lesson: Lesson } | null = null;
  if (!link.error && link.data?.course_id && link.data.lesson_id) {
    const pub = await publishedCourse(s.sb, link.data.course_id);
    const l = pub ? findLesson(pub.course, link.data.lesson_id) : null;
    if (pub && l) lesson = { courseId: link.data.course_id, courseTitle: pub.course.title, lesson: l };
  }
  return json({
    lesson,
    room: room.data,
    me: { userId: s.uid, role: me.role, muted: me.muted, left: !!me.left_at },
    members: members.data.filter((m) => !m.removed),
    state: { version: state.data.version, state: readState(state.data.state), updatedAt: state.data.updated_at },
    chat: chat.data.reverse(),
    checks: checks.data,
    myAnswers: Object.fromEntries((answers.data ?? []).map((a) => [a.check_id, a.given])),
  });
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "Unknown session." }, 404);
  const s = await studentRequest(request, 120);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request, 12_000);
  if (!b) return json({ error: "The request could not be read." }, 400);
  const user = typeof b.user === "string" && UUID.test(b.user) ? b.user : null;

  switch (b.type) {
    case "state": {
      const patch = readPatch(b.patch);
      if ("error" in patch) return json({ error: patch.error }, 400);
      if (!Number.isInteger(b.version)) return json({ error: "Missing version." }, 400);
      const r = await rpc<number>(s.sb, "update_room_state", { p_room: id, p_version: b.version, p_patch: patch });
      return "refuse" in r ? r.refuse : json({ version: r.data });
    }
    case "leave":
    case "end": {
      const r = await rpc(s.sb, b.type === "leave" ? "leave_room" : "end_room", { p_room: id });
      return "refuse" in r ? r.refuse : json({ ok: true });
    }
    case "role": {
      if (!user || !["host", "presenter", "participant"].includes(b.role as string)) return json({ error: "Bad role change." }, 400);
      const r = await rpc(s.sb, "set_member_role", { p_room: id, p_user: user, p_role: b.role });
      return "refuse" in r ? r.refuse : json({ ok: true });
    }
    case "moderate": {
      if (!user || !["mute", "unmute", "remove"].includes(b.action as string)) return json({ error: "Bad action." }, 400);
      const r = await rpc(s.sb, "moderate_member", { p_room: id, p_user: user, p_action: b.action });
      return "refuse" in r ? r.refuse : json({ ok: true });
    }
    case "message": {
      const body = typeof b.body === "string" ? b.body.trim() : "";
      if (!body || body.length > 500 || (b.kind !== "chat" && b.kind !== "question")) return json({ error: "Messages are 1 to 500 characters." }, 400);
      const r = await rpc<number>(s.sb, "post_message", { p_room: id, p_kind: b.kind, p_body: body });
      return "refuse" in r ? r.refuse : json({ id: r.data });
    }
    case "moderateMessage": {
      if (!Number.isInteger(b.message) || (b.action !== "hide" && b.action !== "answered")) return json({ error: "Bad action." }, 400);
      const r = await rpc(s.sb, "moderate_message", { p_room: id, p_message: b.message, p_action: b.action });
      return "refuse" in r ? r.refuse : json({ ok: true });
    }
    case "openCheck": {
      const seconds = Number(b.seconds ?? 60);
      if (!checkQuestion(b.question)) return json({ error: "Pick a multiple-choice or true/false question from the Arena bank." }, 400);
      const r = await rpc<string>(s.sb, "open_check", { p_room: id, p_question: b.question, p_seconds: seconds });
      return "refuse" in r ? r.refuse : json({ id: r.data });
    }
    case "closeCheck": {
      if (typeof b.check !== "string" || !UUID.test(b.check)) return json({ error: "Unknown check." }, 400);
      const r = await rpc(s.sb, "close_check", { p_room: id, p_check: b.check });
      return "refuse" in r ? r.refuse : json({ ok: true });
    }
    case "answer": {
      if (typeof b.check !== "string" || !UUID.test(b.check)) return json({ error: "Unknown check." }, 400);
      const { data: check } = await s.sb.from("room_checks").select("question_id,room_id").eq("id", b.check).maybeSingle();
      if (!check || check.room_id !== id) return json({ error: "Unknown check." }, 404);
      const given = readGiven(check.question_id, b.given);
      if (!given) return json({ error: "That is not one of the answers." }, 400);
      const r = await rpc(s.sb, "answer_check", { p_check: b.check, p_given: given });
      return "refuse" in r ? r.refuse : json({ ok: true });
    }
    default:
      return json({ error: "Unknown request." }, 400);
  }
}
