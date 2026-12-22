import { json } from "@/lib/medical/route-utils";
import { studentRequest } from "@/lib/supabase/route";
import { courseMinutes, lessonsOf } from "@/features/courses/model";
import { studentCourses } from "@/lib/courses/server";

/** GET → published courses (only published ones are readable), with your enrolment state. */
export async function GET(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const [courses, mine] = await Promise.all([studentCourses(s.sb), s.sb.from("enrollments").select("course_id").eq("user_id", s.uid)]);
  if (!courses || mine.error) return json({ error: "Courses could not be loaded." }, 502);
  const enrolled = new Set((mine.data ?? []).map((e) => e.course_id));
  return json({
    courses: courses.map(({ id, course: c, access, publishedAt }) => ({ id, title: c.title, summary: c.summary, objectives: c.objectives, systems: c.systems, path: c.path, lessons: lessonsOf(c).length, minutes: courseMinutes(c), access, publishedAt, enrolled: enrolled.has(id) })),
  });
}
