import { json } from "@/lib/medical/route-utils";
import { COURSE_ID, ITEM_ID, publishedCourse } from "@/lib/courses/server";
import { readBody, rpc } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { readAll } from "@/lib/supabase/pages";

type Ctx = { params: Promise<{ id: string }> };

/** GET → the published course, whether you are enrolled, your own progress and your assignments in it. */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 60);
  if ("refuse" in s) return s.refuse;
  const pub = await publishedCourse(s.sb, id);
  if (!pub) return json({ error: "This course is not available." }, 404);
  const { data: enrolment } = await s.sb.from("enrollments").select("enrolled_at").eq("course_id", id).eq("user_id", s.uid).maybeSingle();
  if (!enrolment) return json({ course: pub.course, access: pub.access, full: pub.full, enrolled: false, progress: [], assignments: [] });
  const [progress, assignments] = await Promise.all([
    readAll((from, to) => s.sb.from("course_progress").select("id,lesson_id,block_id,kind,question_id,correct,at").eq("course_id", id).eq("user_id", s.uid).order("id").range(from, to), 20_000),
    s.sb.from("assignments").select("id,course_id,lesson_id,title,description,due_at,requirement,created_at").eq("course_id", id),
  ]);
  if (progress.error || assignments.error) return json({ error: "Your progress in this course could not be loaded." }, 502);
  return json({ course: pub.course, access: pub.access, full: pub.full, enrolled: true, progress: progress.rows, assignments: assignments.data ?? [] });
}

/**
 * POST {action: "enroll", code?} | {action: "unenroll"} | {action: "progress", lesson, block, question?, given?}
 * Progress is checked against the published course and answers are graded by the database.
 */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 90);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request);
  if (b?.action === "enroll") {
    const r = await rpc(s.sb, "enroll", { p_course: id, p_code: typeof b.code === "string" ? b.code.replace(/[\s-]/g, "").toUpperCase().slice(0, 8) : null });
    return "refuse" in r ? r.refuse : json({ ok: true });
  }
  if (b?.action === "unenroll") {
    const r = await rpc(s.sb, "unenroll", { p_course: id });
    return "refuse" in r ? r.refuse : json({ ok: true });
  }
  if (b?.action === "progress") {
    const { lesson, block, question, given } = b;
    if (typeof lesson !== "string" || !ITEM_ID.test(lesson) || typeof block !== "string" || !ITEM_ID.test(block)) return json({ error: "Unknown part of the course." }, 400);
    if (question !== undefined && (typeof question !== "string" || !ITEM_ID.test(question) || typeof given !== "string" || given.length > 200)) return json({ error: "Unknown answer." }, 400);
    const r = await rpc<boolean | null>(s.sb, "record_course_progress", { p_course: id, p_lesson: lesson, p_block: block, p_question: question ?? null, p_given: question ? given : null });
    if ("refuse" in r) return r.refuse;
    // The explanation is released only once the question is answered right or out of attempts.
    const feedback = question ? await s.sb.rpc("course_feedback", { p_course: id, p_block: block, p_question: question }) : null;
    return json({ correct: r.data, explain: typeof feedback?.data === "string" ? feedback.data : null });
  }
  return json({ error: "Unknown request." }, 400);
}
