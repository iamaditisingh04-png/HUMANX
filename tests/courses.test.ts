import assert from "node:assert/strict";
import { test } from "node:test";
import { analyticsOf, assignmentStatus, blockHref, courseState, publishProblems, rate, readCourse, type AnalyticsRow, type ProgressRow } from "@/features/courses/model";

const raw = {
  title: "  The heart  ",
  summary: "Structure and function of the heart.",
  objectives: ["Name the chambers", "Explain the heartbeat"],
  systems: ["cardiovascular", "made-up"],
  path: "cardiovascular",
  modules: [
    {
      id: "mod-1111",
      title: "Anatomy",
      lessons: [
        {
          id: "les-aaaa",
          title: "Where the heart is",
          minutes: 20,
          prerequisites: ["les-bbbb"],
          completion: "pass",
          blocks: [
            { id: "blk-0001", type: "explorer", structure: "heart", highlight: ["heart", "aorta", "unicorn"], layer: "dissected", text: "Look here", refs: [{ label: "OpenStax", url: "https://openstax.org/" }, { label: "Bad", url: "javascript:alert(1)" }] },
            { id: "blk-0002", type: "check", title: "Check", passPct: 50, attempts: 2, objective: 0, questions: [
              { id: "q-000001", source: "arena", arena: "ner-cns", answer: "forged" },
              { id: "q-000002", source: "custom", q: "How many chambers?", options: ["Two", "Four"], answer: "Four", explain: "Two atria, two ventricles." },
              { id: "q-000003", source: "custom", q: "Broken", options: ["A"], answer: "B" },
              { id: "q-000004", source: "arena", arena: "find-skull" },
            ] },
            { id: "blk-0003", type: "living", sim: "heartbeat", objective: "See the cycle" },
            { id: "blk-0004", type: "living", sim: "not-a-sim" },
            { id: "blk-0005", type: "pathology", disease: "hypertension", compare: true },
            { id: "blk-0006", type: "dissection", guide: "heart-lungs", layer: "skin" },
            { id: "blk-0007", type: "tutor", instructions: "Ask about valves", prompts: ["What do valves do?"], topic: "organ:heart" },
            { id: "blk-0001", type: "explorer", structure: "heart" },
          ],
        },
        { id: "les-bbbb", title: "Next", prerequisites: ["les-aaaa"], blocks: [{ id: "blk-0008", type: "explorer", structure: "aorta" }] },
      ],
    },
  ],
};

test("a course keeps only real HUMANX content", () => {
  const c = readCourse(raw);
  assert.equal(c.title, "The heart");
  assert.deepEqual(c.systems, ["cardiovascular"]);
  assert.equal(c.path, "cardiovascular");
  const [a, b] = c.modules[0].lessons;
  assert.deepEqual(a.blocks.map((x) => x.id), ["blk-0001", "blk-0002", "blk-0003", "blk-0005", "blk-0006", "blk-0007"], "unknown sim and duplicate id dropped");
  const ex = a.blocks[0];
  assert.ok(ex.type === "explorer" && ex.highlight.join() === "heart,aorta" && ex.refs.length === 1);
  const check = a.blocks[1];
  assert.ok(check.type === "check");
  assert.deepEqual(check.questions.map((q) => q.id), ["q-000001", "q-000002"], "broken and 3D-only questions dropped");
  assert.equal(check.questions[0].answer, "The brain and the spinal cord", "Arena key comes from the bank, not the request");
  const pat = a.blocks[3];
  assert.ok(pat.type === "pathology" && pat.compare === false, "no comparison where the lab has none");
  const dis = a.blocks[4];
  assert.ok(dis.type === "dissection" && dis.guide === "heart-lungs" && dis.layer === null);
  assert.deepEqual(a.prerequisites, [], "a lesson cannot require a later one");
  assert.deepEqual(b.prerequisites, ["les-aaaa"]);
  assert.equal(b.minutes, 15);
});

test("text is plain and bounded", () => {
  const c = readCourse({ title: "x".repeat(500), summary: "a\u0000b   c", modules: "nope" });
  assert.equal(c.title.length, 100);
  assert.equal(c.summary, "ab c");
  assert.deepEqual(c.modules, []);
  assert.deepEqual(readCourse(null).modules, []);
});

test("publishing needs a complete course", () => {
  assert.ok(publishProblems(readCourse({})).length >= 3);
  assert.deepEqual(publishProblems(readCourse(raw)), []);
  const empty = readCourse({ ...raw, modules: [{ id: "mod-2222", title: "M", lessons: [{ id: "les-cccc", title: "L", blocks: [{ id: "blk-0009", type: "check", questions: [] }] }] }] });
  assert.ok(publishProblems(empty).some((p) => p.includes("no questions")));
});

const course = readCourse(raw);
const row = (block_id: string, extra: Partial<ProgressRow> = {}): ProgressRow => ({ lesson_id: "les-aaaa", block_id, kind: "block_done", question_id: null, correct: null, ...extra });
const answer = (q: string, correct: boolean) => row("blk-0002", { kind: "answer", question_id: q, correct });
const visitAll = ["blk-0001", "blk-0003", "blk-0005", "blk-0006", "blk-0007"].map((b) => row(b));

test("lesson completion follows the lesson's rule and prerequisites", () => {
  let s = courseState(course, []);
  assert.equal(s.started, false);
  assert.equal(s.lessons["les-bbbb"].locked, true);
  s = courseState(course, [...visitAll, answer("q-000001", false), answer("q-000002", false)]);
  assert.equal(s.lessons["les-aaaa"].complete, false, "'pass' lesson needs the check passed");
  assert.equal(s.lessons["les-aaaa"].checks["blk-0002"].attemptsUsed["q-000001"], 1);
  s = courseState(course, [...visitAll, answer("q-000001", false), answer("q-000002", false), answer("q-000002", true)]);
  assert.equal(s.lessons["les-aaaa"].checks["blk-0002"].right, 1, "latest answer counts");
  assert.equal(s.lessons["les-aaaa"].complete, true, "50% passes a 50% check");
  assert.equal(s.lessons["les-bbbb"].locked, false);
  assert.equal(s.completed, 1);
  assert.equal(s.complete, false);
});

test("assignment status comes only from stored progress", () => {
  const now = Date.parse("2026-12-22T12:00:00Z");
  const a = { lesson_id: "les-aaaa", due_at: "2026-12-21T00:00:00Z", requirement: "complete" as const };
  assert.equal(assignmentStatus(a, course, courseState(course, []), now), "overdue");
  assert.equal(assignmentStatus({ ...a, due_at: null }, course, courseState(course, []), now), "not-started");
  assert.equal(assignmentStatus({ ...a, due_at: null }, course, courseState(course, [row("blk-0001")]), now), "in-progress");
  const passed = courseState(course, [...visitAll, answer("q-000001", true), answer("q-000002", true)]);
  assert.equal(assignmentStatus(a, course, passed, now), "done", "done even if late");
  assert.equal(assignmentStatus({ ...a, lesson_id: "gone-1234" }, course, passed, now), "unavailable");
  const half = courseState(course, [...visitAll, answer("q-000001", true), answer("q-000002", false)]);
  assert.equal(assignmentStatus({ ...a, requirement: "pass", due_at: null }, course, half, now), "done", "50% meets this check's pass mark");
});

test("analytics separate no data, too little data and a real zero", () => {
  assert.deepEqual(rate(0, 0), { kind: "none" });
  assert.deepEqual(rate(0, 2), { kind: "insufficient", n: 2 });
  assert.deepEqual(rate(0, 3), { kind: "rate", n: 3, value: 0 });

  const empty = analyticsOf(course, []);
  assert.equal(empty.enrolled, 0);
  assert.equal(empty.courseCompletion.kind, "none");

  const rows: AnalyticsRow[] = [1, 2, 3].map((s) => ({ student: s, kind: "enrolled", lesson_id: null, block_id: null, question_id: null, correct: null, attempt: null }));
  for (const s of [1, 2, 3]) rows.push({ student: s, kind: "answer", lesson_id: "les-aaaa", block_id: "blk-0002", question_id: "q-000002", correct: false, attempt: 1 });
  rows.push({ student: 1, kind: "answer", lesson_id: "les-aaaa", block_id: "blk-0002", question_id: "q-000002", correct: true, attempt: 2 });
  rows.push({ student: 1, kind: "answer", lesson_id: "les-aaaa", block_id: "blk-0002", question_id: "q-000001", correct: true, attempt: 1 });
  const a = analyticsOf(course, rows);
  assert.equal(a.enrolled, 3);
  assert.equal(a.started, 3);
  const q2 = a.questions.find((q) => q.id === "q-000002")!;
  assert.deepEqual(q2.firstTry, { kind: "rate", n: 3, value: 0 }, "first tries only: a real 0%");
  assert.equal(a.questions.find((q) => q.id === "q-000001")!.firstTry.kind, "insufficient");
  assert.equal(a.missed[0].text, "How many chambers?");
  assert.deepEqual(a.objectives[0].firstTry, { kind: "rate", n: 4, value: 0.25 });
  assert.equal(a.objectives[1].firstTry.kind, "none", "no checks linked to the second objective");
  assert.equal(a.lessons[0].completion.kind, "rate");
});

test("blocks open the real worlds", () => {
  const [ex, , living, pat, dis] = course.modules[0].lessons[0].blocks;
  assert.equal(blockHref(ex), "/explorer?highlight=heart,aorta");
  assert.equal(blockHref(living), "/living?sim=heartbeat");
  assert.equal(blockHref(pat), "/diseases?id=hypertension&panel=learn");
  assert.equal(blockHref(dis), "/dissection?guide=heart-lungs");
});
