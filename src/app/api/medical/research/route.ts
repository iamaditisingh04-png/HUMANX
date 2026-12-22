import { searchPubMed } from "@/lib/medical/pubmed";
import { pubmedQuery } from "@/data/medicalQueries";
import { json, medicalLimit, resolveQuery, upstreamError } from "@/lib/medical/route-utils";

/** GET /api/medical/research?organ=<id> | ?q=<term> → recent PubMed reviews (NCBI E-utilities). */
export async function GET(request: Request) {
  const limited = medicalLimit(request);
  if (limited) return limited;
  const query = resolveQuery(request.url);
  if (!query) return json({ error: "Search with letters, numbers and basic punctuation only (2–80 characters)." }, 400);

  const pubmed =
    query.kind === "organ" ? pubmedQuery(query.mesh) : query.kind === "disease" ? pubmedQuery(query.profile.mesh) : pubmedQuery(`"${query.term}"[tiab]`);
  try {
    return json(await searchPubMed(pubmed), 200, 3600);
  } catch (err) {
    return upstreamError("PubMed", err);
  }
}
