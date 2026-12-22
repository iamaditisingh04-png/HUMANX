import { json } from "@/lib/medical/route-utils";
import { europePmcReferences } from "@/lib/research/europepmc";
import { upstreamMessage } from "@/lib/research/http";
import { parsePaperId } from "@/lib/research/ids";
import { limitOr } from "@/lib/research/route";

/** GET /api/research/paper/<id>/references → the reference list, as Europe PMC indexes it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = limitOr(request, 40);
  if (refused) return refused;
  const id = parsePaperId((await params).id);
  if (!id || id.kind === "nbk") return json({ error: "No reference list for this item." }, 404);
  try {
    return json(await europePmcReferences(id.kind, id.value), 200, 86400);
  } catch (err) {
    return json({ error: upstreamMessage(err, "Europe PMC") }, 502);
  }
}
