// Optimizes the raw Blender export into the web model.
//   node scripts/z-anatomy/optimize-glb.mjs <raw.glb> <out.glb>
// - Normalizes position: source is already in metres; the soles are placed on y=0 and
//   the body centred on x/z.
// - Welds + simplifies geometry (meshoptimizer), quantizes, Meshopt-compresses.
// Node names (organ ids) and extras (system, Z-Anatomy source names) are preserved.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, getBounds, meshopt, prune, quantize, simplify, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [rawPath, outPath] = process.argv.slice(2);
const FLOOR_Y = 0;

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(rawPath);
const root = doc.getRoot();
const scene = root.listScenes()[0];

// Normalize scale/position under a single root node.
const { min, max } = getBounds(scene);
const height = max[1] - min[1];
const s = 1;
const wrapper = doc.createNode("humanx_z_anatomy_root").setExtras({
  source: "Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D (CC BY-SA 2.1 JP)",
});
for (const child of scene.listChildren()) {
  scene.removeChild(child);
  wrapper.addChild(child);
}
wrapper.setScale([s, s, s]).setTranslation([-((min[0] + max[0]) / 2) * s, FLOOR_Y - min[1] * s, -((min[2] + max[2]) / 2) * s]);
scene.addChild(wrapper);
console.log(`raw bounds h=${height.toFixed(3)} (x ${min[0].toFixed(2)}..${max[0].toFixed(2)}, z ${min[2].toFixed(2)}..${max[2].toFixed(2)}) scale=${s.toFixed(4)}`);

const vertCount = () =>
  root.listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((k, p) => k + p.getAttribute("POSITION").getCount(), 0), 0);
console.log("verts before:", vertCount());

await doc.transform(
  dedup(),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.0003 }),
  prune(),
  quantize({ quantizePosition: 14, quantizeNormal: 10 }),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
console.log("verts after:", vertCount());

await io.write(outPath, doc);
const { statSync } = await import("node:fs");
console.log(`wrote ${outPath} — ${(statSync(outPath).size / 1048576).toFixed(2)} MB, ${root.listNodes().length - 1} structures`);
