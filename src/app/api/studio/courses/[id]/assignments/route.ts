import { json } from "@/lib/medical/route-utils";
import { COURSE_ID, ITEM_ID, publishedCourse } from "@/lib/courses/server";
import { readBody, UUID } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { findLesson, text } from "@/features/courses/model";

type Ctx = { params: Promise<{ id: string }> };
const COLUMNS = "id,course_id,lesson_id,title,description,due_at,requirement,created_at";

export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const { data, error } = await s.sb.from("assignments").select(COLUMNS).eq("course_id", id).order("created_at", { ascending: false });
  return error ? json({ error: "Assignments could not be loaded." }, 502) : json({ assignments: data });
}

/** POST {title, description, lesson, due, requirement} → assigns to everyone enrolled. Row Level Security checks you can edit the course. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 20);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request);
  const title = text(b?.title, 100);
  if (title.length < 3) return json({ error: "Give the assignment a title (3 to 100 characters)." }, 400);
  const pub = await publishedCourse(s.sb, id);
  if (!pub) return json({ error: "Publish the course before assigning it." }, 400);
  const lesson = typeof b?.lesson === "string" && b.lesson ? b.lesson : null;
  if (lesson && (!ITEM_ID.test(lesson) || !findLesson(pub.course, lesson))) return json({ error: "Pick a lesson from the published course." }, 400);
  let due: string | null = null;
  if (typeof b?.due === "string" && b.due) {
    const t = Date.parse(b.due);
    if (!Number.isFinite(t) || t < Date.now() - 86_400_000 || t > Date.now() + 366 * 86_400_000) return json({ error: "Pick a due date within the next year." }, 400);
    due = new Date(t).toISOString();
  }
  const { data, error } = await s.sb
    .from("assignments")
    .insert({ course_id: id, lesson_id: lesson, title, description: text(b?.description, 600), due_at: due, requirement: b?.requirement === "pass" ? "pass" : "complete", created_by: s.uid })
    .select(COLUMNS)
    .single();
  return error ? json({ error: "Only people who can edit this course can assign it." }, 403) : json({ assignment: data });
}

export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const assignment = new URL(request.url).searchParams.get("assignment") ?? "";
  if (!COURSE_ID.test(id) || !UUID.test(assignment)) return json({ error: "Unknown assignment." }, 404);
  const s = await studentRequest(request, 20);
  if ("refuse" in s) return s.refuse;
  const { error, count } = await s.sb.from("assignments").delete({ count: "exact" }).eq("id", assignment).eq("course_id", id);
  return error || !count ? json({ error: "That assignment could not be removed." }, 403) : json({ ok: true });
}
