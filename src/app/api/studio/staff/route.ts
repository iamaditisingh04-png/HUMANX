import { json } from "@/lib/medical/route-utils";
import { readBody, rpc, UUID } from "@/lib/rooms/server";
import { studentRequest } from "@/lib/supabase/route";

/** Institution administrators only (checked by the database): list, add and remove faculty. */
export async function GET(request: Request) {
  const institution = new URL(request.url).searchParams.get("institution") ?? "";
  if (!UUID.test(institution)) return json({ error: "Unknown institution." }, 404);
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const r = await rpc<unknown[]>(s.sb, "institution_staff", { p_institution: institution });
  return "refuse" in r ? r.refuse : json({ staff: r.data ?? [] });
}

export async function POST(request: Request) {
  const s = await studentRequest(request, 10);
  if ("refuse" in s) return s.refuse;
  const b = await readBody(request);
  const email = typeof b?.email === "string" ? b.email.trim() : "";
  if (typeof b?.institution !== "string" || !UUID.test(b.institution)) return json({ error: "Unknown institution." }, 400);
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter an email address." }, 400);
  if (b.role !== "faculty" && b.role !== "admin") return json({ error: "Choose a role." }, 400);
  const r = await rpc(s.sb, "grant_staff", { p_institution: b.institution, p_email: email, p_role: b.role });
  return "refuse" in r ? r.refuse : json({ ok: true });
}

export async function DELETE(request: Request) {
  const q = new URL(request.url).searchParams;
  const institution = q.get("institution") ?? "";
  const user = q.get("user") ?? "";
  if (!UUID.test(institution) || !UUID.test(user)) return json({ error: "Unknown person." }, 400);
  const s = await studentRequest(request, 10);
  if ("refuse" in s) return s.refuse;
  const r = await rpc(s.sb, "revoke_staff", { p_institution: institution, p_user: user });
  return "refuse" in r ? r.refuse : json({ ok: true });
}
