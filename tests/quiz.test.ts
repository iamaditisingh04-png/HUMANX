import assert from "node:assert/strict";
import { test } from "node:test";
import { FACTS } from "@/data/facts";
import { ORGANS } from "@/data/organs";
import { ALL_TOPICS, getTopic, ORGAN_BASES, type TopicKey } from "@/data/topics";
import { buildQuiz, gradeShort } from "@/features/learning/quiz";
import { TOURS } from "@/features/tour-guide/tourSteps";

const loaded = Object.keys(ORGANS).filter((id) => id !== "spinal_cord");

test("every structure has a fact and every clue is unique", () => {
  assert.deepEqual(ORGAN_BASES.filter((b) => !FACTS[b]), []);
  const clues = Object.values(FACTS).map((f) => f.clue);
  assert.equal(new Set(clues).size, clues.length);
});

test("quizzes for every topic are well formed", () => {
  for (const t of ALL_TOPICS)
    for (const level of ["beginner", "intermediate", "advanced"] as const)
      for (let i = 0; i < 15; i++) {
        const quiz = buildQuiz(t.key, { level, loaded: i % 2 ? loaded : null });
        if (t.key === "system:reproductive") {
          assert.equal(quiz, null);
          continue;
        }
        assert.ok(quiz && quiz.questions.length >= 4, `${t.key} ${quiz?.questions.length}`);
        for (const q of quiz.questions) {
          assert.ok(getTopic(q.topic) && q.explain, q.q);
          if (q.type === "choice") {
            assert.equal(new Set(q.options).size, q.options.length, q.q);
            assert.ok(q.options[q.answer] !== undefined);
          }
          if (q.type === "match") assert.deepEqual([...q.shuffled].sort(), q.pairs.map((p) => p.right).sort());
          if (q.type === "short") assert.ok(gradeShort(q.reference, q.accepted), q.reference);
          if (q.type === "find") {
            assert.ok(i % 2, "only with a 3D model");
            assert.ok(q.target.length && q.target.every((id) => loaded.includes(id) && !q.hide.includes(id)));
          }
        }
      }
});

test("a system quiz mixes question types", () => {
  const types = new Set(buildQuiz("system:digestive", { level: "beginner", loaded, count: 6 })!.questions.map((q) => q.type));
  assert.ok(types.size >= 4, [...types].join());
});

test("short answers allow spelling slips but not other structures", () => {
  assert.ok(gradeShort("the kidneys", ["Kidneys", "kidney"]));
  assert.ok(gradeShort("Esophagas", ["Esophagus"]));
  assert.ok(gradeShort("oesophagus", ["Esophagus", "oesophagus"]));
  assert.ok(!gradeShort("liver", ["Kidneys"]));
  assert.ok(!gradeShort("", ["Heart"]));
  assert.ok(!gradeShort("humerus", ["Femur"]));
});

test("every tour only names structures that exist, and ends with a check", () => {
  for (const t of Object.values(TOURS)) {
    for (const s of t.steps) {
      for (const id of s.focus) assert.ok(ORGANS[id], `${t.id}: ${id}`);
      assert.ok(s.question || (s.beginner && s.advanced), s.title);
    }
    assert.ok(t.steps.at(-1)!.question, t.id);
    assert.equal(new Set(t.steps.map((s) => s.title)).size, t.steps.length, t.id);
  }
});

test("unknown topics are refused", () => {
  assert.equal(buildQuiz("organ:tail" as TopicKey, { level: "beginner" }), null);
});

test("one typing slip is accepted, a different structure is not", () => {
  for (const t of ["cisterna chily", "cisterna chyl", "Cisterna Chyli"]) assert.ok(gradeShort(t, ["Cisterna chyli"]), t);
  assert.ok(!gradeShort("cisterna chliy x", ["Cisterna chyli"]));
  assert.ok(gradeShort("ielum", ["Ileum"]));
  assert.ok(!gradeShort("ilium", ["Ileum"]));
});
