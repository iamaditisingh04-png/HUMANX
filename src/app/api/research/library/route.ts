import { json } from "@/lib/medical/route-utils";
import { readText } from "@/lib/server/body";
import { studentRequest } from "@/lib/supabase/route";
import { readLibrary } from "@/features/research/library";

const MAX_BODY = 400_000;

/** The signed-in student's research library. GET → { library }, PUT { library } → saved. Only their own row (RLS). */
export async function GET(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const { data, error } = await s.sb.from("research_library").select("doc").maybeSingle();
  if (error) return json({ error: "Could not load your research library." }, 502);
  return json({ library: readLibrary(data?.doc ?? {}) });
}

export async function PUT(request: Request) {
  const s = await studentRequest(request, 30);
  if ("refuse" in s) return s.refuse;
  const raw = await readText(request, MAX_BODY);
  if (raw === null) return json({ error: "Your library is too large to save. Remove some papers or passages." }, 413);
  let body: { library?: unknown } | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "The library could not be read." }, 400);
  }
  const library = readLibrary(body?.library);
  const { error } = await s.sb.from("research_library").upsert({ user_id: s.uid, doc: library });
  if (error) return json({ error: "Could not save your research library." }, 502);
  return json({ ok: true });
}
