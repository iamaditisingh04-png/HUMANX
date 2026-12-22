import { json } from "@/lib/medical/route-utils";
import { COURSE_ID, publishedCourse } from "@/lib/courses/server";
import { rpc } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { analyticsOf, assignmentStatus, courseState, type AnalyticsRow, type Assignment, type AssignmentStatus, type ProgressRow } from "@/features/courses/model";

/** GET → aggregate results for the published course. No student is identified, even anonymously. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 20);
  if ("refuse" in s) return s.refuse;
  const r = await rpc<AnalyticsRow[]>(s.sb, "course_analytics", { p_course: id });
  if ("refuse" in r) return r.refuse;
  const pub = await publishedCourse(s.sb, id);
  if (!pub) return json({ published: false });
  const rows = r.data ?? [];
  const analytics = analyticsOf(pub.course, rows);
  // Assignment progress as counts per status.
  const { data: assignments } = await s.sb.from("assignments").select("id,course_id,lesson_id,title,description,due_at,requirement,created_at").eq("course_id", id);
  const students = [...new Set(rows.filter((x) => x.kind === "enrolled").map((x) => x.student))];
  const now = Date.now();
  const statesByStudent = students.map((st) =>
    courseState(pub.course, rows.filter((x) => x.student === st && x.kind !== "enrolled" && x.lesson_id && x.block_id) as unknown as ProgressRow[]),
  );
  const assignmentCounts = ((assignments ?? []) as Assignment[]).map((a) => {
    const counts: Partial<Record<AssignmentStatus, number>> = {};
    for (const st of statesByStudent) {
      const k = assignmentStatus(a, pub.course, st, now);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    return { id: a.id, counts };
  });
  return json({ published: true, analytics, assignmentCounts });
}
