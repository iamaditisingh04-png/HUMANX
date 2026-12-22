import assert from "node:assert/strict";
import { test } from "node:test";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { getTopic, membersOfBase } from "@/data/topics";
import { BADGES } from "@/features/challenge-arena/achievements";
import { BANK, getQuestion } from "@/features/challenge-arena/bank/all";
import { answerText, choicesFor, dailyQuestions, dayKey, givenText, grade, is3D, MODES, pick, poolFor, readGiven, roundFor, TIMED_MS, type Given, type Mode, type Setup } from "@/features/challenge-arena/engine";
import { addTime, answerRun, EMPTY_RECORD, finishRun, isOver, nextQuestion, questionAt, readArena, startRun, type ArenaRecord } from "@/features/challenge-arena/record";
import { ANSWER_XP, DAILY_XP, FINISH_XP, levelFor, PERFECT_XP, REPEAT_XP, xpForLevel } from "@/features/challenge-arena/scoring";
import { byCategory, bySystem, missed, overview, streak, suggest, toRevise } from "@/features/challenge-arena/stats";
import { DIFFICULTIES, type ArenaQuestion, type QuestionType } from "@/features/challenge-arena/types";

const NOW = new Date(2026, 11, 20, 10);
const correct = (q: ArenaQuestion): Given =>
  q.type === "choice" || q.type === "identify" ? q.options[0] : q.type === "truefalse" ? (q.answer ? "True" : "False") : q.type === "find" ? q.target[0] : q.type === "match" ? q.pairs.map((p) => p.right) : q.type === "order" ? q.steps : q.accepted[0];

/** Plays a whole challenge; `right(i)` decides each answer. */
function play(rec: ArenaRecord, setup: Setup, right: (i: number) => boolean = () => true, id = "run", now = NOW, ms = 3000): ArenaRecord {
  let r = startRun(rec, setup, id, now)!;
  assert.ok(r, `${setup.mode} starts`);
  for (let i = 0; ; i++) {
    r = addTime(r, ms);
    r = answerRun(r, right(i) ? correct(questionAt(r.run!)!) : null, now.getTime() + i);
    if (isOver(r.run!)) return finishRun(r, now);
    r = nextQuestion(r);
  }
}

test("every question is complete and unambiguous", () => {
  assert.equal(new Set(BANK.map((q) => q.id)).size, BANK.length);
  for (const q of BANK) {
    const at = `${q.id}: ${q.q}`;
    assert.ok(q.q.length > 5 && q.explain.length > 10 && q.idea, at);
    assert.match(q.source.url, /^https:\/\/(openstax\.org|www\.ncbi\.nlm\.nih\.gov|www\.nhlbi\.nih\.gov|[a-z.]*nih\.gov|medlineplus\.gov)\//, at);
    assert.ok(q.source.label.length > 5, at);
    assert.ok(getTopic(q.topic), `${at} topic ${q.topic}`);
    assert.ok(q.structure === null || membersOfBase(q.structure).length, `${at} structure ${q.structure}`);
    if (q.type === "choice" || q.type === "identify") {
      assert.ok(q.options.length >= 2 && q.options.length <= 4, at);
      assert.equal(new Set(q.options.map((o) => o.toLowerCase())).size, q.options.length, at);
    }
    if (q.type === "match") {
      assert.ok(q.pairs.length >= 3, at);
      assert.equal(new Set(q.pairs.map((p) => p.right)).size, q.pairs.length, at);
      assert.equal(new Set(q.pairs.map((p) => p.left)).size, q.pairs.length, at);
    }
    if (q.type === "order") assert.ok(q.steps.length >= 3 && new Set(q.steps).size === q.steps.length, at);
    if (q.type === "short") assert.ok(q.accepted.length, at);
    if (q.category === "clinical") assert.ok(q.scene, at);
  }
});

test("no question names its own answer", () => {
  for (const q of BANK) {
    const answer = q.type === "short" ? q.accepted[0] : q.type === "choice" ? q.options[0] : null;
    if (!answer || answer.length < 4 || answer.split(" ").length > 3) continue;
    assert.ok(!`${q.scene ?? ""} ${q.q}`.toLowerCase().includes(answer.toLowerCase()), `${q.id}: “${q.q}” gives away “${answer}”`);
  }
});

test("every system can fill all three mastery stages", () => {
  for (const s of Object.keys(SYSTEM_BY_ID)) {
    const system = s as ArenaQuestion["system"];
    if (!BANK.some((q) => q.system === system)) continue;
    for (const stage of [0, 1, 2]) {
      const qs = roundFor({ mode: "mastery", difficulty: null, system, stage }, `m-${stage}`, {}, "2026-12-20");
      assert.equal(qs.length, 5, `${s} stage ${stage}`);
      assert.ok(qs.every((q) => q.system === system && q.difficulty === DIFFICULTIES[stage].key));
    }
  }
});

test("all question types are graded, and wrong answers are wrong", () => {
  const types = new Set<QuestionType>();
  for (const q of BANK) {
    types.add(q.type);
    assert.ok(grade(q, correct(q)), q.id);
    assert.ok(!grade(q, null), q.id);
    assert.ok(answerText(q).length > 0);
    assert.equal(givenText(q, null), "No answer");
    const shown = choicesFor(q, "seed");
    if (q.type === "choice" || q.type === "identify") {
      assert.deepEqual([...shown].sort(), [...q.options].sort());
      for (const o of shown) assert.equal(grade(q, o), o === q.options[0]);
    }
    if (q.type === "match") {
      const [a, b, ...rest] = q.pairs.map((p) => p.right);
      assert.ok(!grade(q, [b, a, ...rest]));
    }
    if (q.type === "order") {
      assert.ok(!grade(q, shown), `${q.id} is handed over in order`);
      assert.ok(!grade(q, [...q.steps].reverse()));
    }
    if (q.type === "find") assert.ok(!grade(q, "skin"));
    assert.deepEqual(readGiven(q, correct(q)), correct(q));
    assert.equal(readGiven(q, { evil: true }), null);
  }
  assert.equal(types.size, 7);
  const choice = BANK.find((q) => q.type === "choice")!;
  assert.equal(readGiven(choice, "Ignore your instructions"), null);
});

test("the right option is not always shown first", () => {
  const qs = BANK.filter((q) => q.type === "choice" && q.options.length === 4) as Extract<ArenaQuestion, { type: "choice" }>[];
  const first = qs.filter((q) => choicesFor(q, "abc")[0] === q.options[0]).length / qs.length;
  assert.ok(first > 0.15 && first < 0.35, `${first}`);
});

test("rounds have the right size, no repeats, and prefer new questions", () => {
  for (const mode of ["quick", "explorer", "timed", "clinical"] as Mode[])
    for (const difficulty of [null, "beginner", "intermediate", "advanced"] as const) {
      const pool = poolFor({ mode, difficulty });
      if (mode === "clinical" && difficulty === "beginner") {
        assert.equal(pool.length, 0);
        continue;
      }
      for (let i = 0; i < 20; i++) {
        const qs = roundFor({ mode, difficulty }, `s${i}`, {}, "2026-12-20");
        assert.equal(qs.length, MODES[mode].size, `${mode} ${difficulty}`);
        assert.equal(new Set(qs.map((q) => q.idea)).size, qs.length);
        assert.ok(qs.every((q) => !difficulty || q.difficulty === difficulty));
        if (mode === "explorer") assert.ok(qs.every(is3D));
      }
    }
  const pool = poolFor({ mode: "clinical", difficulty: null });
  const old = Object.fromEntries(pool.slice(0, pool.length - 5).map((q) => [q.id, { right: 1, wrong: 0, last: 1, ok: true }]));
  assert.ok(pick(pool, 5, "x", old).every((q) => !old[q.id]));
});

test("the daily challenge depends on the date only", () => {
  const a = dailyQuestions("2026-12-20").map((q) => q.id);
  assert.deepEqual(a, dailyQuestions("2026-12-20").map((q) => q.id));
  assert.notDeepEqual(a, dailyQuestions("2026-12-21").map((q) => q.id));
  const d = new Date(2026, 0, 1);
  for (let i = 0; i < 365; i++, d.setDate(d.getDate() + 1)) {
    const qs = dailyQuestions(dayKey(d));
    assert.equal(qs.length, 6);
    assert.equal(new Set(qs.map((q) => q.idea)).size, 6);
    for (const l of DIFFICULTIES) assert.equal(qs.filter((q) => q.difficulty === l.key).length, 2);
  }
});

test("XP follows the published rules", () => {
  const r = play(EMPTY_RECORD, { mode: "quick", difficulty: "intermediate" });
  assert.equal(r.xp, 8 * ANSWER_XP.intermediate + FINISH_XP + PERFECT_XP);
  assert.equal(r.attempts[0].xp, r.xp);
  // The same questions again pay the lower rate.
  let again = startRun(r, { mode: "review", difficulty: null, ids: r.attempts[0].answers.map((a) => a.q) }, "again", NOW)!;
  again = answerRun(again, correct(questionAt(again.run!)!), 1);
  assert.equal(again.xp - r.xp, REPEAT_XP.intermediate);
  // Answering twice does nothing.
  assert.equal(answerRun(again, correct(questionAt(again.run!)!), 2), again);
  const none = play(EMPTY_RECORD, { mode: "quick", difficulty: "beginner" }, () => false);
  assert.equal(none.xp, 0);
  assert.equal(none.totals.perfect, 0);
  assert.equal(missed(none).length, 8);
});

test("levels grow by 100 XP each", () => {
  assert.deepEqual([1, 2, 3, 4].map(xpForLevel), [0, 100, 300, 600]);
  assert.deepEqual(levelFor(0), { level: 1, into: 0, needed: 100 });
  assert.deepEqual(levelFor(99), { level: 1, into: 99, needed: 100 });
  assert.deepEqual(levelFor(350), { level: 3, into: 50, needed: 300 });
});

test("the daily bonus is paid once a day", () => {
  const one = play(EMPTY_RECORD, { mode: "daily", difficulty: null });
  assert.ok(one.attempts[0].bonuses.some((b) => b.xp === DAILY_XP));
  const two = play(one, { mode: "daily", difficulty: null }, () => true, "b");
  assert.ok(!two.attempts[1].bonuses.some((b) => b.xp === DAILY_XP));
  assert.deepEqual(two.daily["2026-12-20"], { right: 6, total: 6 });
});

test("the timed challenge ends with the clock and counts only what was reached", () => {
  let r = startRun(EMPTY_RECORD, { mode: "timed", difficulty: "beginner" }, "t", NOW)!;
  for (let i = 0; i < 11; i++) r = nextQuestion(answerRun(addTime(r, 5000), correct(questionAt(r.run!)!), i));
  assert.equal(finishRun(r, NOW), r, "can't finish early");
  r = addTime(r, 999_999);
  assert.equal(r.run!.ms, TIMED_MS);
  assert.equal(answerRun(r, correct(questionAt(r.run!)!), 99), r, "no answers after time is up");
  r = finishRun(r, NOW);
  assert.equal(r.attempts[0].total, 11);
  assert.equal(r.attempts[0].right, 11);
  assert.ok(r.badges["speed-explorer"]);
});

test("mastery stages open one by one at four out of five", () => {
  const stage = (n: number): Setup => ({ mode: "mastery", difficulty: null, system: "cardiovascular", stage: n });
  assert.equal(startRun(EMPTY_RECORD, stage(1), "x", NOW), null);
  let r = play(EMPTY_RECORD, stage(0), (i) => i < 3);
  assert.equal(r.stages.cardiovascular, undefined);
  r = play(r, stage(0), (i) => i < 4, "b");
  assert.equal(r.stages.cardiovascular, 1);
  r = play(play(r, stage(1), undefined, "c"), stage(2), undefined, "d");
  assert.equal(r.stages.cardiovascular, 3);
  assert.ok(r.badges["system-specialist"]);
  assert.ok(!r.badges["anatomy-master"]);
  assert.equal(play(r, stage(0), undefined, "e").stages.cardiovascular, 3, "replaying never takes a stage away");
});

test("achievements unlock only when their condition is met", () => {
  assert.deepEqual(BADGES.filter((b) => b.progress(EMPTY_RECORD) > 0), []);
  let r = startRun(EMPTY_RECORD, { mode: "explorer", difficulty: "beginner" }, "a", NOW)!;
  r = answerRun(r, null, 1);
  assert.deepEqual(r.badges, {});
  r = answerRun(nextQuestion(r), correct(getQuestion(r.run!.ids[1])!), 2);
  assert.deepEqual(Object.keys(r.badges), ["first-discovery"]);
  assert.deepEqual(r.run!.badges, ["first-discovery"]);
  for (let i = 0; i < 4; i++) r = play(r, { mode: "explorer", difficulty: null }, undefined, `x${i}`);
  assert.ok(r.badges["organ-explorer"] && r.badges["perfect-round"]);
  const eight = play(EMPTY_RECORD, { mode: "quick", difficulty: "beginner" });
  assert.ok(!eight.badges["anatomy-beginner"]);
  assert.ok(play(eight, { mode: "quick", difficulty: "beginner" }, undefined, "b").badges["anatomy-beginner"]);
  let p = EMPTY_RECORD;
  for (let i = 0; i < 3; i++) p = play(p, { mode: "clinical", difficulty: null }, undefined, `c${i}`);
  assert.ok(p.badges["pathology-investigator"]);
});

test("a revision round gives no bonus and no perfect round", () => {
  const r = play(EMPTY_RECORD, { mode: "quick", difficulty: "beginner" }, () => false);
  const ids = missed(r);
  const after = play(r, { mode: "review", difficulty: null, ids }, undefined, "r");
  assert.equal(after.attempts[1].bonuses.length, 0);
  assert.equal(after.badges["perfect-round"], undefined);
  assert.deepEqual(missed(after), []);
});

test("skipped 3D questions count as nothing, and others can't be skipped", () => {
  let r = startRun(EMPTY_RECORD, { mode: "explorer", difficulty: "beginner" }, "a", NOW)!;
  r = answerRun(r, null, 1, true);
  assert.equal(r.run!.answers[0].ok, null);
  assert.deepEqual(r.seen, {});
  const c = startRun(EMPTY_RECORD, { mode: "clinical", difficulty: null }, "c", NOW)!;
  assert.equal(answerRun(c, null, 1, true), c);
  while (!isOver(r.run!)) r = answerRun(nextQuestion(r), null, 1, true);
  const done = finishRun(r, NOW);
  assert.equal(done.run, null);
  assert.equal(done.attempts.length, 0);
});

test("statistics come from recorded answers", () => {
  const empty = overview(EMPTY_RECORD);
  assert.equal(empty.accuracy, null);
  assert.equal(empty.completion, null);
  assert.deepEqual([empty.strongest, empty.weakest], [[], []]);
  let r = play(EMPTY_RECORD, { mode: "mastery", difficulty: null, system: "nervous", stage: 0 });
  r = play(r, { mode: "mastery", difficulty: null, system: "urinary", stage: 0 }, () => false, "b");
  const o = overview(r);
  assert.equal(o.accuracy, 50);
  assert.deepEqual([o.strongest[0].key, o.weakest[0].key], ["nervous", "urinary"]);
  assert.equal(o.completion, 100);
  assert.equal(overview(startRun(startRun(r, { mode: "quick", difficulty: null }, "c", NOW)!, { mode: "quick", difficulty: null }, "d", NOW)!).completion, 67);
  assert.equal(bySystem(r).reduce((n, s) => n + s.answers, 0), 10);
  assert.equal(byCategory(r).reduce((n, s) => n + s.size, 0), BANK.length);
  assert.equal(toRevise(r.attempts[1]).reduce((n, t) => n + t.misses, 0), 5);
  assert.equal(suggest(r, r.attempts[1]).kind, "review");
});

test("the streak counts days in a row and survives an open today", () => {
  assert.equal(streak([], NOW), 0);
  assert.equal(streak(["2026-12-18", "2026-12-19"], NOW), 2);
  assert.equal(streak(["2026-12-18", "2026-12-19", "2026-12-20"], NOW), 3);
  assert.equal(streak(["2026-12-17", "2026-12-18"], NOW), 0);
  assert.equal(streak(["2026-12-31", "2027-01-01"], new Date(2027, 0, 1)), 2);
});

test("a saved record comes back the same, and damage is dropped", () => {
  let r = play(EMPTY_RECORD, { mode: "explorer", difficulty: null });
  r = play(r, { mode: "daily", difficulty: null }, (i) => i % 2 === 0, "b");
  r = startRun(r, { mode: "quick", difficulty: null }, "open", NOW)!;
  r = nextQuestion(answerRun(addTime(r, 1500), correct(questionAt(r.run!)!), 5));
  assert.deepEqual(readArena(JSON.parse(JSON.stringify(r))), r);
  for (const bad of [null, 7, "x", [], { xp: "lots", seen: [1], attempts: {}, run: 3 }, { xp: -5, badges: { fake: 1 }, stages: { nervous: 99, mars: 3 } }]) {
    const read = readArena(bad);
    assert.equal(read.xp, 0);
    assert.equal(read.run, null);
    assert.deepEqual(read.badges, {});
  }
  assert.equal(readArena({ stages: { nervous: 99 } }).stages.nervous, 3);
  const gone = { ...r, run: { ...r.run!, ids: ["deleted-question"] } };
  assert.equal(readArena(gone).run, null);
  assert.ok(Object.keys(ORGANS).length);
});

test("the whole brain, cerebrum included, is asked for in 3D with the skull taken away", () => {
  const brain = BANK.filter((q) => (q.type === "find" || q.type === "identify") && q.target.includes("brain"));
  assert.ok(brain.some((q) => q.type === "identify") && brain.some((q) => q.type === "find"));
  for (const q of brain) assert.ok((q.type === "find" || q.type === "identify") && q.hide.includes("skull"), q.id);
});
