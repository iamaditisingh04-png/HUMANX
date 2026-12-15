// Generates public/models/humanx-placeholder.glb
//
// TEMPORARY PLACEHOLDER — NOT MEDICALLY ACCURATE.
// Simplified primitive shapes positioned roughly where real structures sit, so the
// whole GLB pipeline (loading, named meshes, raycasting, highlight, isolation) can be
// built and tested before a licensed anatomical model is dropped in.
// Every mesh node is named with an organ id that matches src/data/organs.ts.
//
// Run: npm run generate:model

import { writeFile, mkdir } from "node:fs/promises";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Document, NodeIO } from "@gltf-transform/core";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- geometry helpers (units: metres, +Y up, figure faces +Z, figure's left = +X)
function ellipsoid(center, scale, rot = [0, 0, 0], seg = 40) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  const m = new THREE.Matrix4().compose(
    center,
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    V(...scale),
  );
  return g.applyMatrix4(m);
}

function capsuleBetween(a, b, radius, seg = 24) {
  const len = a.distanceTo(b);
  const g = new THREE.CapsuleGeometry(radius, Math.max(len - radius * 2, 0.001), 8, seg);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return g.applyMatrix4(new THREE.Matrix4().compose(mid, q, V(1, 1, 1)));
}

function cylinderBetween(a, b, rTop, rBottom = rTop, seg = 20) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(rTop, rBottom, len, seg);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return g.applyMatrix4(new THREE.Matrix4().compose(mid, q, V(1, 1, 1)));
}

function tube(points, radius, segments = 120) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, segments, radius, 14, false);
}

function torus(center, radius, tubeR, scale = [1, 1, 1], rot = [Math.PI / 2, 0, 0]) {
  const g = new THREE.TorusGeometry(radius, tubeR, 12, 64);
  const m = new THREE.Matrix4().compose(
    center,
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    V(...scale),
  );
  return g.applyMatrix4(m);
}

function torsoShell() {
  // Lathe profile (radius, height) from hips to neck, flattened front-to-back.
  const pts = [
    [0.0, 0.84], [0.15, 0.86], [0.175, 0.92], [0.165, 1.0], [0.14, 1.07],
    [0.15, 1.16], [0.175, 1.28], [0.19, 1.37], [0.17, 1.42], [0.09, 1.46], [0.055, 1.48], [0.0, 1.48],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 64);
  return g.applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 0.62));
}

const merge = (...gs) => {
  const clean = gs.map((g) => {
    const n = g.index ? g : g;
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(clean, false);
};

// ---------- landmarks
const L = 1, R = -1; // figure's left / right in X
const shoulder = (s) => V(0.19 * s, 1.4, -0.01);
const elbow = (s) => V(0.25 * s, 1.12, -0.02);
const wrist = (s) => V(0.29 * s, 0.86, 0.02);
const hip = (s) => V(0.09 * s, 0.9, 0);
const knee = (s) => V(0.1 * s, 0.5, 0.01);
const ankle = (s) => V(0.1 * s, 0.09, -0.01);

// ---------- structures: [id, system, color, geometry, extras]
const parts = [];
const add = (id, system, color, geometry) => parts.push({ id, system, color, geometry });

// Integumentary — translucent body shell
add("skin", "integumentary", [0.78, 0.66, 0.6], merge(
  ellipsoid(V(0, 1.63, 0.005), [0.095, 0.118, 0.108]),
  capsuleBetween(V(0, 1.44, 0), V(0, 1.55, 0), 0.052),
  torsoShell(),
  ...[L, R].flatMap((s) => [
    capsuleBetween(shoulder(s), elbow(s), 0.047),
    capsuleBetween(elbow(s), wrist(s), 0.04),
    ellipsoid(wrist(s).clone().add(V(0.012 * s, -0.08, 0.005)), [0.028, 0.075, 0.045]),
    capsuleBetween(hip(s), knee(s), 0.075),
    capsuleBetween(knee(s), ankle(s), 0.056),
    ellipsoid(V(0.1 * s, 0.035, 0.05), [0.045, 0.035, 0.12]),
  ]),
));

// Skeletal
add("skull", "skeletal", [0.92, 0.89, 0.82], ellipsoid(V(0, 1.645, 0.0), [0.083, 0.1, 0.098]));
add("vertebral_column", "skeletal", [0.9, 0.87, 0.8], merge(
  ...Array.from({ length: 24 }, (_, i) => {
    const y = 0.93 + i * 0.024;
    const z = -0.075 + Math.sin((i / 23) * Math.PI * 1.5) * 0.012;
    return cylinderBetween(V(0, y, z), V(0, y + 0.017, z), 0.018);
  }),
));
add("rib_cage", "skeletal", [0.9, 0.87, 0.8], merge(
  ...Array.from({ length: 10 }, (_, i) => {
    const y = 1.36 - i * 0.025;
    const r = 0.1 + Math.sin(((i + 2) / 12) * Math.PI) * 0.035;
    return torus(V(0, y, -0.005), r, 0.0055, [1, 0.72, 1], [Math.PI / 2 + 0.25, 0, 0]);
  }),
  cylinderBetween(V(0, 1.38, 0.085), V(0, 1.2, 0.09), 0.011),
));
add("pelvis", "skeletal", [0.9, 0.87, 0.8], merge(
  torus(V(0, 0.95, -0.01), 0.1, 0.028, [1.15, 0.75, 1], [Math.PI / 2 - 0.4, 0, 0]),
));
for (const [s, side] of [[L, "left"], [R, "right"]]) {
  add(`humerus_${side}`, "skeletal", [0.9, 0.87, 0.8], capsuleBetween(shoulder(s), elbow(s), 0.014));
  add(`forearm_bones_${side}`, "skeletal", [0.9, 0.87, 0.8], merge(
    capsuleBetween(elbow(s).clone().add(V(0.008 * s, 0, 0.006)), wrist(s).clone().add(V(0.006 * s, 0, 0.008)), 0.009),
    capsuleBetween(elbow(s).clone().add(V(-0.008 * s, 0, -0.006)), wrist(s).clone().add(V(-0.006 * s, 0, -0.008)), 0.009),
  ));
  add(`femur_${side}`, "skeletal", [0.9, 0.87, 0.8], capsuleBetween(hip(s), knee(s), 0.019));
  add(`tibia_fibula_${side}`, "skeletal", [0.9, 0.87, 0.8], merge(
    capsuleBetween(knee(s).clone().add(V(-0.006 * s, 0, 0.005)), ankle(s).clone().add(V(-0.006 * s, 0, 0.005)), 0.016),
    capsuleBetween(knee(s).clone().add(V(0.02 * s, -0.02, -0.01)), ankle(s).clone().add(V(0.02 * s, 0, -0.01)), 0.008),
  ));
  // Muscular
  add(`biceps_brachii_${side}`, "muscular", [0.72, 0.22, 0.22],
    capsuleBetween(shoulder(s).clone().add(V(0, -0.05, 0.022)), elbow(s).clone().add(V(0, 0.04, 0.022)), 0.022));
  add(`quadriceps_${side}`, "muscular", [0.72, 0.22, 0.22],
    capsuleBetween(hip(s).clone().add(V(0, -0.05, 0.035)), knee(s).clone().add(V(0, 0.06, 0.03)), 0.043));
}

// Nervous
add("brain", "nervous", [0.88, 0.62, 0.66], ellipsoid(V(0, 1.665, -0.005), [0.07, 0.058, 0.085]));
add("spinal_cord", "nervous", [0.96, 0.85, 0.55], cylinderBetween(V(0, 1.56, -0.06), V(0, 0.98, -0.075), 0.0065));

// Endocrine
add("thyroid", "endocrine", [0.75, 0.3, 0.45], merge(
  ellipsoid(V(0.016, 1.47, 0.03), [0.012, 0.02, 0.01]),
  ellipsoid(V(-0.016, 1.47, 0.03), [0.012, 0.02, 0.01]),
));

// Respiratory
add("trachea", "respiratory", [0.85, 0.75, 0.7], cylinderBetween(V(0, 1.52, 0.025), V(0, 1.35, 0.01), 0.011));
add("lung_left", "respiratory", [0.88, 0.55, 0.58], ellipsoid(V(0.085, 1.27, -0.005), [0.058, 0.105, 0.07]));
add("lung_right", "respiratory", [0.88, 0.55, 0.58], ellipsoid(V(-0.08, 1.27, -0.005), [0.064, 0.105, 0.072]));

// Cardiovascular
add("heart", "cardiovascular", [0.7, 0.1, 0.14], ellipsoid(V(0.025, 1.25, 0.04), [0.042, 0.055, 0.042], [0, 0, -0.45]));
add("aorta", "cardiovascular", [0.82, 0.16, 0.18], tube(
  [V(0.015, 1.29, 0.04), V(0.0, 1.34, 0.025), V(0.015, 1.36, -0.02), V(0.02, 1.3, -0.05), V(0.012, 1.1, -0.05), V(0.005, 0.95, -0.045)],
  0.0095,
));

// Digestive
add("esophagus", "digestive", [0.82, 0.55, 0.5], tube(
  [V(0, 1.47, 0.0), V(0, 1.35, -0.03), V(0.01, 1.22, -0.035), V(0.04, 1.14, -0.01)], 0.007, 60,
));
add("liver", "digestive", [0.5, 0.17, 0.14], ellipsoid(V(-0.055, 1.135, 0.02), [0.11, 0.048, 0.075], [0, 0, 0.18]));
add("stomach", "digestive", [0.86, 0.55, 0.5], ellipsoid(V(0.07, 1.115, 0.03), [0.058, 0.042, 0.04], [0, 0, -0.5]));
add("pancreas", "digestive", [0.92, 0.75, 0.5], capsuleBetween(V(-0.02, 1.075, -0.01), V(0.09, 1.09, -0.02), 0.012));
add("small_intestine", "digestive", [0.88, 0.62, 0.55], tube(
  Array.from({ length: 40 }, (_, i) => {
    const t = i / 39;
    const a = t * Math.PI * 9;
    return V(Math.cos(a) * 0.065 * (1 - t * 0.3), 1.03 - t * 0.1, 0.045 + Math.sin(a) * 0.022);
  }),
  0.011, 400,
));
add("large_intestine", "digestive", [0.76, 0.5, 0.42], tube(
  [V(-0.1, 0.93, 0.03), V(-0.11, 1.0, 0.03), V(-0.1, 1.06, 0.04), V(0, 1.065, 0.06), V(0.1, 1.06, 0.04), V(0.11, 0.99, 0.03), V(0.07, 0.92, 0.02), V(0.02, 0.9, 0.0)],
  0.018, 160,
));

// Lymphatic
add("spleen", "lymphatic", [0.45, 0.15, 0.25], ellipsoid(V(0.12, 1.12, -0.035), [0.022, 0.04, 0.028], [0, 0, 0.3]));

// Urinary
add("kidney_left", "urinary", [0.6, 0.2, 0.2], ellipsoid(V(0.07, 1.04, -0.055), [0.026, 0.048, 0.022], [0, 0, -0.2]));
add("kidney_right", "urinary", [0.6, 0.2, 0.2], ellipsoid(V(-0.07, 1.025, -0.055), [0.026, 0.048, 0.022], [0, 0, 0.2]));
add("urinary_bladder", "urinary", [0.85, 0.7, 0.45], ellipsoid(V(0, 0.885, 0.04), [0.035, 0.03, 0.03]));

// ---------- write GLB
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene("HumanXPlaceholder");
const root = doc.createNode("humanx_placeholder_root").setExtras({
  placeholder: true,
  notice: "Temporary placeholder geometry. NOT medically accurate.",
});
scene.addChild(root);

for (const { id, system, color, geometry } of parts) {
  const geo = geometry.index ? geometry : geometry;
  geo.computeVertexNormals();
  const pos = doc.createAccessor().setType("VEC3").setArray(new Float32Array(geo.attributes.position.array)).setBuffer(buffer);
  const nor = doc.createAccessor().setType("VEC3").setArray(new Float32Array(geo.attributes.normal.array)).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute("POSITION", pos).setAttribute("NORMAL", nor);
  if (geo.index) {
    prim.setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(geo.index.array)).setBuffer(buffer));
  }
  const mat = doc.createMaterial(id).setBaseColorFactor([...color, 1]).setRoughnessFactor(0.55).setMetallicFactor(0.02);
  prim.setMaterial(mat);
  const mesh = doc.createMesh(id).addPrimitive(prim);
  root.addChild(doc.createNode(id).setMesh(mesh).setExtras({ system }));
}

const glb = await new NodeIO().writeBinary(doc);
await mkdir(new URL("../public/models/", import.meta.url), { recursive: true });
await writeFile(new URL("../public/models/humanx-placeholder.glb", import.meta.url), glb);
console.log(`Wrote humanx-placeholder.glb — ${parts.length} meshes, ${(glb.byteLength / 1024).toFixed(0)} KB`);
console.log(parts.map((p) => p.id).join(", "));
