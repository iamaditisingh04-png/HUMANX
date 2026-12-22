import { json } from "@/lib/medical/route-utils";
import { COURSE_ID } from "@/lib/courses/server";
import { readBody, rpc } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { readCourse } from "@/features/courses/model";

/** GET → courses you can edit, with counts. POST {institution, title} → a new draft you own. */
export async function GET(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const r = await rpc<unknown[]>(s.sb, "my_courses", {});
  return "refuse" in r ? r.refuse : json({ courses: r.data ?? [] });
}

export async function POST(request: Request) {
  const s = await studentRequest(request, 10);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request);
  if (!b || typeof b.institution !== "string" || !COURSE_ID.test(b.institution)) return json({ error: "Choose an institution." }, 400);
  const course = readCourse({ title: b.title });
  if (course.title.length < 3) return json({ error: "Give the course a title (3 to 100 characters)." }, 400);
  const r = await rpc<string>(s.sb, "create_course", { p_institution: b.institution, p_draft: course });
  return "refuse" in r ? r.refuse : json({ id: r.data });
}
