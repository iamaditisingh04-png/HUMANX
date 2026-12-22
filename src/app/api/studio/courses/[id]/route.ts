import { json } from "@/lib/medical/route-utils";
import { COURSE_ID, editorCourse } from "@/lib/courses/server";
import { readBody, rpc, rpcError } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { publishProblems, readCourse } from "@/features/courses/model";
import { verifyReadingLists } from "@/lib/research/courseRefs";

type Ctx = { params: Promise<{ id: string }> };

/** GET → the draft and its publishing state (editors only). */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 60);
  if ("refuse" in s) return s.refuse;
  const e = await editorCourse(s.sb, id);
  if ("error" in e) return rpcError(e.error!);
  const { data: meta } = await s.sb.from("courses").select("status,published_at,updated_at,owner_id").eq("id", id).maybeSingle();
  return json({ ...e, status: meta?.status ?? "draft", publishedAt: meta?.published_at ?? null, updatedAt: meta?.updated_at ?? null, mine: meta?.owner_id === s.uid, problems: publishProblems(e.course) });
}

/** PUT {version, course, access} → saves the draft. Everything is validated against HUMANX content first. */
export async function PUT(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 40);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request, 400_000);
  if (!b || !Number.isInteger(b.version)) return json({ error: "The course could not be read." }, 400);
  const course = readCourse(b.course);
  const access = b.access === "code" ? "code" : "open";
  const r = await rpc<number>(s.sb, "save_course_draft", { p_course: id, p_version: b.version, p_draft: course, p_access: access });
  return "refuse" in r ? r.refuse : json({ version: r.data, course, problems: publishProblems(course) });
}

/** POST {action: publish|unpublish|delete, version} */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!COURSE_ID.test(id)) return json({ error: "Unknown course." }, 404);
  const s = await studentRequest(request, 20);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request);
  if (b?.action === "publish") {
    // What gets published is the stored draft, checked here again, not anything the browser sends.
    const e = await editorCourse(s.sb, id);
    if ("error" in e) return rpcError(e.error!);
    if (e.version !== b.version) return json({ error: "Save your latest changes before publishing.", stale: true }, 409);
    const problems = publishProblems(e.course);
    if (problems.length) return json({ error: "The course is not ready to publish.", problems }, 400);
    // Reading lists: every paper is looked up at its source again, and its details refreshed from there.
    const checked = await verifyReadingLists(readCourse(e.course));
    if ("unreachable" in checked) return json({ error: "The research sources could not be reached to check this course's reading lists. Try publishing again in a moment." }, 503);
    if (checked.problems.length) return json({ error: "The course is not ready to publish.", problems: checked.problems }, 400);
    // The stored draft may predate a content change; publish the re-validated version.
    const saved = await rpc<number>(s.sb, "save_course_draft", { p_course: id, p_version: e.version, p_draft: checked.course, p_access: e.access });
    if ("refuse" in saved) return saved.refuse;
    const r = await rpc(s.sb, "publish_course", { p_course: id, p_version: saved.data, p_publish: true });
    return "refuse" in r ? r.refuse : json({ ok: true, version: saved.data });
  }
  if (b?.action === "unpublish" || b?.action === "delete") {
    const r = await rpc(s.sb, b.action === "delete" ? "delete_course" : "publish_course", b.action === "delete" ? { p_course: id } : { p_course: id, p_version: 0, p_publish: false });
    return "refuse" in r ? r.refuse : json({ ok: true });
  }
  return json({ error: "Unknown request." }, 400);
}
