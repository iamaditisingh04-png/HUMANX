import { json } from "@/lib/medical/route-utils";
import { readBody, rpc } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { readNewRoom } from "@/features/classroom/model";

/** GET → the sessions you belong to. POST {title, topic, objectives, hours} → creates one; you are its host. */
export async function GET(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const { data, error } = await s.sb
    .from("room_members")
    .select("role,left_at,rooms(id,code,title,topic,status,expires_at,created_at)")
    .eq("user_id", s.uid)
    .eq("removed", false)
    .order("joined_at", { ascending: false })
    .limit(30);
  if (error) return json({ error: "Your sessions could not be loaded." }, 502);
  return json({ rooms: data ?? [] });
}

export async function POST(request: Request) {
  const s = await studentRequest(request, 10);
  if ("refuse" in s) return s.refuse;
  const room = readNewRoom(await readBody(request));
  if ("error" in room) return json({ error: room.error }, 400);
  const r = await rpc<{ id: string; code: string }[]>(s.sb, "create_room", { p_title: room.title, p_topic: room.topic, p_objectives: room.objectives, p_hours: room.hours });
  if ("refuse" in r) return r.refuse;
  return json({ room: r.data[0] });
}
