import { getMedlinePlusTopic } from "@/lib/medical/medlineplus";
import { getProfile } from "@/data/diseaseProfiles";
import { json, medicalLimit, upstreamError } from "@/lib/medical/route-utils";

/**
 * GET /api/medical/condition?disease=<id> → the condition's MedlinePlus health-topic page,
 * split into overview / causes / symptoms / diagnosis / treatment sections. An empty `items`
 * means MedlinePlus did not return that page; nothing is substituted.
 */
export async function GET(request: Request) {
  const limited = medicalLimit(request);
  if (limited) return limited;
  const profile = getProfile(new URL(request.url).searchParams.get("disease"));
  if (!profile) return json({ error: "Unknown condition." }, 400);
  try {
    const pages = await Promise.all([profile.medlinePlus, ...(profile.alsoMedlinePlus ?? [])].map((p) => getMedlinePlusTopic(p.term, p.url)));
    const items = pages.flatMap((p) => p.items);
    return json({ ...pages[0], items, total: items.length }, 200, 3600);
  } catch (err) {
    return upstreamError("MedlinePlus", err);
  }
}
