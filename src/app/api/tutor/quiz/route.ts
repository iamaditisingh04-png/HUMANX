import { getTopic } from "@/data/topics";
import { checkQuestion, type RawQuestion } from "@/features/learning/checkQuiz";
import { json } from "@/lib/medical/route-utils";
import { readLevel, topicReference } from "@/lib/tutor/context";
import { describeError, readRequest, structured } from "@/lib/tutor/server";

/** POST {topic, level} → an AI-written quiz, grounded in HUMANX's reference passages and checked before use. */
export const maxDuration = 90;

const SYSTEM = `You write short quizzes for anatomy students, using only the numbered reference passages you are given.

- Write six questions: a mix of "choice" (four options), "truefalse", "match" (four pairs) and "short" (an answer of one to three words).
- Every answer must be stated in a passage. Put that passage's number in "source".
- Exactly one option may be defensible. Avoid "all of the above", trick wording, negatives and anything that depends on opinion.
- Short answers: list every common correct name in "accepted", best one first. Only ask when the answer is a single well-known name.
- Never ask about personal symptoms, diagnosis or treatment choices.
- "explanation" teaches why the answer is right in one or two sentences.
- Set "correct" to the exact text of the right option, to "true" or "false", or to an empty string for other types. Use empty lists for fields that do not apply.
- beginner: everyday words. intermediate: college terms. advanced: mechanisms.`;

const list = { type: "array", items: { type: "string" } };
const SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["choice", "truefalse", "match", "short"] },
          question: { type: "string" },
          options: list,
          correct: { type: "string" },
          pairs: { type: "array", items: { type: "object", properties: { left: { type: "string" }, right: { type: "string" } }, required: ["left", "right"], additionalProperties: false } },
          accepted: list,
          explanation: { type: "string" },
          source: { type: "integer" },
        },
        required: ["type", "question", "options", "correct", "pairs", "accepted", "explanation", "source"],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
};

export async function POST(request: Request) {
  const read = await readRequest(request);
  if ("refuse" in read) return read.refuse;
  const topic = getTopic(read.body.topic);
  if (!topic) return json({ error: "Choose a topic that exists in HUMANX." }, 400);
  const level = readLevel(read.body.level);
  try {
    const ref = await topicReference(topic, level);
    if (!ref.sources.length) return json({ error: "HUMANX has no reference passages for this topic." }, 422);
    const { questions } = await structured<{ questions: RawQuestion[] }>(SYSTEM, `<references>\n${ref.text}\n</references>\n<topic>${topic.title}</topic>\n<level>${level}</level>`, SCHEMA, request.signal);
    const good = questions.map((q) => checkQuestion(q, topic.key, ref.sources)).filter((q) => q !== null);
    if (good.length < 3) return json({ error: "The AI's questions did not pass HUMANX's checks." }, 502);
    return json({ quiz: { topic: topic.key, title: topic.title, origin: "ai", questions: good } });
  } catch (err) {
    const { error, status } = describeError(err);
    return json({ error }, status);
  }
}
