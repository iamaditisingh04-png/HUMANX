import { json } from "@/lib/medical/route-utils";
import { rpc, UUID } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";
import { tallyCheck } from "@/features/classroom/model";

/**
 * GET → while open: how many have answered. Once closed: totals per answer, graded here with the
 * Arena's rules. Never who answered what.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string; check: string }> }) {
  const { id, check } = await ctx.params;
  if (!UUID.test(id) || !UUID.test(check)) return json({ error: "Unknown check." }, 404);
  const s = await studentRequest(request, 60);
  if ("refuse" in s) return s.refuse;
  const { data: row } = await s.sb.from("room_checks").select("question_id,room_id,closes_at,closed_at").eq("id", check).maybeSingle();
  if (!row || row.room_id !== id) return json({ error: "Unknown check." }, 404);
  const open = !row.closed_at && Date.parse(row.closes_at) > Date.now();
  if (open) {
    const r = await rpc<number>(s.sb, "check_count", { p_check: check });
    return "refuse" in r ? r.refuse : json({ open: true, answered: r.data });
  }
  const r = await rpc<{ given: unknown; n: number }[]>(s.sb, "check_totals", { p_check: check });
  if ("refuse" in r) return r.refuse;
  return json({ open: false, result: tallyCheck(row.question_id, r.data ?? []) });
}
