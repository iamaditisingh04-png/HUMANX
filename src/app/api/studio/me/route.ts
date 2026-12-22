import { json } from "@/lib/medical/route-utils";
import { studentRequest } from "@/lib/supabase/route";

/** GET → the signed-in person's staff roles, read from the database (never from the browser). */
export async function GET(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const { data, error } = await s.sb.from("staff").select("institution_id,role,institutions(name)").eq("user_id", s.uid);
  if (error) return json({ error: "Your roles could not be loaded." }, 502);
  const roles = (data ?? []).map((r) => ({ institution: r.institution_id as string, role: r.role as "faculty" | "admin", name: ((r.institutions as unknown as { name: string } | null)?.name ?? "Institution") }));
  return json({ roles });
}
