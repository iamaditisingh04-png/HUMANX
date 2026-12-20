import { BufferAttribute, BufferGeometry } from "three";
import type { Ring } from "../simulation/models";

const COLS = 72;
const ARC = 20;
export const LENGTH = 6;

/** Grids that make up one layer of a tube cut lengthwise: inner and outer half-surface, two cut faces, two ends. */
const PARTS: [number, number][] = [
  [COLS, ARC],
  [COLS, ARC],
  [COLS, 2],
  [COLS, 2],
  [ARC, 2],
  [ARC, 2],
];

export function createSection(): BufferGeometry {
  const vertices = PARTS.reduce((n, [a, b]) => n + a * b, 0);
  const index: number[] = [];
  let base = 0;
  for (const [rows, cols] of PARTS) {
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = base + i * cols + j;
        index.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
      }
    base += rows * cols;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(vertices * 3), 3));
  g.setIndex(index);
  return g;
}

/** Writes the layer between two channels into `g`. The front half is left out, so the inside is visible. */
export function fillSection(g: BufferGeometry, inner: (t: number) => Ring, outer: (t: number) => Ring) {
  const pos = g.getAttribute("position") as BufferAttribute;
  let v = 0;
  const put = (t: number, ring: Ring, angle: number) => pos.setXYZ(v++, (t - 0.5) * LENGTH, ring.c + ring.r * Math.cos(angle), -ring.r * Math.sin(angle));
  for (const f of [inner, outer])
    for (let i = 0; i < COLS; i++) {
      const t = i / (COLS - 1);
      const ring = f(t);
      for (let j = 0; j < ARC; j++) put(t, ring, (j / (ARC - 1)) * Math.PI);
    }
  for (const angle of [0, Math.PI])
    for (let i = 0; i < COLS; i++) {
      const t = i / (COLS - 1);
      put(t, inner(t), angle);
      put(t, outer(t), angle);
    }
  for (const t of [0, 1])
    for (let j = 0; j < ARC; j++) {
      const angle = (j / (ARC - 1)) * Math.PI;
      put(t, inner(t), angle);
      put(t, outer(t), angle);
    }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}
