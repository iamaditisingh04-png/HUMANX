// Measures how well each model holds together: npm run validate:models -- [preview dir or -] [model id]
// - skin: share of each structure lying outside the skin surface, and how far out at most
// - joints: smallest distance between the bones that meet there
// - organs: share of each organ lying inside bones or inside another organ
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import * as THREE from "three";
import { fileURLToPath } from "node:url";
import { FILES } from "./build-model-manifest.mjs";
import { boxOf, preview, shareInside, transform, voxels } from "./female/mesh.mjs";

await MeshoptDecoder.ready;
export async function readParts(id) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const doc = await io.read(fileURLToPath(new URL(`../${FILES[id]}`, import.meta.url)));
  const parts = {};
  for (const n of doc.getRoot().listNodes()) {
    const prim = n.getMesh()?.listPrimitives()[0];
    if (!prim) continue;
    if (parts[n.getName()]) throw new Error(`${id}: ${n.getName()} appears twice`);
    const a = prim.getAttribute("POSITION");
    const p = new Float32Array(a.getCount() * 3);
    for (let i = 0; i < a.getCount(); i++) p.set(a.getElement(i, []), i * 3);
    parts[n.getName()] = transform({ p, i: Uint32Array.from(prim.getIndices().getArray()) }, new THREE.Matrix4().fromArray(n.getWorldMatrix()));
  }
  return parts;
}

/** Nearest distance between two point sets, in mm, using a coarse grid. */
export function gap(a, b, cell = 0.01) {
  const grid = new Map();
  const key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let k = 0; k < b.p.length; k += 3) {
    const g = key(b.p[k], b.p[k + 1], b.p[k + 2]);
    (grid.get(g) ?? grid.set(g, []).get(g)).push(k);
  }
  let best = Infinity;
  for (let k = 0; k < a.p.length; k += 3) {
    const [x, y, z] = [a.p[k], a.p[k + 1], a.p[k + 2]];
    const [i, j, l] = [x, y, z].map((v) => Math.floor(v / cell));
    for (let r = 0; r <= 8; r++) {
      if (r > 0 && (r - 1) * cell > best) break;
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue;
        for (const m of grid.get(`${i + dx},${j + dy},${l + dz}`) ?? []) best = Math.min(best, Math.hypot(x - b.p[m], y - b.p[m + 1], z - b.p[m + 2]));
      }
    }
  }
  return best * 1000;
}

/** For each vertex sampled: how far outside the skin (0 inside). Uses the skin's nearest vertex. */
export function outside(part, skin, inside, stride = 5) {
  const far = [];
  let n = 0;
  const pts = [];
  for (let k = 0; k < part.p.length; k += 3 * stride) {
    n++;
    if (!inside(part.p[k], part.p[k + 1], part.p[k + 2])) pts.push(part.p[k], part.p[k + 1], part.p[k + 2]);
  }
  for (let k = 0; k < pts.length; k += 3 * Math.max(1, Math.floor(pts.length / 900))) far.push(gap({ p: Float32Array.from(pts.slice(k, k + 3)) }, skin));
  return { share: pts.length / 3 / n, worst: far.length ? Math.max(...far) : 0 };
}

export const JOINTS = ["left", "right"].flatMap((s) => [
  ["shoulder", `humerus_${s}`, `scapula_${s}`], ["collarbone", `clavicle_${s}`, `scapula_${s}`], ["sternum", `clavicle_${s}`, "rib_cage"],
  ["elbow", `humerus_${s}`, `forearm_bones_${s}`], ["wrist", `forearm_bones_${s}`, `hand_bones_${s}`], ["hip", `femur_${s}`, "pelvis"],
  ["knee", `femur_${s}`, `tibia_fibula_${s}`], ["kneecap", `patella_${s}`, `femur_${s}`], ["ankle", `tibia_fibula_${s}`, `foot_bones_${s}`],
].map(([n, a, b]) => [`${n} ${s}`, a, b])).concat([["neck", "skull", "vertebral_column"], ["lower back", "vertebral_column", "pelvis"], ["ribs-spine", "rib_cage", "vertebral_column"]]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv[3];
  for (const id of Object.keys(FILES).filter((x) => !only || x === only)) {
    const parts = await readParts(id);
    const { skin } = parts;
    console.log(`\n## ${id}: ${Object.keys(parts).length} structures`);
    const inside = voxels([skin], 0.004);
    const rows = Object.entries(parts).filter(([k]) => k !== "skin").map(([k, m]) => [k, outside(m, skin, inside)]).filter(([, r]) => r.share > 0.005);
    console.log("outside skin:", rows.map(([k, r]) => `${k} ${(r.share * 100).toFixed(1)}% (max ${r.worst.toFixed(0)} mm)`).join("; ") || "none");
    console.log("joints (mm):", JOINTS.map(([n, a, b]) => `${n} ${gap(parts[a], parts[b]).toFixed(1)}`).join("; "));
    const soft = Object.keys(parts).filter((k) => !/skin|breast|biceps|quadri|clav|scap|humer|forearm|hand|femur|patella|tibia|foot|ligaments|skull|vertebral|rib_cage|pelvis|teeth/.test(k));
    const bone = ["skull", "vertebral_column", "rib_cage", "pelvis"];
    const hits = [];
    for (const k of soft) {
      const v = voxels([parts[k]], 0.002);
      for (const o of [...soft, ...bone]) {
        if (o === k) continue;
        if (!boxOf(parts[o]).intersectsBox(boxOf(parts[k]))) continue;
        const s = shareInside(parts[o], v, undefined, 3);
        if (s > 0.02) hits.push(`${o} in ${k} ${(s * 100).toFixed(0)}%`);
      }
    }
    console.log("overlaps:", hits.join("; "));
    if (process.argv[2] && process.argv[2] !== "-") {
      const color = (k) => (/uter|ovar|cerv|vagin|testis|epid|prost|semin|penis|breast/.test(k) ? [235, 90, 165] : /brain|cord/.test(k) ? [230, 200, 90] : /heart|aorta/.test(k) ? [210, 50, 50] : /lung|trachea/.test(k) ? [110, 160, 210] : /kidney|bladder/.test(k) ? [150, 110, 200] : /biceps|quadri/.test(k) ? [160, 70, 60] : soft.includes(k) ? [200, 150, 110] : [222, 212, 190]);
      const all = Object.entries(parts).map(([k, m]) => ({ m, color: k === "skin" ? [120, 190, 255] : color(k), ghost: k === "skin" }));
      const box = boxOf(skin).expandByScalar(0.03);
      for (const view of ["front", "back", "left", "right"]) preview(`${process.argv[2]}/${id}-${view}.png`, all, { box, view });
    }
  }
}
