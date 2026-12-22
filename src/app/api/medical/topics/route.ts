import { searchMedlinePlus } from "@/lib/medical/medlineplus";
import { json, medicalLimit, resolveQuery, upstreamError } from "@/lib/medical/route-utils";

/** GET /api/medical/topics?organ=<id> | ?q=<term> → MedlinePlus health topics. */
export async function GET(request: Request) {
  const limited = medicalLimit(request);
  if (limited) return limited;
  const query = resolveQuery(request.url);
  if (!query) return json({ error: "Search with letters, numbers and basic punctuation only (2–80 characters)." }, 400);

  try {
    const term = query.kind === "organ" ? query.topic : query.kind === "disease" ? query.profile.medlinePlus.term : query.term;
    const result = await searchMedlinePlus(term);
    return json(result, 200, 3600);
  } catch (err) {
    return upstreamError("MedlinePlus", err);
  }
}
