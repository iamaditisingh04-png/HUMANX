// Updates the shipped male model without rebuilding it:
//   node scripts/z-anatomy/add-structures.mjs <model.glb> <raw additions.glb> <BodyParts3D obj dir> <out.glb>
// 1. Replaces both kidneys with the BodyParts3D 4.0 originals (CC BY 4.0), after proving they are the same shape.
// 2. Turns inside-out pieces the right way round (mirrored left-side objects were exported with reversed faces).
// 3. Adds the male reproductive structures of Z-Anatomy, exported with organ_map.json by export_organs.py.
import fs from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import * as THREE from "three";
import { meshopt, quantize } from "@gltf-transform/functions";
import { orient, readObj, smoothNormals, transform, weld } from "../female/mesh.mjs";

const [model, additions, bpDir, out] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(model);
const node = (d, name) => d.getRoot().listNodes().find((n) => n.getName() === name);
function read(d, name) {
  const n = node(d, name);
  const prims = n.getMesh().listPrimitives();
  if (prims.length !== 1) throw new Error(`${name}: ${prims.length} primitives`);
  const pos = prims[0].getAttribute("POSITION");
  const p = new Float32Array(pos.getCount() * 3);
  for (let i = 0; i < pos.getCount(); i++) p.set(pos.getElement(i, []), i * 3);
  return transform({ p, i: Uint32Array.from(prims[0].getIndices().getArray()) }, new THREE.Matrix4().fromArray(n.getWorldMatrix()));
}
// optimize-glb.mjs centred the body: this is its translation, read back from the wrapper node.
const wrapper = node(doc, "humanx_z_anatomy_root");
const T = new THREE.Vector3(...wrapper.getTranslation());
const toModel = new THREE.Matrix4().makeTranslation(T);
const buffer = doc.getRoot().listBuffers()[0];
const inverse = new THREE.Matrix4().fromArray(wrapper.getWorldMatrix()).invert();
function put(name, mesh, extras, like) {
  const old = node(doc, name);
  for (const p of old?.getMesh()?.listPrimitives() ?? []) p.dispose();
  old?.getMesh()?.dispose();
  old?.dispose();
  const m = transform(orient(weld(mesh, 1e-6)).mesh, inverse);
  const mat = doc.createMaterial(name).setMetallicFactor(0).setRoughnessFactor(0.55);
  if (like) mat.setBaseColorFactor(like);
  const prim = doc.createPrimitive().setMaterial(mat)
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(m.p).setBuffer(buffer))
    .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(smoothNormals(m)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(m.i).setBuffer(buffer));
  wrapper.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setExtras(extras));
}

// BodyParts3D millimetres (z up) → Z-Anatomy metres, then the model's centring.
const bpToModel = toModel.clone().multiply(new THREE.Matrix4().set(0.001, 0, 0, 0, 0, 0, 0.001, 0.0748, 0, -0.001, 0, -0.0981, 0, 0, 0, 1));
for (const [name, file] of [["kidney_right", "FJ3147"], ["kidney_left", "FJ3145"]]) {
  const bp = transform(readObj(fs.readFileSync(`${bpDir}/${file}.obj`, "utf8")), bpToModel);
  const old = read(doc, name);
  let sum = 0, worst = 0;
  for (let a = 0; a < old.p.length; a += 3) {
    let d = Infinity;
    for (let b = 0; b < bp.p.length; b += 3) d = Math.min(d, (old.p[a] - bp.p[b]) ** 2 + (old.p[a + 1] - bp.p[b + 1]) ** 2 + (old.p[a + 2] - bp.p[b + 2]) ** 2);
    sum += Math.sqrt(d);
    worst = Math.max(worst, d);
  }
  const mean = (sum / (old.p.length / 3)) * 1000;
  console.log(`${name}: shipped ${old.p.length / 3} vertices, BodyParts3D ${bp.p.length / 3}; distance to nearest BodyParts3D vertex: mean ${mean.toFixed(3)} mm, worst ${(Math.sqrt(worst) * 1000).toFixed(3)} mm`);
  if (mean > 0.5) throw new Error("not the same shape: check the alignment before replacing");
  put(name, bp, { system: "urinary", source: "BodyParts3D 4.0 (CC BY 4.0)", source_names: [file] });
}
for (const n of doc.getRoot().listNodes().filter((x) => x.getMesh())) {
  const name = n.getName();
  if (name === "skin" || name === "brain" || name.startsWith("kidney")) continue; // drawn on both sides; open patches; replaced above
  const m = read(doc, name);
  const { share } = orient(m);
  if (share < 0.001) continue;
  console.log(`${name}: ${(share * 100).toFixed(0)} % of its surface was inside out`);
  put(name, m, { ...n.getExtras() }, [...(n.getMesh().listPrimitives()[0].getMaterial()?.getBaseColorFactor() ?? [1, 1, 1, 1])]);
}
const add = await io.read(additions);
for (const n of add.getRoot().listNodes()) {
  if (!n.getMesh() || n.getName() === "pelvis") continue;
  put(n.getName(), transform(read(add, n.getName()), toModel), n.getExtras());
}
// Data of the replaced surfaces, unless another structure shares it.
for (const a of doc.getRoot().listAccessors()) if (a.listParents().every((p) => p.propertyType === "Root")) a.dispose();
await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(out, doc);
console.log(`${doc.getRoot().listMeshes().length} structures, ${(fs.statSync(out).size / 1048576).toFixed(2)} MB`);
