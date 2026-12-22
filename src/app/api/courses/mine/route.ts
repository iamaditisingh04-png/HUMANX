import { json } from "@/lib/medical/route-utils";
import { studentRequest } from "@/lib/supabase/route";
import { assignmentStatus, courseState, findLesson, lessonsOf, type Assignment, type ProgressRow } from "@/features/courses/model";
import { studentCourses } from "@/lib/courses/server";
import { readAll } from "@/lib/supabase/pages";

/** GET → your enrolled courses with progress, and your assignments with a status worked out from your records. */
export async function GET(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const { data: enrolments, error } = await s.sb.from("enrollments").select("course_id,enrolled_at").eq("user_id", s.uid);
  if (error) return json({ error: "Your courses could not be loaded." }, 502);
  const ids = (enrolments ?? []).map((e) => e.course_id);
  if (!ids.length) return json({ courses: [], assignments: [] });
  const [courses, progress, assignments] = await Promise.all([
    studentCourses(s.sb, ids),
    readAll<ProgressRow & { course_id: string }>((from, to) => s.sb.from("course_progress").select("id,course_id,lesson_id,block_id,kind,question_id,correct,at").eq("user_id", s.uid).in("course_id", ids).order("id").range(from, to), 20_000),
    s.sb.from("assignments").select("id,course_id,lesson_id,title,description,due_at,requirement,created_at").in("course_id", ids),
  ]);
  if (!courses || progress.error) return json({ error: "Your courses could not be loaded." }, 502);
  const now = Date.now();
  const out = courses.map((row) => {
    const state = courseState(row.course, progress.rows.filter((p) => p.course_id === row.id));
    return { id: row.id, course: row.course, state };
  });
  const byId = new Map(out.map((c) => [c.id, c]));
  return json({
    courses: out.map(({ id, course, state }) => ({ id, title: course.title, path: course.path, lessons: state.total, completed: state.completed, started: state.started, next: lessonsOf(course).find((l) => !state.lessons[l.id].complete && !state.lessons[l.id].locked)?.id ?? null })),
    assignments: ((assignments.data ?? []) as Assignment[])
      .filter((a) => byId.has(a.course_id))
      .map((a) => {
        const c = byId.get(a.course_id)!;
        return { ...a, courseTitle: c.course.title, lessonTitle: a.lesson_id ? (findLesson(c.course, a.lesson_id)?.title ?? null) : null, status: assignmentStatus(a, c.course, c.state, now) };
      })
      .sort((a, b) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999")),
  });
}
