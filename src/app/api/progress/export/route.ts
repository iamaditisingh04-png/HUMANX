import { json } from "@/lib/medical/route-utils";
import { logEvent } from "@/lib/server/log";
import { readAll } from "@/lib/supabase/pages";
import { studentRequest } from "@/lib/supabase/route";

/**
 * Everything HUMANX stores about the signed-in student, as one JSON file: profile, learning record,
 * resume points, research library (with private notes), course enrolments and progress, faculty roles,
 * and their own classroom memberships, chat messages and live-check answers. Every query runs as the
 * student (Row Level Security), and long lists are read page by page so nothing is cut off.
 */
export async function GET(request: Request) {
  const s = await studentRequest(request, 5);
  if ("refuse" in s) return s.refuse;
  const sb = s.sb;
  const [profile, events, resume, library, enrolments, courseProgress, staff, rooms, chat, answers] = await Promise.all([
    sb.from("profiles").select("display_name,avatar,level,created_at,updated_at").maybeSingle(),
    readAll((a, b) => sb.from("learning_events").select("id,kind,ref,topic,system,correct,score,world,at,received_at").order("at").order("id").range(a, b), 200_000),
    sb.from("resume_points").select("activity,state,updated_at"),
    sb.from("research_library").select("doc,updated_at").maybeSingle(),
    sb.from("enrollments").select("course_id,enrolled_at").eq("user_id", s.uid),
    readAll((a, b) => sb.from("course_progress").select("id,course_id,lesson_id,block_id,kind,question_id,given,correct,at").eq("user_id", s.uid).order("id").range(a, b), 200_000),
    sb.from("staff").select("institution_id,role,created_at").eq("user_id", s.uid),
    sb.from("room_members").select("room_id,display_name,avatar,role,joined_at,left_at").eq("user_id", s.uid),
    readAll((a, b) => sb.from("room_chat").select("id,room_id,kind,body,at").eq("user_id", s.uid).order("id").range(a, b), 50_000),
    sb.from("room_answers").select("check_id,given,at").eq("user_id", s.uid),
  ]);
  const failed = [profile.error, resume.error, library.error, enrolments.error, staff.error, rooms.error, answers.error].find(Boolean)?.message ?? events.error ?? courseProgress.error ?? chat.error;
  if (failed) {
    logEvent("error", "progress_export_failed", { error: failed });
    return json({ error: "The export could not be prepared. Try again shortly." }, 502);
  }
  const file = {
    exported_at: new Date().toISOString(),
    account_id: s.uid,
    profile: profile.data,
    learning_events: events.rows,
    resume_points: resume.data,
    research_library: library.data,
    course_enrolments: enrolments.data,
    course_progress: courseProgress.rows,
    faculty_roles: staff.data,
    classroom_memberships: rooms.data,
    classroom_messages: chat.rows,
    classroom_check_answers: answers.data,
  };
  return new Response(JSON.stringify(file, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="humanx-my-data.json"', "Cache-Control": "private, no-store" },
  });
}
