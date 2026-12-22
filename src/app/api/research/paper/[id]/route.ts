import { json } from "@/lib/medical/route-utils";
import { europePmcFullText, fullTextAllowed } from "@/lib/research/europepmc";
import { upstreamMessage } from "@/lib/research/http";
import { parsePaperId } from "@/lib/research/ids";
import { limitOr } from "@/lib/research/route";
import type { FullText, PaperResponse } from "@/lib/research/types";
import { loadPaper } from "@/lib/research/load";

/** GET /api/research/paper/<id> → the record from every provider that has it, plus open full text. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = limitOr(request, 60);
  if (refused) return refused;
  const id = parsePaperId((await params).id);
  if (!id) return json({ error: "That is not a paper HUMANX can look up." }, 404);
  const loaded = await loadPaper(id);
  if ("error" in loaded) return json({ error: loaded.error, providers: loaded.providers }, loaded.status);
  const { paper, providers } = loaded;

  let fullText: FullText | null = null;
  const allowed = fullTextAllowed(paper);
  let fullTextNote = allowed.ok ? "" : allowed.why;
  if (allowed.ok) {
    try {
      fullText = await europePmcFullText(paper.pmcid!);
      if (!fullText) fullTextNote = "The open full text has no sections HUMANX can show. Read it at the source.";
    } catch (err) {
      fullTextNote = `${upstreamMessage(err, "Europe PMC")} The full text could not be loaded.`;
    }
  }
  const body: PaperResponse = { paper, fullText, fullTextNote, providers };
  return json(body, 200, 3600);
}

