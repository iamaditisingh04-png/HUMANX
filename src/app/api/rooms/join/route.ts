import { json } from "@/lib/medical/route-utils";
import { readBody, rpc } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { normalizeCode } from "@/features/classroom/model";

/** POST {code} → joins an open session by its invite code. */
export async function POST(request: Request) {
  // Few attempts per minute, so codes cannot be guessed by trying many.
  const s = await studentRequest(request, 8);
  if ("refuse" in s) return s.refuse;
  const body = await readBody(request);
  const code = normalizeCode(typeof body?.code === "string" ? body.code : "");
  if (!code) return json({ error: "A session code is 8 letters and digits, like K7MP-2QXA." }, 400);
  const r = await rpc<string>(s.sb, "join_room", { p_code: code });
  if ("refuse" in r) return r.refuse;
  return json({ id: r.data });
}
