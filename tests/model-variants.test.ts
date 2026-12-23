import assert from "node:assert/strict";
import { test } from "node:test";
import { DISEASE_PROFILES } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { baseOf } from "@/data/topics";
import { blockHref, readCourse } from "@/features/courses/model";
import { MUSCLES, PATHWAYS, SIMS } from "@/features/living-human/content";
import { explodeVector } from "@/features/dissection/layers";
import { AVAILABLE_VARIANTS, inModel, modelOf, variantFor, variantsWith } from "@/lib/modelConfig";
import { COMPARISONS, sizeOf } from "@/features/compare/content";
import { bodiesFor, dailyQuestions, roundFor } from "@/features/challenge-arena/engine";
import { readPatch, readState, withBody } from "@/features/classroom/model";
import { SEQUENCES } from "@/features/dissection/content/sequences";
import { useProgress } from "@/features/progress/recorder";
import { TOURS } from "@/features/tour-guide/tourSteps";
import { openVariant } from "@/lib/openVariant";
import { openBodyWith, useAnatomyStore } from "@/lib/store";
import { questionReference, readContext } from "@/lib/tutor/context";
// @ts-expect-error plain JavaScript build script
import { FILES, readManifest } from "../scripts/build-model-manifest.mjs";

test("every manifest matches its model file exactly", async () => {
  assert.ok(AVAILABLE_VARIANTS.length > 0);
  for (const variant of AVAILABLE_VARIANTS) {
    const source = modelOf(variant)!;
    assert.equal(source.variant, variant);
    assert.equal(`public${source.url}`, FILES[source.id]);
    const { only, ...measured } = source.manifest!;
    assert.deepEqual(measured, await readManifest(source.id), "run npm run build:manifest");
    for (const other of AVAILABLE_VARIANTS) if (other !== variant) assert.ok(only.every((id) => !inModel(other, id)));
  }
});

test("every structure in a model has real geometry, a description, credit and a place in the exploded view", () => {
  for (const variant of AVAILABLE_VARIANTS) {
    const source = modelOf(variant)!;
    assert.ok(source.attribution && source.licenseUrl);
    for (const [id, s] of Object.entries(source.manifest!.structures)) {
      assert.ok(s.vertices > 2 && s.triangles > 0, id);
      assert.ok(s.min.every((v, i) => v < s.max[i]), id);
      assert.ok(ORGANS[id], `${id} has no entry in organs.ts`);
      if (id !== "skin") assert.ok(explodeVector(id).some(Boolean), `${id} has no explode offset`);
    }
    // Adult body standing on the floor, in metres.
    const { min, max } = source.manifest!.structures.skin;
    assert.ok(Math.abs(min[1]) < 0.05 && max[1] > 1.4 && max[1] < 2.1, `height ${min[1]}..${max[1]}`);
  }
});

test("a structure without geometry is never reported as present", () => {
  assert.equal(inModel("male", "heart"), true);
  assert.equal(inModel("male", "spinal_cord"), false);
  assert.equal(inModel("male", "uterus"), false);
  assert.ok(modelOf("female")!.manifest!.only.includes("uterus") && modelOf("male")!.manifest!.only.includes("prostate"));
  for (const gone of ["vulva", "clitoris"]) assert.ok(AVAILABLE_VARIANTS.every((v) => !inModel(v, gone)), "never claimed without geometry");
  assert.equal(inModel("male", "toString"), false);
});

test("a variant without a model cannot be opened, and changes nothing", () => {
  const s = useAnatomyStore.getState();
  s.select("heart");
  for (const v of ["male", "female"] as const) {
    if (modelOf(v)) continue;
    const before = useAnatomyStore.getState();
    assert.equal(before.setVariant(v), false);
    assert.equal(useAnatomyStore.getState(), before);
  }
  assert.equal(s.setVariant("male"), true);
  assert.equal(useAnatomyStore.getState().selectedId, "heart");
});

test("the tutor is told which body is open, and only what is in it", async () => {
  assert.equal(readContext({ variant: "<b>x" }).variant, "male");
  const ctx = readContext({ world: "body-explorer", systemId: "nervous", variant: "male" });
  const ref = await questionReference("What does the nervous system do?", ctx);
  assert.match(ref.view, /3D body model: Adult male/);
  assert.match(ref.text, /Structures in the open 3D model \(male\): Brain\./);
  const her = await questionReference("What does the reproductive system do?", readContext({ world: "body-explorer", systemId: "reproductive", variant: "female" }));
  assert.match(her.view, /3D body model: Adult female/);
  assert.match(her.text, /Structures in the open 3D model \(female\): Uterus, Cervix, Ovary/);
  assert.doesNotMatch(her.text, /open 3D model[^.]*Prostate/);
});

test("switching body clears the view, and never the learning record", () => {
  const s = useAnatomyStore.getState();
  s.setVariant("male");
  s.setLoadedIds(["heart", "prostate"]);
  s.select("prostate");
  s.toggleHidden("heart");
  s.setHighlight(["heart"]);
  const record = JSON.stringify(useProgress.getState().events);
  openBodyWith(["heart"]);
  assert.equal(useAnatomyStore.getState().variant, "male", "the open body is kept when it has the structure");
  openBodyWith(["uterus"]);
  const now = useAnatomyStore.getState();
  assert.equal(now.variant, "female");
  assert.equal(openVariant.current, "female");
  assert.deepEqual([now.selectedId, now.loadedIds.length, now.hiddenIds.size, now.highlightIds.length, now.model.status], [null, 0, 0, 0, "loading"]);
  assert.equal(now.model.active.id, "female");
  assert.equal(JSON.stringify(useProgress.getState().events), record);
  now.setVariant("male");
});

test("guides and tours only name structures that some body has, and body-specific ones name theirs", () => {
  for (const s of SEQUENCES) {
    const bodies = variantsWith(s.requires);
    assert.ok(bodies.length, s.id);
    for (const step of s.steps) {
      for (const b of bodies) assert.ok(step.frame.every((id) => inModel(b, id)), `${s.id}: ${step.title}`);
      assert.ok(!step.highlight.some((id) => step.hide.includes(id)), `${s.id}: ${step.title} hides what it highlights`);
    }
  }
  for (const t of Object.values(TOURS)) if (t.variant) for (const st of t.steps) assert.ok(st.focus.every((id) => inModel(t.variant!, id)), `${t.id}: ${st.title}`);
});

test("a round started on one body stays on it, and the daily challenge works on both", () => {
  for (const body of AVAILABLE_VARIANTS)
    for (let i = 0; i < 40; i++) for (const q of roundFor({ mode: "explorer", difficulty: null }, `r${i}`, {}, "2026-12-23", body)) assert.ok(bodiesFor(q).includes(body), q.id);
  for (let d = 1; d <= 28; d++) for (const q of dailyQuestions(`2027-01-${String(d).padStart(2, "0")}`)) assert.equal(bodiesFor(q).length, AVAILABLE_VARIANTS.length, q.id);
});

test("a shared room names one body, checked on both ends", () => {
  assert.equal(readState({}).variant, "male", "rooms from before this feature");
  assert.equal(readState({ variant: "female" }).variant, "female");
  assert.equal(readState({ variant: "x" }).variant, "male");
  assert.deepEqual(readPatch({ variant: "female" }), { variant: "female" });
  assert.ok("error" in readPatch({ variant: "robot" }));
  assert.deepEqual(withBody({ selected: "uterus" }, ["uterus"], "male"), { selected: "uterus", variant: "female" });
  assert.deepEqual(withBody({ selected: "heart" }, ["heart"], "female"), { selected: "heart" });
});

test("the comparison shows only what each model has", () => {
  for (const c of COMPARISONS) {
    for (const v of ["female", "male"] as const) assert.ok(c.show[v].length && c.show[v].every((id) => inModel(v, id)), `${c.id} ${v}`);
    if (c.measure) for (const v of ["female", "male"] as const) assert.ok(sizeOf(v, c.measure.ids)!.every((n) => n > 0 && n < 250));
    assert.ok(c.variation && c.sources.length);
  }
});

test("the remembered body is restored before a link or a question chooses one", async () => {
  const saved = new Map([["humanx-body", "female"]]);
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) } });
  // A fresh page: the store module is loaded again.
  const fresh = (await import(`${new URL("../src/lib/store.ts", import.meta.url).href}?fresh`)) as typeof import("@/lib/store");
  assert.equal(fresh.useAnatomyStore.getState().variant, "male");
  assert.equal(fresh.currentBody(), "female", "decided from the saved choice, not the default");
  fresh.openBody("male");
  fresh.restoreVariant();
  assert.equal(fresh.useAnatomyStore.getState().variant, "male", "a late restore cannot undo what a question chose");
  assert.equal(saved.get("humanx-body"), "female", "and the student's own choice is kept");
});

test("every condition in the Pathology Lab can be shown on both bodies, on the organ it mainly affects", () => {
  for (const d of DISEASE_PROFILES)
    for (const v of AVAILABLE_VARIANTS) assert.ok(d.affected.some((a) => a.role === "primary" && inModel(v, a.id)), `${d.id} on the ${v} body`);
});

test("every simulation finds the structures it needs on both bodies", () => {
  for (const v of AVAILABLE_VARIANTS) {
    for (const s of SIMS) assert.ok([...s.highlight, ...s.frame.organIds].every((id) => inModel(v, id)), `${s.id} on the ${v} body`);
    for (const p of PATHWAYS) assert.ok([...p.highlight, ...p.frame].every((id) => inModel(v, id)), `${p.id} on the ${v} body`);
    for (const m of Object.values(MUSCLES)) assert.ok([...m.highlight, ...m.frame].every((id) => inModel(v, id)), `${m.highlight[0]} on the ${v} body`);
  }
});

test("a condition, tour or lesson about one organ never lands on a body without it", () => {
  for (const o of Object.keys(ORGANS)) {
    if (!variantsWith([o]).length) continue;
    for (const open of AVAILABLE_VARIANTS) assert.ok(inModel(variantFor([o], open), o), `${o} from the ${open} body`);
  }
});

test("mastery of one structure is never credited to another", () => {
  const bases = new Map<string, Set<string>>();
  for (const o of Object.keys(ORGANS)) bases.set(baseOf(o), (bases.get(baseOf(o)) ?? new Set()).add(ORGANS[o].system));
  for (const [b, systems] of bases) assert.equal(systems.size, 1, b);
  for (const [a, b] of [["ovary_left", "testis_left"], ["uterus", "prostate"], ["cervix", "uterus"]]) assert.notEqual(baseOf(a), baseOf(b));
  // Shared organs count once, whichever body they were studied on.
  assert.equal(AVAILABLE_VARIANTS.filter((v) => inModel(v, "heart")).length, 2);
});

test("a lesson can name a body, only one that has its structure, and old lessons still work", () => {
  const block = (b: object) => readCourse({ title: "T", modules: [{ id: "mod-1111", title: "M", lessons: [{ id: "les-aaaa", title: "L", blocks: [{ id: "blk-0001", type: "explorer", layer: "dissected", highlight: [], refs: [], text: "", ...b }] }] }] });
  const first = (b: object) => {
    const x = block(b).modules[0].lessons[0].blocks[0];
    assert.ok(x.type === "explorer");
    return x;
  };
  assert.equal(first({ structure: "heart", variant: "female" }).variant, "female");
  assert.equal(first({ structure: "uterus", variant: "male" }).variant, undefined);
  assert.equal(first({ structure: "heart" }).variant, undefined);
  assert.match(blockHref(first({ structure: "heart", variant: "female" }))!, /&body=female$/);
});
