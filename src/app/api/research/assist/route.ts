import { json } from "@/lib/medical/route-utils";
import { describeError, readRequest, structured } from "@/lib/tutor/server";
import { ASSIST_SCHEMA, ASSIST_SYSTEM, sourceBlock, sourceText, TASKS, taskPrompt, TERM, verify, type AssistOutput, type Task } from "@/lib/research/assist";
import { gatherPapers } from "@/lib/research/gather";

export const maxDuration = 120;

/**
 * POST { task, papers: [id…], term? } → an answer in three bands (reported with checked quotes,
 * simplified, interpretation), citing the papers by number. The papers are fetched here, from the
 * providers; without an AI key this answers 503 and the page says the assistant is unavailable.
 */
export async function POST(request: Request) {
  const read = await readRequest(request);
  if ("refuse" in read) return read.refuse;
  const task = read.body.task as Task;
  if (!Object.hasOwn(TASKS, task)) return json({ error: "Unknown task." }, 400);
  const [min, max] = TASKS[task].papers;
  const term = typeof read.body.term === "string" ? read.body.term.trim() : "";
  if (task === "explain" && !TERM.test(term)) return json({ error: "Type the term to explain (2–60 letters)." }, 400);
  if (!Array.isArray(read.body.papers) || read.body.papers.length < min) return json({ error: min > 1 ? `Choose at least ${min} papers.` : "Choose a paper." }, 400);

  const gathered = await gatherPapers(read.body.papers, max);
  if ("error" in gathered) return json({ error: gathered.error }, gathered.status);
  const sources = gathered.papers.map(({ paper, full }) => ({ id: paper.id, title: paper.title, url: paper.sourceUrl, text: sourceText(paper, full) }));
  if (sources.every((s) => !s.text)) return json({ error: "None of these papers has an abstract HUMANX can work from. Read them at the source." }, 422);

  const prompt = `${gathered.papers.map(({ paper, full }, i) => sourceBlock(i + 1, paper, full)).join("\n\n")}\n\n<task>${taskPrompt(task, term || null)}</task>`;
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  try {
    const out = await structured<AssistOutput>(ASSIST_SYSTEM, prompt, ASSIST_SCHEMA, abort.signal);
    return json({ answer: verify(out, sources), task });
  } catch (err) {
    const { error, status } = describeError(err);
    return json({ error }, status);
  }
}
