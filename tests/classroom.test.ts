import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRecap, checkOptions, checkQuestion, EMPTY_STATE, formatCode, newer, normalizeCode, readGiven, readNewRoom, readPatch, readState, tallyCheck } from "@/features/classroom/model";

test("shared state keeps only real structures and known fields", () => {
  const s = readState({ selected: "heart", highlight: ["heart", "not_real", "heart"], hidden: ["skin"], isolated: "nope", layer: "x-ray", focus: { ids: ["liver"], seq: 3 }, activity: { type: "tour", tourId: "cardiovascular", step: 1 }, presenting: "yes", extra: 1, annotations: [{ id: "a1b2", structure: "heart", text: "<b>Apex</b> points left", by: "Sam", at: 1 }, { id: "x", structure: "moon", text: "hi" }] });
  assert.equal(s.selected, "heart");
  assert.deepEqual(s.highlight, ["heart"]);
  assert.deepEqual(s.hidden, ["skin"]);
  assert.equal(s.isolated, null);
  assert.equal(s.layer, "translucent");
  assert.deepEqual(s.focus, { ids: ["liver"], seq: 3 });
  assert.deepEqual(s.activity, { type: "tour", tourId: "cardiovascular", step: 1 });
  assert.equal(s.presenting, false);
  assert.equal(s.annotations.length, 1);
  assert.doesNotMatch(s.annotations[0].text, /[<>]/);
  assert.deepEqual(readState(null), EMPTY_STATE);
  assert.deepEqual(readState({ activity: { type: "tour", tourId: "cardiovascular", step: 999 } }).activity, { type: "explore" });
});

test("a presenter's change is refused whole if any part is wrong", () => {
  assert.deepEqual(readPatch({ selected: "heart", layer: "dissected" }), { selected: "heart", layer: "dissected" });
  for (const bad of [{ selected: "made_up" }, { highlight: ["heart", "x"] }, { layer: "infrared" }, { camera: { x: 1 } }, { focus: { ids: [], seq: 1 } }, { annotations: [{ id: "a1b2", structure: "moon", text: "x" }] }, {}, [], null, "heart"])
    assert.ok("error" in readPatch(bad), JSON.stringify(bad));
});

test("old or repeated updates are ignored", () => {
  assert.ok(newer(null, { version: 0 }));
  assert.ok(newer({ version: 3 }, { version: 4 }));
  assert.ok(!newer({ version: 4 }, { version: 4 }), "duplicate");
  assert.ok(!newer({ version: 5 }, { version: 4 }), "out of order");
});

test("invite codes have no look-alike characters", () => {
  assert.equal(normalizeCode("k7mp-2qxa"), "K7MP2QXA");
  assert.equal(formatCode("K7MP2QXA"), "K7MP-2QXA");
  for (const bad of ["K7MP2QX", "K7MP2QXO", "K7MP2QX1", "K7MP2QXI", "", "<script>"]) assert.equal(normalizeCode(bad), null, bad);
});

test("new sessions are validated", () => {
  assert.deepEqual(readNewRoom({ title: "  Heart lab ", topic: "system:cardiovascular", objectives: ["Name the chambers", ""], hours: 2 }), { title: "Heart lab", topic: "system:cardiovascular", objectives: ["Name the chambers"], hours: 2 });
  assert.ok("error" in readNewRoom({ title: "Hi" }));
  assert.ok("error" in readNewRoom({ title: "Heart lab", topic: "organ:unicorn" }));
  assert.ok("error" in readNewRoom({ title: "Heart lab", hours: 24 }));
  assert.ok("error" in readNewRoom({ title: "Heart lab", objectives: ["a", "b", "c", "d", "e", "f"] }));
});

test("live checks use the Arena bank and only its own answers", () => {
  assert.ok(checkQuestion("ner-cns"));
  assert.equal(checkQuestion("find-skull"), null, "3D questions are not used");
  assert.equal(checkQuestion("made-up"), null);
  assert.equal(checkOptions("ner-cns").length, 4);
  assert.equal(readGiven("ner-cns", "The brain and the spinal cord"), "The brain and the spinal cord");
  assert.equal(readGiven("ner-cns", "Something else"), null);
  assert.equal(readGiven("ner-cerebellum", "True"), "True");
});

test("check results are anonymous totals graded by HUMANX", () => {
  const r = tallyCheck("ner-cns", [
    { given: "The brain and the spinal cord", n: 5 },
    { given: "The brain and the heart", n: 2 },
    { given: "forged answer", n: 50 },
    { given: "The eyes and the ears", n: -3 },
  ])!;
  assert.equal(r.answered, 7);
  assert.equal(r.right, 5);
  assert.equal(r.options.find((o) => o.correct)!.label, "The brain and the spinal cord");
  assert.equal(tallyCheck("made-up", []), null);
});

test("the recap reports only what was recorded", () => {
  const at = (m: number) => new Date(Date.UTC(2026, 11, 21, 10, m)).toISOString();
  const recap = buildRecap({
    events: [
      { at: at(0), actor: "u1", kind: "created", data: {} },
      { at: at(1), actor: "u2", kind: "joined", data: {} },
      { at: at(2), actor: "u1", kind: "shown", data: { structure: "heart" } },
      { at: at(3), actor: "u1", kind: "focused", data: { structures: ["heart", "aorta", "not_real"] } },
      { at: at(4), actor: "u1", kind: "activity", data: { type: "tour", tourId: "cardiovascular", step: 0 } },
      { at: at(5), actor: "u1", kind: "annotated", data: { id: "n1x2", structure: "aorta", text: "Largest artery" } },
      { at: at(9), actor: "u1", kind: "ended", data: {} },
    ],
    checks: [
      { id: "c1", question_id: "ner-cns", closed: true, totals: [{ given: "The brain and the spinal cord", n: 1 }] },
      { id: "c2", question_id: "ner-cns", closed: false, totals: [] },
    ],
    mine: { c1: "The brain and the heart" },
    questions: [{ body: "Why is the left ventricle thicker?", answered: true }],
  });
  assert.equal(recap.participants, 2);
  assert.deepEqual(recap.structures.map((s) => [s.id, s.times]), [["heart", 2], ["aorta", 1]]);
  assert.deepEqual(recap.tours, ["The cardiovascular system"]);
  assert.equal(recap.annotations[0].text, "Largest artery");
  assert.equal(recap.checks.length, 1, "open checks are not reported");
  assert.deepEqual(recap.checks[0].yours, { given: "The brain and the heart", correct: false });
  assert.equal(recap.endedAt! - recap.startedAt!, 9 * 60_000);
  assert.equal(recap.questions.answered, 1);
});

test("a tour step becomes a valid shared view", async () => {
  const { tourStepPatch } = await import("@/features/classroom/model");
  const p = tourStepPatch("cardiovascular", 1, 7)!;
  assert.deepEqual(p.activity, { type: "tour", tourId: "cardiovascular", step: 1 });
  assert.ok(!("error" in readPatch(p)), "passes the same validation as any change");
  assert.equal(tourStepPatch("cardiovascular", 999, 1), null);
});
