import Anthropic from "@anthropic-ai/sdk";
import { json } from "@/lib/medical/route-utils";
import { getOrgan, ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { getProfile } from "@/data/diseaseProfiles";
import { bookshelfUrl, PATHOLOGY } from "@/data/pathology";
import { getMedlinePlusTopic } from "@/lib/medical/medlineplus";
import type { TutorAnswer } from "@/features/ai-tutor/tutorStore";

/**
 * AI Anatomy Tutor backend (Claude, server-side only).
 * Live mode turns on only when ANTHROPIC_API_KEY is set on the server; the key never reaches the client.
 * Without it the client uses its clearly labelled local demo mode.
 */
const MODEL = "claude-opus-5-5";
const live = () => Boolean(process.env.ANTHROPIC_API_KEY);

const SYSTEM = `You are the HUMANX Anatomy Tutor, an educational assistant inside a 3D human anatomy app for students.

Rules:
- Teach anatomy, physiology and how diseases change anatomy, in general terms. You are not a clinician.
- Never diagnose the user or anyone else, interpret their symptoms or test results, or recommend personal treatment, medicines or doses. If the question asks for that, set safetyNote to a short, kind explanation that you can't help with personal medical questions and that they should talk to a doctor or qualified health professional (or emergency services if urgent), then answer only the general educational part, if any.
- Base answers on the reference material provided and well-established textbook knowledge. Put widely accepted facts in "established". Put anything uncertain, debated, still being researched, varying between people, or not covered by the reference material in "uncertain". Never present uncertain claims as fact.
- Do not invent statistics, studies or sources. In "sources", only use URLs from the provided source list; use an empty list if none apply.
- Level "beginner": plain language, short sentences, define any technical term. Level "advanced": precise anatomical and physiological terminology, more mechanism and detail.
- Keep answers focused: 2–4 sections of 1–4 short points each.`;

const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "The question restated as a short heading." },
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: { heading: { type: "string" }, points: { type: "array", items: { type: "string" } } },
        required: ["heading", "points"],
        additionalProperties: false,
      },
    },
    established: { type: "array", items: { type: "string" } },
    uncertain: { type: "array", items: { type: "string" } },
    sources: {
      type: "array",
      items: {
        type: "object",
        properties: { label: { type: "string" }, url: { type: "string" } },
        required: ["label", "url"],
        additionalProperties: false,
      },
    },
    safetyNote: { type: "string", description: "Empty string unless the question asked for personal diagnosis or treatment." },
  },
  required: ["title", "sections", "established", "uncertain", "sources", "safetyNote"],
  additionalProperties: false,
};

// Small in-memory limiter per client IP to keep a public deployment's API spend bounded.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const hits = new Map<string, number[]>();
function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export async function GET() {
  return json(live() ? { live: true } : { live: false, reason: "No AI backend is configured." });
}

interface TutorRequest {
  question?: unknown;
  level?: unknown;
  organId?: unknown;
  diseaseId?: unknown;
}

export async function POST(request: Request) {
  if (!live()) return json({ error: "No AI backend is configured." }, 503);

  const body = (await request.json().catch(() => null)) as TutorRequest | null;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 500) return json({ error: "Ask a question of up to 500 characters." }, 400);
  const level = body?.level === "advanced" ? "advanced" : "beginner";
  const organ = typeof body?.organId === "string" ? getOrgan(body.organId) : null;
  const disease = typeof body?.diseaseId === "string" ? getProfile(body.diseaseId) : null;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return json({ error: "Too many questions — please wait a minute." }, 429);

  // Reference material: HUMANX data plus, for a disease, its MedlinePlus page text.
  const sources: { label: string; url: string }[] = [];
  const context: string[] = [];
  if (organ) {
    context.push(
      `Selected structure: ${organ.name} (${SYSTEM_BY_ID[organ.system].name} system, ${organ.kind}).`,
      `Location: ${organ.location}`,
      `Description: ${organ.description}`,
      `Functions: ${organ.functions.join("; ")}`,
      `Related structures: ${organ.related.map((id) => ORGANS[id]?.name).filter(Boolean).join(", ") || "none listed"}`,
    );
  }
  if (disease) {
    const p = PATHOLOGY[disease.id];
    context.push(
      `Current disease: ${disease.name}.`,
      `Healthy anatomy: ${disease.healthy}`,
      `Anatomical changes: ${disease.changes.join(" ")}`,
      `Overview: ${p.overview}`,
      `Causes and risk factors: ${p.causes.join(" ")}`,
      `How it develops: ${p.stages.map((s, i) => `${i + 1}. ${s.title}: ${s.text}`).join(" ")}`,
      `Link to other systems: ${p.connection}`,
      `Affected structures: ${disease.affected.map((a) => `${ORGANS[a.id]?.name ?? a.id} (${a.role}): ${a.note}`).join("; ")}`,
    );
    sources.push({ label: `MedlinePlus — ${disease.name}`, url: disease.medlinePlus.url }, { label: disease.nih.label, url: disease.nih.url }, { label: `StatPearls: ${p.bookshelf.title}`, url: bookshelfUrl(p.bookshelf.id) });
    try {
      const topic = (await getMedlinePlusTopic(disease.medlinePlus.term, disease.medlinePlus.url)).items[0];
      if (topic) {
        const text = topic.sections
          .map((s) => `[${s.key}] ${s.blocks.map((b) => (b.type === "p" ? b.text : b.items.map((i) => `- ${i.text} ${i.sub.join("; ")}`).join("\n"))).join("\n")}`)
          .join("\n");
        context.push(`MedlinePlus page text:\n${text.slice(0, 12000)}`);
      }
    } catch {
      // MedlinePlus unavailable: answer from HUMANX data alone.
    }
  }
  if (!organ && !disease) context.push("No structure or disease is selected.");

  const prompt = `<reference_material>\n${context.join("\n")}\n</reference_material>\n<allowed_sources>\n${
    sources.map((s) => `${s.label}: ${s.url}`).join("\n") || "none"
  }\n</allowed_sources>\n<level>${level}</level>\n<question>${question}</question>`;

  try {
    const response = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: ANSWER_SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });

    if (response.stop_reason === "refusal") return json({ error: "The tutor can't answer this question." }, 422);
    const text = response.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return json({ error: "The tutor returned no answer." }, 502);

    const parsed = JSON.parse(text.text) as Omit<TutorAnswer, "safetyNote"> & { safetyNote: string };
    const allowed = new Set(sources.map((s) => s.url));
    const answer: TutorAnswer = {
      title: parsed.title,
      sections: parsed.sections,
      established: parsed.established,
      uncertain: parsed.uncertain,
      sources: parsed.sources.filter((s) => allowed.has(s.url)), // never show a link the server didn't supply
      safetyNote: parsed.safetyNote?.trim() || undefined,
    };
    return json({ answer });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "The AI service is busy — try again shortly." }, 429);
    if (err instanceof Anthropic.AuthenticationError) {
      console.error("[HUMANX] tutor: invalid Anthropic credentials");
      return json({ error: "The AI backend is misconfigured." }, 503);
    }
    if (err instanceof Anthropic.APIError) {
      console.error("[HUMANX] tutor API error", err.status, err.message);
      return json({ error: "The AI service returned an error." }, 502);
    }
    if (err instanceof SyntaxError) return json({ error: "The tutor's answer could not be read." }, 502);
    console.error("[HUMANX] tutor request failed", err);
    return json({ error: "The AI service could not be reached." }, 502);
  }
}
