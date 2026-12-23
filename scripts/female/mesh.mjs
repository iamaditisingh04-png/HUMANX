// Small mesh toolkit for the female model build: read, weld, simplify, transform, write, preview.
import fs from "node:fs";
import zlib from "node:zlib";
import { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";

await MeshoptSimplifier.ready;
/** A mesh is { p: Float32Array (xyz), i: Uint32Array }. */

export function readStl(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt32LE(80);
  if (b.length !== 84 + n * 50) throw new Error(`${file}: not a binary STL`);
  const p = new Float32Array(n * 9);
  for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) p[t * 9 + k] = b.readFloatLE(84 + t * 50 + 12 + k * 4);
  return { p, i: Uint32Array.from({ length: n * 3 }, (_, k) => k) };
}

export function readObj(text) {
  const p = [];
  const i = [];
  for (const line of text.split("\n")) {
    const c = line.trim().split(/\s+/);
    if (c[0] === "v") p.push(+c[1], +c[2], +c[3]);
    else if (c[0] === "f") {
      const f = c.slice(1).map((x) => parseInt(x, 10) - 1);
      for (let k = 2; k < f.length; k++) i.push(f[0], f[k - 1], f[k]);
    }
  }
  return { p: Float32Array.from(p), i: Uint32Array.from(i) };
}

export function merge(meshes) {
  const p = new Float32Array(meshes.reduce((n, m) => n + m.p.length, 0));
  const i = new Uint32Array(meshes.reduce((n, m) => n + m.i.length, 0));
  let a = 0;
  let b = 0;
  for (const m of meshes) {
    p.set(m.p, a);
    for (let k = 0; k < m.i.length; k++) i[b + k] = m.i[k] + a / 3;
    a += m.p.length;
    b += m.i.length;
  }
  return { p, i };
}

/** Joins vertices at the same place and drops empty triangles and unused vertices. */
export function weld(m, eps = 1e-5) {
  const at = new Map();
  const remap = new Uint32Array(m.p.length / 3);
  const p = [];
  for (let v = 0; v < remap.length; v++) {
    const k = `${Math.round(m.p[v * 3] / eps)},${Math.round(m.p[v * 3 + 1] / eps)},${Math.round(m.p[v * 3 + 2] / eps)}`;
    let n = at.get(k);
    if (n === undefined) {
      at.set(k, (n = p.length / 3));
      p.push(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]);
    }
    remap[v] = n;
  }
  const i = [];
  for (let t = 0; t < m.i.length; t += 3) {
    const [a, b, c] = [remap[m.i[t]], remap[m.i[t + 1]], remap[m.i[t + 2]]];
    if (a !== b && b !== c && a !== c) i.push(a, b, c);
  }
  return compact({ p: Float32Array.from(p), i: Uint32Array.from(i) });
}

export function compact(m) {
  const map = new Int32Array(m.p.length / 3).fill(-1);
  const p = [];
  const i = m.i.map((v) => {
    if (map[v] < 0) {
      map[v] = p.length / 3;
      p.push(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]);
    }
    return map[v];
  });
  return { p: Float32Array.from(p), i };
}

/** Reduces triangles; `error` is the largest allowed surface change in metres. */
export function simplify(m, triangles, error) {
  if (m.i.length / 3 <= triangles) return m;
  const [i] = MeshoptSimplifier.simplify(m.i, m.p, 3, triangles * 3, error, ["ErrorAbsolute"]);
  return compact({ p: m.p, i });
}

export function transform(m, matrix) {
  const p = new Float32Array(m.p.length);
  const v = new THREE.Vector3();
  for (let k = 0; k < p.length; k += 3) v.set(m.p[k], m.p[k + 1], m.p[k + 2]).applyMatrix4(matrix).toArray(p, k);
  const i = m.i.slice();
  if (matrix.determinant() < 0) for (let t = 0; t < i.length; t += 3) [i[t + 1], i[t + 2]] = [i[t + 2], i[t + 1]];
  return { p, i };
}

export function boxOf(...meshes) {
  const b = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const m of meshes) for (let k = 0; k < m.p.length; k += 3) b.expandByPoint(v.set(m.p[k], m.p[k + 1], m.p[k + 2]));
  return b;
}

/** Orthographic preview as PNG. `parts`: [{ m, color: [r,g,b], ghost? }]; view "front" | "back" | "left" ("side") | "right". */
export function preview(file, parts, { view = "front", box, size = 900 }) {
  const s = box.getSize(new THREE.Vector3());
  const side = view === "side" || view === "left" || view === "right";
  const w0 = side ? s.z : s.x;
  const H = size;
  const W = Math.max(80, Math.round((size * w0) / s.y));
  const img = new Float32Array(W * H * 3).fill(18);
  const depth = new Float32Array(W * H).fill(-Infinity);
  const map = (x, y, z) => {
    const u = view === "front" ? (x - box.min.x) / s.x : view === "back" ? (box.max.x - x) / s.x : view === "right" ? (z - box.min.z) / s.z : (box.max.z - z) / s.z;
    return [u * W, ((box.max.y - y) / s.y) * H, view === "front" ? z : view === "back" ? -z : view === "right" ? -x : x];
  };
  for (const pass of [false, true]) {
    for (const { m, color, ghost } of parts) {
      if (!!ghost !== pass) continue;
      const gd = pass ? new Float32Array(W * H).fill(-Infinity) : depth;
      const shade = pass ? new Float32Array(W * H) : null;
      const q = new Float32Array(m.p.length);
      for (let k = 0; k < q.length; k += 3) q.set(map(m.p[k], m.p[k + 1], m.p[k + 2]), k);
      for (let t = 0; t < m.i.length; t += 3) {
        const [a, b, c] = [m.i[t] * 3, m.i[t + 1] * 3, m.i[t + 2] * 3];
        const e1 = [m.p[b] - m.p[a], m.p[b + 1] - m.p[a + 1], m.p[b + 2] - m.p[a + 2]];
        const e2 = [m.p[c] - m.p[a], m.p[c + 1] - m.p[a + 1], m.p[c + 2] - m.p[a + 2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const l = Math.hypot(...n) || 1;
        const facing = Math.abs(side ? n[0] : n[2]) / l;
        const area = (q[b] - q[a]) * (q[c + 1] - q[a + 1]) - (q[c] - q[a]) * (q[b + 1] - q[a + 1]);
        if (!area) continue;
        const x0 = Math.max(0, Math.floor(Math.min(q[a], q[b], q[c])));
        const x1 = Math.min(W - 1, Math.ceil(Math.max(q[a], q[b], q[c])));
        const y0 = Math.max(0, Math.floor(Math.min(q[a + 1], q[b + 1], q[c + 1])));
        const y1 = Math.min(H - 1, Math.ceil(Math.max(q[a + 1], q[b + 1], q[c + 1])));
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const [px, py] = [x + 0.5, y + 0.5];
            const w1 = ((px - q[a]) * (q[c + 1] - q[a + 1]) - (q[c] - q[a]) * (py - q[a + 1])) / area;
            const w2 = ((q[b] - q[a]) * (py - q[a + 1]) - (px - q[a]) * (q[b + 1] - q[a + 1])) / area;
            if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
            const z = q[a + 2] * (1 - w1 - w2) + q[b + 2] * w1 + q[c + 2] * w2;
            const at = y * W + x;
            if (z <= gd[at]) continue;
            gd[at] = z;
            if (pass) shade[at] = 0.12 + 0.55 * (1 - facing);
            else for (let k = 0; k < 3; k++) img[at * 3 + k] = color[k] * (0.25 + 0.75 * facing);
          }
      }
      if (pass) for (let at = 0; at < W * H; at++) if (shade[at]) for (let k = 0; k < 3; k++) img[at * 3 + k] = img[at * 3 + k] * (1 - shade[at]) + color[k] * shade[at];
    }
  }
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W * 3; x++) raw[y * (W * 3 + 1) + 1 + x] = Math.max(0, Math.min(255, img[y * W * 3 + x]));
  const crc = (b) => zlib.crc32(b) >>> 0;
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 2, 0, 0, 0], 8);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

/** Smooth vertex normals, weighted by triangle area. */
export function smoothNormals(m) {
  const n = new Float32Array(m.p.length);
  const [a, b, c, ab, ac] = Array.from({ length: 5 }, () => new THREE.Vector3());
  for (let t = 0; t < m.i.length; t += 3) {
    const [i, j, k] = [m.i[t] * 3, m.i[t + 1] * 3, m.i[t + 2] * 3];
    a.fromArray(m.p, i);
    ab.subVectors(b.fromArray(m.p, j), a).cross(ac.subVectors(c.fromArray(m.p, k), a));
    for (const v of [i, j, k]) { n[v] += ab.x; n[v + 1] += ab.y; n[v + 2] += ab.z; }
  }
  for (let v = 0; v < n.length; v += 3) {
    const l = Math.hypot(n[v], n[v + 1], n[v + 2]);
    if (l) { n[v] /= l; n[v + 1] /= l; n[v + 2] /= l; } else n[v + 1] = 1;
  }
  return n;
}

/** Solid voxel test for closed meshes: how many of a mesh's vertices lie inside the others. */
export function voxels(meshes, step = 0.003) {
  const box = boxOf(...meshes).expandByScalar(step);
  const n = ["x", "y", "z"].map((a) => Math.ceil((box.max[a] - box.min[a]) / step) + 1);
  const grid = new Uint8Array(n[0] * n[1] * n[2]);
  for (const m of meshes) {
    const hits = new Map();
    for (let t = 0; t < m.i.length; t += 3) {
      const [a, b, c] = [m.i[t] * 3, m.i[t + 1] * 3, m.i[t + 2] * 3];
      const g = (v, k, lo) => (m.p[v + k] - lo) / step;
      const [ax, ay, bx, by, cx, cy] = [g(a, 0, box.min.x), g(a, 1, box.min.y), g(b, 0, box.min.x), g(b, 1, box.min.y), g(c, 0, box.min.x), g(c, 1, box.min.y)];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (!area) continue;
      for (let y = Math.ceil(Math.min(ay, by, cy) - 0.5); y + 0.5 <= Math.max(ay, by, cy); y++)
        for (let x = Math.ceil(Math.min(ax, bx, cx) - 0.5); x + 0.5 <= Math.max(ax, bx, cx); x++) {
          const [px, py] = [x + 0.5003, y + 0.5007];
          const w1 = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area;
          const w2 = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
          if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
          const z = m.p[a + 2] * (1 - w1 - w2) + m.p[b + 2] * w1 + m.p[c + 2] * w2;
          const k = y * n[0] + x;
          (hits.get(k) ?? hits.set(k, []).get(k)).push((z - box.min.z) / step);
        }
    }
    for (const [k, zs] of hits) {
      zs.sort((p, q) => p - q);
      for (let h = 0; h + 1 < zs.length; h += 2) for (let z = Math.round(zs[h]); z < zs[h + 1]; z++) grid[z * n[0] * n[1] + k] = 1;
    }
  }
  return (x, y, z) => {
    const [i, j, k] = [Math.floor((x - box.min.x) / step), Math.floor((y - box.min.y) / step), Math.floor((z - box.min.z) / step)];
    return i >= 0 && j >= 0 && k >= 0 && i < n[0] && j < n[1] && k < n[2] && grid[k * n[0] * n[1] + j * n[0] + i] === 1;
  };
}
export function shareInside(m, inside, matrix = new THREE.Matrix4(), stride = 1) {
  const v = new THREE.Vector3();
  let hit = 0;
  let all = 0;
  for (let k = 0; k < m.p.length; k += 3 * stride) {
    v.set(m.p[k], m.p[k + 1], m.p[k + 2]).applyMatrix4(matrix);
    all++;
    if (inside(v.x, v.y, v.z)) hit++;
  }
  return hit / all;
}

/**
 * Turns connected pieces that are inside out (negative volume) the right way round, so their outer
 * face is the one drawn. Nearly flat pieces are left alone: their volume says nothing.
 */
export function orient(m, eps = 5e-5) {
  const n = m.p.length / 3;
  const at = new Map();
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const rep = Int32Array.from({ length: n }, (_, v) => {
    const k = `${Math.round(m.p[v * 3] / eps)},${Math.round(m.p[v * 3 + 1] / eps)},${Math.round(m.p[v * 3 + 2] / eps)}`;
    if (!at.has(k)) at.set(k, v);
    return at.get(k);
  });
  for (let t = 0; t < m.i.length; t += 3) {
    const [a, b, c] = [find(rep[m.i[t]]), find(rep[m.i[t + 1]]), find(rep[m.i[t + 2]])];
    parent[a] = b;
    parent[find(b)] = find(c);
  }
  const piece = new Map();
  const [a, b, c, x] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const each = (f) => {
    for (let t = 0; t < m.i.length; t += 3) {
      const k = find(rep[m.i[t]]);
      if (!piece.has(k)) piece.set(k, { sum: new THREE.Vector3(), n: 0, vol: 0, area: 0 });
      f(piece.get(k), a.fromArray(m.p, m.i[t] * 3), b.fromArray(m.p, m.i[t + 1] * 3), c.fromArray(m.p, m.i[t + 2] * 3), t);
    }
  };
  each((s, p, q, r) => { s.sum.add(p).add(q).add(r); s.n += 3; });
  for (const s of piece.values()) s.sum.divideScalar(s.n);
  each((s, p, q, r) => {
    p.sub(s.sum); q.sub(s.sum); r.sub(s.sum);
    s.vol += p.dot(x.crossVectors(q, r)) / 6;
    s.area += x.crossVectors(q.sub(p), r.sub(p)).length() / 2;
  });
  const i = m.i.slice();
  let flipped = 0;
  each((s, p, q, r, t) => {
    if (s.vol >= 0 || -s.vol / s.area ** 1.5 < 0.003) return;
    [i[t + 1], i[t + 2]] = [m.i[t + 2], m.i[t + 1]];
    flipped++;
  });
  return { mesh: { p: m.p, i }, share: flipped / (m.i.length / 3) };
}

/** Depth below a closed surface in metres on a grid (negative outside), for points inside `box`. */
export function depthField(skin, box, step = 0.003) {
  const inside = voxels([skin], step);
  const n = ["x", "y", "z"].map((a) => Math.ceil((box.max[a] - box.min[a]) / step) + 1);
  const N = n[0] * n[1] * n[2];
  const d = new Int16Array(N);
  const isIn = new Uint8Array(N);
  let edge = [];
  const at = (i, j, k) => k * n[0] * n[1] + j * n[0] + i;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) isIn[at(i, j, k)] = inside(box.min.x + (i + 0.5) * step, box.min.y + (j + 0.5) * step, box.min.z + (k + 0.5) * step) ? 1 : 0;
  const near = (v) => {
    const i = v % n[0];
    const j = Math.floor(v / n[0]) % n[1];
    const k = Math.floor(v / (n[0] * n[1]));
    return [i > 0 && v - 1, i < n[0] - 1 && v + 1, j > 0 && v - n[0], j < n[1] - 1 && v + n[0], k > 0 && v - n[0] * n[1], k < n[2] - 1 && v + n[0] * n[1]].filter((x) => x !== false);
  };
  for (let v = 0; v < N; v++) if (near(v).some((w) => isIn[w] !== isIn[v])) { d[v] = 1; edge.push(v); }
  for (let r = 2; edge.length; r++) {
    const next = [];
    for (const v of edge) for (const w of near(v)) if (!d[w]) { d[w] = r; next.push(w); }
    edge = next;
  }
  return (x, y, z) => {
    const [i, j, k] = [(x - box.min.x) / step, (y - box.min.y) / step, (z - box.min.z) / step].map(Math.floor);
    if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return -0.2;
    const v = at(i, j, k);
    return (isIn[v] ? 1 : -1) * (d[v] - 0.5) * step;
  };
}

/** Evenly sampled vertices, for fast fitting. */
export function sample(m, count = 500) {
  const stride = Math.max(1, Math.floor(m.p.length / 3 / count));
  const out = [];
  for (let k = 0; k < m.p.length; k += 3 * stride) out.push(new THREE.Vector3(m.p[k], m.p[k + 1], m.p[k + 2]));
  return out;
}

/** How badly points break the skin, or come closer to it than `margin`. */
export function breach(points, matrix, depth, margin = 0.004) {
  const v = new THREE.Vector3();
  let sum = 0;
  for (const p of points) {
    v.copy(p).applyMatrix4(matrix);
    const over = margin - depth(v.x, v.y, v.z);
    if (over > 0) sum += (over * 1000) ** 1.5;
  }
  return sum / points.length;
}

/** Coordinate descent over joint angles in degrees. `limit` keeps each one within what the joint allows. */
export function descend(cost, start, limit) {
  const x = [...start];
  let best = cost(x);
  for (const step of [12, 6, 3, 1.5, 0.75])
    for (let round = 0; round < 6; round++) {
      let moved = false;
      for (let i = 0; i < x.length; i++)
        for (const s of [step, -step]) {
          if (Math.abs(x[i] + s) > limit[i]) continue;
          x[i] += s;
          const c = cost(x);
          if (c < best - 1e-6) { best = c; moved = true; } else x[i] -= s;
        }
      if (!moved) break;
    }
  return { x, cost: best };
}

/** Points of a surface that stick out furthest from `origin`, each the furthest within `radius` (fingertips). */
export function tipsOf(points, origin, radius = 0.013) {
  return points
    .filter((p) => !points.some((q) => q !== p && q.distanceTo(p) < radius && q.distanceTo(origin) > p.distanceTo(origin)))
    .sort((a, b) => b.distanceTo(origin) - a.distanceTo(origin));
}

/** Rotation that best carries directions a[i] onto b[i] (Horn's quaternion method, power iteration). */
export function bestTurn(a, b, w = a.map(() => 1)) {
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  a.forEach((p, i) => { const [u, v] = [p.toArray(), b[i].toArray()]; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += w[i] * u[r] * v[c]; });
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy]];
  let q = [1, 0.1, 0.2, 0.3];
  for (let k = 0; k < 400; k++) {
    const n = N.map((row, i) => row.reduce((s, x, j) => s + x * q[j], 0) + 10 * q[i]);
    const l = Math.hypot(...n);
    q = n.map((x) => x / l);
  }
  return new THREE.Quaternion(q[1], q[2], q[3], q[0]);
}
