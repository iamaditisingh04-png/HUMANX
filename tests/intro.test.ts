import assert from "node:assert/strict";
import { test } from "node:test";
import { INTRO_TOTAL, introAt, keys, SHOTS, STILL_TOTAL, textAt, TITLE_TOTAL, type IntroMode } from "@/features/world-hub/intro/timeline";

test("the last frame of the opening is the World Hub at rest", () => {
  const end = introAt(INTRO_TOTAL);
  for (const v of Object.values(end.reveal)) assert.equal(v, 1);
  assert.deepEqual([end.key, end.rim, end.particles], [1, 1, 1]);
  assert.deepEqual([end.flow, end.signals, end.motion, end.heartGlow], [0, 0, 0, 0]);
  assert.equal(end.scan, null);
  // The hub's own camera framing (REST_POS / LOOK in HubScene).
  assert.deepEqual(SHOTS[SHOTS.length - 1], { t: INTRO_TOTAL, pos: [0, 0.98, 4.5], look: [0, 0.9, 0] });
});

test("the systems arrive in order: silhouette, skeleton, heart, lungs, nervous system, the rest", () => {
  const first = (k: keyof ReturnType<typeof introAt>["reveal"]) => {
    for (let t = 0; t <= INTRO_TOTAL; t += 0.05) if (introAt(t).reveal[k] > 0.5) return t;
    return Infinity;
  };
  const order = (["skin", "skeleton", "vessels", "lungs", "nervous", "rest"] as const).map(first);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(introAt(1).reveal.skeleton === 0 && introAt(1).reveal.heart > 0, "only the heart in the dark");
});

test("every value stays in range and changes smoothly", () => {
  let prev = introAt(0);
  for (let t = 0.02; t <= INTRO_TOTAL; t += 0.02) {
    const f = introAt(t);
    for (const [k, v] of Object.entries(f.reveal)) {
      assert.ok(v >= 0 && v <= 1, `${k} ${t}`);
      assert.ok(Math.abs(v - prev.reveal[k as keyof typeof f.reveal]) < 0.05, `${k} jumps at ${t}`);
    }
    prev = f;
  }
});

test("each version ends with nothing left on screen", () => {
  const totals: Record<IntroMode, number> = { full: INTRO_TOTAL, title: TITLE_TOTAL, still: STILL_TOTAL };
  for (const [mode, total] of Object.entries(totals) as [IntroMode, number][]) {
    const end = textAt(mode, total);
    assert.equal(end.overlay, 0, mode);
    assert.equal(end.cover, 0, mode);
    // The title has been shown completely before that.
    assert.ok(textAt(mode, total - (mode === "still" ? 1 : 2.2)).letters.every((l) => l === 1), mode);
  }
  assert.equal(textAt("full", 0).cover, 1, "playback starts from dark");
});

test("keys interpolates between stops and holds outside them", () => {
  const k = [[1, 0], [2, 10]] as const;
  assert.equal(keys(0, k), 0);
  assert.equal(keys(1.5, k), 5);
  assert.equal(keys(3, k), 10);
});
