import assert from "node:assert/strict";
import { test } from "node:test";
import { comparisonRef, fromRow, toRow, validateEvent, type EventInput, type LearningEvent } from "@/features/progress/events";
import { achievementsOf, analyticsOf, eventTitle, masteryOf, recentOf, recommendationsOf, revisionQueue, streakOf, xpOf } from "@/features/progress/engine";
import { isDuplicate } from "@/features/progress/recorder";
import { worldOfPath } from "@/features/progress/worlds";

const NOW = Date.UTC(2026, 11, 22, 12);
const DAY = 86_400_000;
let n = 0;
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, "0")}`;
function ev(e: Omit<EventInput, "id" | "at" | "world"> & { at?: number; world?: EventInput["world"] }): LearningEvent {
  const v = validateEvent({ ...e, world: e.world ?? "research", id: id(), at: e.at ?? NOW }, NOW);
  if ("error" in v) throw new Error(`${v.error}: ${JSON.stringify(e)}`);
  return v;
}
const check = (ref: string, score: number, at = NOW) => ev({ kind: "research_knowledge_check_completed", ref, score, at });

test("research events: accepted with real paper ids, topic kept only if it is a HUMANX topic", () => {
  const e = ev({ kind: "paper_opened", ref: "pmid-39895436", topic: "organ:heart" });
  assert.equal(e.topic, "organ:heart");
  assert.equal(e.system, "cardiovascular");
  assert.equal(ev({ kind: "abstract_reviewed", ref: "pmc-PMC1234567", topic: "organ:unicorn" }).topic, null);
  assert.equal(ev({ kind: "paper_comparison_completed", ref: "pmid-1+pmid-2" }).ref, "pmid-1+pmid-2");
  assert.equal(check("nbk-NBK1", 0.5).score, 0.5);
  assert.equal(worldOfPath("/research/paper/pmid-1"), "research");
  assert.equal(worldOfPath("/research"), "research");
});

test("research events: invalid ones are refused", () => {
  const ok = { id: id(), kind: "paper_opened", ref: "pmid-1", world: "research", at: NOW };
  const bad: [string, unknown][] = [
    ["outside the Research Lab", { ...ok, world: "explorer" }],
    ["a DOI is not a paper id", { ...ok, ref: "10.1000/abc" }],
    ["note text as a reference", { ...ok, kind: "research_notes_created", ref: "my thoughts on this trial" }],
    ["made-up id", { ...ok, ref: "pmid-0" }],
    ["one-paper comparison", { ...ok, kind: "paper_comparison_completed", ref: "pmid-1" }],
    ["unsorted comparison", { ...ok, kind: "paper_comparison_completed", ref: "pmid-2+pmid-1" }],
    ["duplicate in comparison", { ...ok, kind: "paper_comparison_completed", ref: "pmid-1+pmid-1" }],
    ["five-paper comparison", { ...ok, kind: "paper_comparison_completed", ref: "pmid-1+pmid-2+pmid-3+pmid-4+pmid-5" }],
    ["check without score", { ...ok, kind: "research_knowledge_check_completed" }],
    ["check score out of range", { ...ok, kind: "research_knowledge_check_completed", score: 1.5 }],
  ];
  for (const [why, raw] of bad) assert.ok("error" in validateEvent(raw, NOW), why);
  assert.equal(comparisonRef(["pmid-2", "pmid-1", "pmid-2"]), "pmid-1+pmid-2");
  assert.equal(comparisonRef(["pmid-1", "10.1/x"]), null);
  // The longest possible comparison fits the 80-character reference column.
  assert.ok(comparisonRef(["pmc-PMC1234567890", "ppr-PPR1234567890", "nbk-NBK1234567890", "pmc-PMC1234567891"])!.length <= 80);
});

test("existing event kinds still validate, and stored rows keep their topic", () => {
  assert.ok(!("error" in validateEvent({ id: id(), kind: "explored", ref: "organ:heart", world: "explorer", at: NOW }, NOW)));
  assert.ok(!("error" in validateEvent({ id: id(), kind: "tutor_question", ref: "organ:heart", world: "research", at: NOW }, NOW)));
  const e = ev({ kind: "abstract_reviewed", ref: "pmid-7", topic: "organ:liver" });
  assert.deepEqual(fromRow(toRow(e)), e);
});

test("duplicates: reading activity once per paper per day; knowledge checks always count", () => {
  const first = ev({ kind: "paper_opened", ref: "pmid-1" });
  assert.equal(isDuplicate(ev({ kind: "paper_opened", ref: "pmid-1" }), [first]), true);
  assert.equal(isDuplicate(ev({ kind: "paper_opened", ref: "pmid-2" }), [first]), false);
  assert.equal(isDuplicate(ev({ kind: "paper_opened", ref: "pmid-1" }), [ev({ kind: "paper_opened", ref: "pmid-1", at: NOW - DAY })]), false, "a new day counts again");
  assert.equal(isDuplicate(check("pmid-1", 1), [check("pmid-1", 0.5)]), false);
});

test("reading is activity, not understanding: research never changes anatomy mastery or revision", () => {
  const reading = [ev({ kind: "paper_opened", ref: "pmid-1", topic: "organ:heart" }), ev({ kind: "abstract_reviewed", ref: "pmid-1", topic: "organ:heart" }), check("pmid-1", 0, NOW)];
  assert.deepEqual(masteryOf(reading), []);
  assert.deepEqual(revisionQueue(reading, NOW), []);
  const a = analyticsOf(reading, NOW);
  assert.equal(a.assessment.answers, 0, "anatomy answers unaffected");
  assert.deepEqual(a.research, { papers: 1, abstracts: 1, notes: 0, comparisons: 0, checks: 1, checkAverage: 0 });
  assert.equal(a.activity.total, 2, "the knowledge check is an assessment, not activity");
});

test("XP and streaks: once per paper; merely opening papers earns nothing and keeps no streak", () => {
  const opened = [ev({ kind: "paper_opened", ref: "pmid-1" }), ev({ kind: "paper_opened", ref: "pmid-2" })];
  assert.equal(xpOf(opened), 0);
  assert.equal(streakOf(opened, NOW).current, 0);
  const done = [check("pmid-1", 1), check("pmid-1", 1), ev({ kind: "abstract_reviewed", ref: "pmid-1" }), ev({ kind: "abstract_reviewed", ref: "pmid-1", at: NOW - DAY })];
  assert.equal(xpOf(done), 12);
  assert.equal(streakOf(done, NOW).current, 2);
});

test("recommendations: retry weak reading exercises a day later; test what you read about", () => {
  const weak = check("pmid-9", 1 / 3, NOW - DAY);
  const recs = recommendationsOf([weak], NOW);
  const retry = recs.find((r) => r.id === "reread:pmid-9");
  assert.ok(retry, "suggested a day later");
  assert.equal(retry.href, "/research/paper/pmid-9");
  assert.ok(!recommendationsOf([check("pmid-9", 1 / 3, NOW)], NOW).some((r) => r.id.startsWith("reread")), "not on the same day");
  assert.ok(!recommendationsOf([weak, check("pmid-9", 1, NOW - DAY + 1000)], NOW).some((r) => r.id.startsWith("reread")), "latest attempt counts");
  const read = recommendationsOf([ev({ kind: "abstract_reviewed", ref: "pmid-3", topic: "organ:heart" })], NOW).find((r) => r.id === "assess:explored");
  assert.match(read?.reason ?? "", /Heart/);
});

test("Evidence Reader needs good scores on 3 different papers", () => {
  const er = (events: LearningEvent[]) => achievementsOf(events).find((a) => a.id === "evidence-reader")!;
  assert.equal(er([check("pmid-1", 1), check("pmid-1", 1), check("pmid-2", 1)]).earned, false, "same paper twice counts once");
  assert.equal(er([check("pmid-1", 1), check("pmid-2", 0.5), check("pmid-3", 1)]).earned, false, "a weak check does not count");
  const got = er([check("pmid-1", 1), check("pmid-2", 2 / 3), check("pmid-3", 1)]);
  assert.equal(got.earned, true);
  assert.equal(got.evidence, "PMID 1, PMID 2, PMID 3");
});

test("history lines name papers by identifier and link back to them", () => {
  const events = [ev({ kind: "paper_opened", ref: "pmid-5", at: NOW - 2000 }), ev({ kind: "paper_comparison_completed", ref: "pmc-PMC1+pmid-5", at: NOW - 1000 }), check("pmid-5", 0.75)];
  const recent = recentOf(events, eventTitle);
  assert.deepEqual(recent.map((r) => r.text), ["Reading exercises on PMID 5 (75%)", "Compared PMC1 and PMID 5", "Opened PMID 5"]);
  assert.deepEqual(recent.map((r) => r.href), ["/research/paper/pmid-5", "/research?tab=compare", "/research/paper/pmid-5"]);
});
