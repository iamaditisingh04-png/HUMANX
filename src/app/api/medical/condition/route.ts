import { getMedlinePlusTopic } from "@/lib/medical/medlineplus";
import { getProfile } from "@/data/diseaseProfiles";
import { json, upstreamError } from "@/lib/medical/route-utils";

/**
 * GET /api/medical/condition?disease=<id> → the condition's MedlinePlus health-topic page,
 * split into overview / causes / symptoms / diagnosis / treatment sections. An empty `items`
 * means MedlinePlus did not return that page; nothing is substituted.
 */
export async function GET(request: Request) {
  const profile = getProfile(new URL(request.url).searchParams.get("disease"));
  if (!profile) return json({ error: "Unknown condition." }, 400);
  try {
    return json(await getMedlinePlusTopic(profile.medlinePlus.term, profile.medlinePlus.url), 200, 3600);
  } catch (err) {
    return upstreamError("MedlinePlus", err);
  }
}
