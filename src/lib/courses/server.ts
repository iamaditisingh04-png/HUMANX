import type { SupabaseClient } from "@supabase/supabase-js";
import { logEvent } from "@/lib/server/log";
import { readCourse, type Course } from "@/features/courses/model";

export const COURSE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ITEM_ID = /^[a-z0-9-]{4,36}$/;

export interface StudentCourse {
  id: string;
  course: Course;
  access: "open" | "code";
  publishedAt: string;
  /** False for a code-only course the student has not enrolled in: lessons are listed without content. */
  full: boolean;
}
type StudentRow = { id: string; doc: unknown; access: "open" | "code"; published_at: string; full_content: boolean };

/**
 * Published courses as the signed-in student may see them, from the database's student_courses():
 * custom questions arrive without answers or explanations (the database grades and explains them).
 * `ids` limits the list; without it, the catalogue (newest 200).
 */
export async function studentCourses(sb: SupabaseClient, ids?: string[]): Promise<StudentCourse[] | null> {
  const { data, error } = await sb.rpc("student_courses", { p_ids: ids ?? null });
  if (error) {
    logEvent("error", "courses_read_failed", { code: error.code, error: error.message });
    return null;
  }
  return (data as StudentRow[]).map((r) => ({ id: r.id, course: readCourse(r.doc, "hidden"), access: r.access, publishedAt: r.published_at, full: r.full_content }));
}

/** One published course for a student, or null when it is not published (or could not be read). */
export async function publishedCourse(sb: SupabaseClient, id: string): Promise<StudentCourse | null> {
  return (await studentCourses(sb, [id]))?.[0] ?? null;
}

/** The draft, for people allowed to edit it (the database function checks that). */
export async function editorCourse(sb: SupabaseClient, id: string) {
  const { data, error } = await sb.rpc("course_editor_view", { p_course: id });
  if (error) return { error };
  const row = (data as { draft: unknown; draft_version: number; enroll_code: string | null; access: "open" | "code" }[])[0];
  if (!row) return { error: { message: "Unknown course.", code: "P0001" } };
  return { course: readCourse(row.draft), version: row.draft_version, code: row.enroll_code, access: row.access };
}
