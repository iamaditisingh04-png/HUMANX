import assert from "node:assert/strict";
import { test } from "node:test";
import { DISEASE_PROFILES } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { getTopic } from "@/data/topics";
import { poolFor, roundFor } from "@/features/challenge-arena/engine";
import { arenaQuestionsFor, structureLinks } from "@/lib/anatomy/crossWorld";
import { returnLabel, safeReturn, withReturn } from "@/lib/navigation";

const worlds = (organ: string, from?: Parameters<typeof structureLinks>[1]) => structureLinks(organ, from).map((l) => l.world);

test("the heart can be followed into every world that has content for it", () => {
  const links = structureLinks("heart", { path: "/explorer", query: "focus=heart", world: "explorer" });
  assert.deepEqual([...new Set(links.map((l) => l.world))], ["living", "dissection", "pathology", "arena", "immersive", "research"]);
  assert.ok(links.some((l) => l.href.startsWith("/living?sim=heartbeat&back=")));
  assert.ok(links.some((l) => l.world === "pathology" && l.href.includes("id=atherosclerosis")));
  for (const l of links.filter((x) => x.world !== "immersive")) assert.equal(new URL(l.href, "http://x").searchParams.get("back"), "/explorer?focus=heart", l.href);
  assert.ok(links.find((l) => l.world === "immersive")!.href.includes("focus=heart"));
});

test("paired structures share their base; nothing is listed without content", () => {
  // Left and right kidney reach the same conditions and the same Arena questions.
  const left = structureLinks("kidney_left").filter((l) => l.world === "pathology").map((l) => l.label);
  const right = structureLinks("kidney_right").filter((l) => l.world === "pathology").map((l) => l.label);
  assert.deepEqual(left, right);
  assert.ok(left.length > 0);
  assert.equal(arenaQuestionsFor("kidney_left").length, arenaQuestionsFor("kidney_right").length);
  // Every condition listed really names the structure among its affected ids.
  for (const id of Object.keys(ORGANS))
    for (const l of structureLinks(id).filter((x) => x.world === "pathology")) {
      const d = DISEASE_PROFILES.find((p) => p.name === l.label)!;
      assert.ok(d.affected.some((a) => a.id === id || a.id.replace(/_(left|right)$/, "") === id.replace(/_(left|right)$/, "")), `${id} → ${d.id}`);
    }
  assert.deepEqual(structureLinks("unicorn"), []);
  assert.ok(!worlds("skin").includes("research") || getTopic("organ:skin"), "research only where a MeSH heading is mapped");
});

test("Arena practice rounds draw only that structure's questions", () => {
  const pool = poolFor({ mode: "focus", difficulty: null, topic: "organ:heart" });
  assert.ok(pool.length > 0 && pool.every((q) => q.topic === "organ:heart"));
  const round = roundFor({ mode: "focus", difficulty: null, topic: "organ:heart" }, "seed", {}, "2026-12-22");
  assert.ok(round.length > 0 && round.length <= 10 && round.every((q) => q.topic === "organ:heart"));
  assert.deepEqual(poolFor({ mode: "focus", difficulty: null }), [], "no topic, no questions");
});

test("return links: only HUMANX pages, labelled by world", () => {
  assert.equal(withReturn("/living?sim=heartbeat", "/explorer?focus=heart"), "/living?sim=heartbeat&back=%2Fexplorer%3Ffocus%3Dheart");
  assert.equal(withReturn("/living", "https://evil.example"), "/living");
  assert.equal(returnLabel("/explorer?focus=heart"), "Body Explorer");
  assert.equal(returnLabel("/research/paper/pmid-1"), "Research Lab");
  assert.equal(safeReturn("/learning"), "/learning");
});

test("every page belongs to the right world, from one map", async () => {
  const { worldOfRoute, WORLDS } = await import("@/data/worlds");
  assert.equal(worldOfRoute("/explorer")?.id, "body-explorer");
  assert.equal(worldOfRoute("/tour")?.id, "body-explorer");
  assert.equal(worldOfRoute("/research/paper/pmid-1")?.id, "research-lab");
  assert.equal(worldOfRoute("/studio/courses/abc")?.id, "courses");
  assert.equal(worldOfRoute("/researcher"), null, "prefix must end at a path segment");
  assert.equal(worldOfRoute("/learning"), null);
  // Without Supabase settings (as in tests), account-only worlds say so instead of claiming to work.
  assert.deepEqual(WORLDS.filter((w) => w.status === "setup").map((w) => w.id), ["classroom", "courses"]);
  assert.equal(new Set(WORLDS.map((w) => w.index)).size, WORLDS.length);
});

test("pick up again: recent structures from real exploration events, one per structure", async () => {
  const { recentStructures } = await import("@/features/progress/recent");
  const ev = (topic: string, kind = "explored") => ({ id: crypto.randomUUID(), kind, ref: topic, topic, system: null, correct: null, score: null, world: "explorer", at: Date.now() }) as never;
  const list = recentStructures([ev("organ:heart"), ev("organ:kidney"), ev("organ:heart"), ev("disease:asthma"), ev("organ:liver", "tutor_question"), ev("organ:unicorn")]);
  assert.deepEqual(list, ["organ:heart", "organ:kidney"]);
});
