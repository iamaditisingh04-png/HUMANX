import assert from "node:assert/strict";
import { test } from "node:test";
import { parseActionLine, validateAction } from "@/features/ai-tutor/actions";
import { demoAnswer } from "@/features/ai-tutor/demoTutor";
import type { TutorContext } from "@/features/ai-tutor/types";
import { getQuestion } from "@/features/challenge-arena/bank/all";
import { organsIn, understand } from "@/features/ai-tutor/understand";

const none: TutorContext = { world: "intelligence", organId: null, systemId: null, diseaseId: null, simId: null, tour: null, level: "beginner" };
const at = (p: Partial<TutorContext>): TutorContext => ({ ...none, ...p });
const text = (q: string, c: TutorContext = none) => JSON.stringify(demoAnswer(q, c));

test("“this” refers to the selected structure", () => {
  const a = demoAnswer("What does this do?", at({ world: "body-explorer", organId: "heart" }));
  assert.equal(a.topic, "organ:heart");
  assert.match(a.title, /heart/);
});

test("a structure named in the question wins over the selected one", () => {
  assert.equal(demoAnswer("What does the liver do?", at({ organId: "heart" })).topic, "organ:liver");
});

test("questions in the Pathology Lab are about the open condition", () => {
  const a = demoAnswer("How does this affect blood flow?", at({ world: "pathology-lab", diseaseId: "atherosclerosis" }));
  assert.equal(a.topic, "disease:atherosclerosis");
  assert.match(JSON.stringify(a.sections), /flow of oxygen-rich blood/);
});

test("a condition can be asked about from anywhere", () => {
  assert.equal(demoAnswer("How does asthma develop?", none).topic, "disease:asthma");
});

test("the respiratory context is understood", () => {
  assert.equal(demoAnswer("What does this system do?", at({ systemId: "respiratory" })).topic, "system:respiratory");
});

test("physiology questions reach the right lesson", () => {
  for (const [q, sim] of [
    ["How does the heart pump blood?", "heartbeat"],
    ["How does breathing work?", "breathing"],
    ["How do neurons transmit signals?", "neural"],
    ["How do muscles contract?", "muscle"],
  ])
    assert.equal(demoAnswer(q, none).topic, `simulation:${sim}`, q);
});

test("relationship questions reach the written connection", () => {
  assert.match(text("How are the heart and lungs connected?"), /right ventricle pumps it to the lungs/);
  assert.match(text("How do the kidneys regulate blood pressure?"), /renin/);
  assert.match(text("How do the nervous and muscular systems interact?"), /acetylcholine/);
});

test("the three levels give different answers", () => {
  const all = (["beginner", "intermediate", "advanced"] as const).map((level) => JSON.stringify(demoAnswer("What does this do?", at({ organId: "kidney_left", level })).sections));
  assert.equal(new Set(all).size, 3);
  assert.match(all[0], /picture it/);
});

test("personal medical questions are declined without actions", () => {
  for (const q of ["Do I have asthma?", "What drug should I take for my chest pain?", "Should I see a doctor about my symptoms?", "I have chest pain", "I have really bad stomach cramps", "What is wrong with me?"]) {
    const a = demoAnswer(q, at({ diseaseId: "asthma" }));
    assert.ok(a.safetyNote, q);
    assert.equal(a.actions, undefined);
  }
});

test("tour requests offer the matching tour", () => {
  for (const [q, id] of [
    ["Take me on a tour of the cardiovascular system", "cardiovascular"],
    ["Explain the respiratory system", "respiratory"],
    ["Take me through the brain", "nervous"],
    ["Teach me the digestive system", "digestive"],
    ["Show me how the kidneys work", "urinary"],
  ])
    assert.deepEqual(demoAnswer(q, none).actions?.[0], { type: "startGuidedTour", tourId: id }, q);
});

test("unknown questions say so instead of inventing an answer", () => {
  assert.match(text("Who won the football?"), /don't have written content/);
});

test("actions with unknown types or ids are rejected", () => {
  for (const bad of [
    null,
    "focusOrgan",
    {},
    { type: "eval", code: "1" },
    { type: "focusOrgan", organId: "gallbladder" },
    { type: "focusOrgan", organId: "__proto__" },
    { type: "openWorld", worldId: "leaderboard" },
    { type: "startGuidedTour", tourId: "constructor" },
    { type: "openDisease", diseaseId: "flu" },
    { type: "highlightStructure", organIds: ["x"] },
    { type: "startKnowledgeCheck", topic: "organ:nope" },
  ])
    assert.equal(validateAction(bad), null, JSON.stringify(bad));
});

test("actions are checked against the structures that really loaded", () => {
  assert.equal(validateAction({ type: "focusOrgan", organId: "spinal_cord" }, ["heart"]), null);
  assert.deepEqual(validateAction({ type: "focusOrgan", organId: "heart" }, ["heart"]), { type: "focusOrgan", organId: "heart" });
});

test("the AI's action line only yields known actions", () => {
  assert.deepEqual(parseActionLine("focusOrgan=heart; deleteAll=now; highlightStructure=heart,lung; startGuidedTour=<script>"), [
    { type: "focusOrgan", organId: "heart" },
    { type: "highlightStructure", organIds: ["heart", "lung_left", "lung_right"] },
  ]);
});

test("structure names are matched as whole words, longest first", () => {
  assert.deepEqual(organsIn("How do the small intestine and the liver work together?"), ["small_intestine", "liver"]);
  assert.deepEqual(organsIn("Is the windpipe the same as the trachea?"), ["trachea"]);
  assert.deepEqual(organsIn("a hearty breakfast"), []);
});

test("“MS” means multiple sclerosis only in capitals", () => {
  assert.equal(understand("What is MS?", none).disease?.id, "multiple_sclerosis");
  assert.equal(understand("a 300 ms delay", none).disease, null);
});

test("pairs are shown as pairs, unless one side is named", () => {
  assert.deepEqual(demoAnswer("Show me the lungs", none).actions?.[0], { type: "highlightStructure", organIds: ["lung_left", "lung_right"] });
  assert.deepEqual(demoAnswer("Show me the right lung", none).actions?.[0], { type: "focusOrgan", organId: "lung_right" });
});

test("an answered challenge question is explained with the question and the answer given", () => {
  const q = getQuestion("clue-liver")!;
  assert.ok(q.type === "choice");
  const ctx: TutorContext = { ...none, world: "challenge-arena", organId: "liver", challenge: { id: q.id, given: q.options[1] } };
  for (const ask of ["Why was my answer wrong?", "Explain this question more simply"]) {
    const a = demoAnswer(ask, ctx);
    const text = JSON.stringify(a);
    assert.match(a.title, /not right/);
    assert.ok(text.includes(q.options[0]) && text.includes(q.options[1]) && text.includes(q.source.url), ask);
    assert.equal(a.topic, "organ:liver");
  }
  assert.match(demoAnswer("Why is my answer right?", { ...ctx, challenge: { id: q.id, given: q.options[0] } }).title, /right/);
  // Another topic, or a personal question, is not about the challenge question.
  assert.equal(demoAnswer("What does the heart do?", ctx).topic, "organ:heart");
  assert.ok(demoAnswer("I have chest pain, what is wrong with me?", ctx).safetyNote);
});
