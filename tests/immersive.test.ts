import assert from "node:assert/strict";
import { test } from "node:test";
import { calibrate, type HandSample } from "@/features/gesture-control/calibration";
import { checkFor } from "@/features/immersive/check";
import { immersiveHref, readOrigin } from "@/features/immersive/routes";
import { placeLabels } from "@/features/immersive/spatial";
import { answerText } from "@/features/challenge-arena/engine";
import { baseName, membersOfBase, ORGAN_BASES } from "@/data/topics";

test("the way back only ever leads to HUMANX's own pages", () => {
  assert.equal(readOrigin("/diseases?id=asthma").href, "/diseases?id=asthma");
  assert.equal(readOrigin("/explorer?focus=liver").title, "Body Explorer");
  for (const bad of [null, "", "https://evil.example/", "//evil.example/x", "/\\evil.example", "javascript:alert(1)", "/admin", "/immersive"]) assert.equal(readOrigin(bad).href, "/", String(bad));
});

test("links into Immersive Mode carry the page and a real structure only", () => {
  assert.equal(immersiveHref({ path: "/" }), "/immersive");
  assert.equal(immersiveHref({ path: "/explorer", query: "?focus=heart", focus: "heart" }), "/immersive?from=%2Fexplorer%3Ffocus%3Dheart&focus=heart");
  assert.equal(immersiveHref({ path: "/library", focus: "not_an_organ" }), "/immersive?from=%2Flibrary");
  assert.equal(readOrigin(new URLSearchParams(immersiveHref({ path: "/living" }).split("?")[1]).get("from")).href, "/living");
});

const samples = (n: number, f: (i: number) => HandSample) => Array.from({ length: n }, (_, i) => f(i));

test("calibration fits the pinch between a person's open and closed hand", () => {
  const open = samples(30, () => ({ pinch: 0.9, x: 0.5, open: true }));
  const pinched = samples(30, () => ({ pinch: 0.15, x: 0.5, open: false }));
  const sweep = samples(30, (i) => ({ pinch: 0.9, x: 0.35 + (i / 29) * 0.3, open: true }));
  const fit = calibrate(open, pinched, sweep)!;
  assert.equal(fit.pinchThreshold, 0.4); // a third of the way from 0.15 to 0.9
  assert.equal(fit.rotateSensitivity, 2.7); // 0.75 / reach (0.28 between the 5th and 95th percentile): a small reach turns further
  // A wide reach needs less sensitivity.
  assert.ok(calibrate(open, pinched, samples(30, (i) => ({ pinch: 0.9, x: 0.1 + (i / 29) * 0.8, open: true })))!.rotateSensitivity <= 1.1);
});

test("calibration refuses too little data or poses that look alike", () => {
  const open = samples(30, () => ({ pinch: 0.5, x: 0.5, open: true }));
  assert.equal(calibrate(open, samples(30, () => ({ pinch: 0.45, x: 0.5, open: false })), open), null);
  assert.equal(calibrate(open.slice(0, 5), open, open), null);
});

test("labels never overlap and stay on screen", () => {
  const boxes = Array.from({ length: 8 }, (_, i) => ({ x: 400 + (i % 2 ? 30 : -30), y: 300 + i * 4, depth: 3 + i * 0.05, width: 90, side: 1 as const }));
  const placed = placeLabels(boxes, 800, 600);
  for (const side of [-1, 1]) {
    const ys = placed.filter((p) => p.side === side).map((p) => p.y).sort((a, b) => a - b);
    ys.forEach((y, i) => i && assert.ok(y - ys[i - 1] >= 27.9, `${side}: ${ys}`));
  }
  for (const p of placed) assert.ok(p.y >= 0 && p.y <= 600 && p.near >= 0 && p.near <= 1);
  assert.equal(placed[0].near, 1);
});

test("a spatial check never asks a question whose answer is the structure's own name", () => {
  for (const b of ORGAN_BASES.filter((x) => x !== "spinal_cord")) {
    const items = checkFor(b, "t");
    assert.ok(items.length >= 1, b);
    const name = baseName(membersOfBase(b)[0]).toLowerCase();
    for (const { q } of items) {
      assert.equal(q.structure, b);
      if (q.type === "choice") assert.ok(!answerText(q).toLowerCase().includes(name), q.id);
    }
    assert.equal(new Set(items.map((i) => i.q.idea)).size, items.length, b);
  }
});
