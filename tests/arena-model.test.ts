import assert from "node:assert/strict";
import { test } from "node:test";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import * as THREE from "three";
import { BANK } from "@/features/challenge-arena/bank/all";
import { bodiesFor } from "@/features/challenge-arena/engine";
import { AVAILABLE_VARIANTS, modelOf } from "@/lib/modelConfig";
import { STAGE_DIRECTION } from "@/features/challenge-arena/stage";

/**
 * Draws every 3D question into a small depth buffer with the same camera as the app, and checks
 * that the structure asked for is really there to be seen and clicked.
 */
const SIZE = 240;
interface Part { id: string; points: Float32Array; index: Uint32Array; box: THREE.Box3 }

async function load(file: string): Promise<Part[]> {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const doc = await io.read(file);
  return doc.getRoot().listNodes().flatMap((node) =>
    (node.getMesh()?.listPrimitives() ?? []).map((prim) => {
      const pos = prim.getAttribute("POSITION")!;
      const matrix = new THREE.Matrix4().fromArray(node.getWorldMatrix());
      const points = new Float32Array(pos.getCount() * 3);
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.getCount(); i++) {
        v.fromArray(pos.getElement(i, [])).applyMatrix4(matrix).toArray(points, i * 3);
        box.expandByPoint(v);
      }
      const idx = prim.getIndices();
      return { id: node.getName(), points, box, index: idx ? Uint32Array.from(idx.getArray()!) : Uint32Array.from({ length: pos.getCount() }, (_, i) => i) };
    }),
  );
}

/** Same framing as CameraController's "frame" command. */
function cameraFor(parts: Part[], ids: string[]) {
  const box = new THREE.Box3();
  for (const p of parts) if (ids.includes(p.id)) box.union(p.box);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const extent = Math.max(size.y, size.x * 1.2, 0.15);
  const distance = ((extent * 0.5) / Math.tan(THREE.MathUtils.degToRad(17.5))) * 1.55 + 0.12;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
  camera.position.copy(center).addScaledVector(new THREE.Vector3(...STAGE_DIRECTION).normalize(), distance);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  return new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
}

/** Pixels where the target is the nearest surface. */
function visible(parts: Part[], target: string[], hide: string[], frame: string[]): number {
  const vp = cameraFor(parts, frame);
  const depth = new Float32Array(SIZE * SIZE).fill(Infinity);
  const owner = new Uint8Array(SIZE * SIZE);
  const v = new THREE.Vector4();
  for (const p of parts) {
    if (hide.includes(p.id)) continue;
    const mine = target.includes(p.id) ? 1 : 0;
    const n = p.points.length / 3;
    const s = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      v.set(p.points[i * 3], p.points[i * 3 + 1], p.points[i * 3 + 2], 1).applyMatrix4(vp);
      s[i * 3] = ((v.x / v.w + 1) / 2) * SIZE;
      s[i * 3 + 1] = ((1 - v.y / v.w) / 2) * SIZE;
      s[i * 3 + 2] = v.w;
    }
    for (let t = 0; t < p.index.length; t += 3) {
      const [a, b, c] = [p.index[t] * 3, p.index[t + 1] * 3, p.index[t + 2] * 3];
      const area = (s[b] - s[a]) * (s[c + 1] - s[a + 1]) - (s[c] - s[a]) * (s[b + 1] - s[a + 1]);
      if (!area) continue;
      const x0 = Math.max(0, Math.floor(Math.min(s[a], s[b], s[c])));
      const x1 = Math.min(SIZE - 1, Math.ceil(Math.max(s[a], s[b], s[c])));
      const y0 = Math.max(0, Math.floor(Math.min(s[a + 1], s[b + 1], s[c + 1])));
      const y1 = Math.min(SIZE - 1, Math.ceil(Math.max(s[a + 1], s[b + 1], s[c + 1])));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const [px, py] = [x + 0.5, y + 0.5];
          const w1 = ((px - s[a]) * (s[c + 1] - s[a + 1]) - (s[c] - s[a]) * (py - s[a + 1])) / area;
          const w2 = ((s[b] - s[a]) * (py - s[a + 1]) - (px - s[a]) * (s[b + 1] - s[a + 1])) / area;
          if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
          const z = s[a + 2] * (1 - w1 - w2) + s[b + 2] * w1 + s[c + 2] * w2;
          const at = y * SIZE + x;
          if (z < depth[at]) {
            depth[at] = z;
            owner[at] = mine;
          }
        }
    }
  }
  return owner.reduce((n, x) => n + x, 0);
}

test("every 3D question can be asked on at least one body", () => {
  for (const q of BANK) assert.ok(bodiesFor(q).length, q.id);
});

for (const body of AVAILABLE_VARIANTS) test(`every 3D question shows its structure on the ${body} body`, async (t) => {
  const parts = await load(`public${modelOf(body)!.url}`);
  const ids = new Set(parts.map((p) => p.id));
  const poor: string[] = [];
  for (const q of BANK) {
    if ((q.type !== "find" && q.type !== "identify") || !bodiesFor(q).includes(body)) continue;
    for (const id of [...q.target, ...q.frame]) assert.ok(ids.has(id), `${q.id}: ${id} is not in the model`);
    assert.ok(!q.target.some((id) => q.hide.includes(id)), `${q.id} hides its own answer`);
    // A highlighted structure shows through the faded rest; one to be clicked must be in front.
    const hide = q.type === "find" ? q.hide : [...ids].filter((id) => !q.target.includes(id));
    const share = (visible(parts, q.target, hide, q.frame) / (SIZE * SIZE)) * 100;
    if (share < 0.15) poor.push(`${q.id} ${share.toFixed(2)}%`);
    else if (share < 0.5) t.diagnostic(`${q.id} is small: ${share.toFixed(2)}% of the view`);
  }
  assert.deepEqual(poor, []);
});
