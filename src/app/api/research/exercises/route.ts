import { json } from "@/lib/medical/route-utils";
import { describeError, readRequest, structured } from "@/lib/tutor/server";
import { EXERCISE_SCHEMA, EXERCISE_SYSTEM, readAiExercises } from "@/lib/research/exercises";
import { sourceText } from "@/lib/research/assist";
import { gatherPapers } from "@/lib/research/gather";

export const maxDuration = 120;

/**
 * POST { paper } → AI-written exercises about the paper's abstract. Each is kept only if its evidence
 * quote is found word for word in the abstract (fetched here, not sent by the browser).
 * The exercises that need no AI are built in the browser from the paper record.
 */
export async function POST(request: Request) {
  const read = await readRequest(request);
  if ("refuse" in read) return read.refuse;
  const gathered = await gatherPapers([read.body.paper], 1);
  if ("error" in gathered) return json({ error: gathered.error }, gathered.status);
  const { paper } = gathered.papers[0];
  const abstract = sourceText(paper, null);
  if (!abstract) return json({ error: "This paper has no abstract to write exercises from." }, 422);
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  try {
    const out = await structured<{ questions: unknown }>(EXERCISE_SYSTEM, `<title>${paper.title}</title>\n<abstract>\n${abstract}\n</abstract>`, EXERCISE_SCHEMA, abort.signal);
    const { kept, dropped } = readAiExercises(paper, out.questions, abstract);
    return json({ exercises: kept, dropped });
  } catch (err) {
    const { error, status } = describeError(err);
    return json({ error }, status);
  }
}
