"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { dissectionStage, tissueStyle } from "@/components/anatomy/tissueGlow";
import { prefersReducedMotion } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { explodeVector } from "../layers";
import { homeCamera, stageAlpha, useLabStore, type Axis } from "../labStore";
import { labelNodes } from "./labels";
import { useSectionStore } from "./sectionStore";
import { axisRange, basePosition, cutSection, FRAMES, sectionSize, sliceMesh, structureAt, type SliceMesh } from "./slicer";

interface Part {
  id: string;
  mesh: THREE.Mesh;
  base: THREE.Vector3;
  offset: THREE.Vector3;
  /** A surface point near the structure's middle, relative to its base position. */
  anchor: THREE.Vector3;
}

/** Surface vertex closest to the bounding-box centre, so labels of curved organs touch the organ. */
function anchorFor(mesh: THREE.Mesh, base: THREE.Vector3): THREE.Vector3 {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const centre = geometry.boundingBox!.getCenter(new THREE.Vector3());
  const attr = geometry.getAttribute("position");
  const p = new THREE.Vector3();
  const best = new THREE.Vector3();
  let d = Infinity;
  const step = Math.max(1, Math.floor(attr.count / 3000));
  for (let i = 0; i < attr.count; i += step) {
    p.fromBufferAttribute(attr, i);
    const dist = p.distanceToSquared(centre);
    if (dist < d) {
      d = dist;
      best.copy(p);
    }
  }
  return best.multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(base);
}

/** The loaded structures, once the (cached, shared) model is really attached to this canvas. */
function useParts(): Part[] {
  const scene = useThree((s) => s.scene);
  const ids = useAnatomyStore((s) => s.loadedIds);
  const [ready, setReady] = useState(false);
  useFrame(() => {
    const present = ids.length > 0 && !!scene.getObjectByName(ids[0]);
    if (present !== ready) setReady(present);
  });
  return useMemo(() => {
    if (!ready) return [];
    return ids.flatMap((id) => {
      let mesh: THREE.Mesh | null = null;
      scene.getObjectByName(id)?.traverse((o) => {
        if (!mesh && o instanceof THREE.Mesh) mesh = o;
      });
      if (!mesh) return [];
      const m = mesh as THREE.Mesh;
      const base = basePosition(m);
      return [{ id, mesh: m, base, offset: new THREE.Vector3(...explodeVector(id)), anchor: anchorFor(m, base) }];
    });
  }, [scene, ids, ready]);
}

/** Pushes the dissection into the shared model styling, and withdraws it when the lab closes. */
function Stage() {
  useEffect(() => {
    const apply = () => {
      const lab = useLabStore.getState();
      dissectionStage.alpha.clear();
      for (const id of useAnatomyStore.getState().loadedIds) dissectionStage.alpha.set(id, stageAlpha(id, lab));
      useAnatomyStore.getState().setHighlight(lab.staging?.highlight ?? []);
    };
    const glow = tissueStyle.highlightEmissive;
    tissueStyle.highlightEmissive = 0.35;
    dissectionStage.active = true;
    apply();
    const offLab = useLabStore.subscribe(apply);
    const offModel = useAnatomyStore.subscribe((s, p) => {
      if (s.loadedIds !== p.loadedIds) apply();
    });
    return () => {
      offLab();
      offModel();
      dissectionStage.active = false;
      dissectionStage.alpha.clear();
      tissueStyle.highlightEmissive = glow;
      useAnatomyStore.getState().setHighlight([]);
    };
  }, []);
  return null;
}

/** Exploded view: offsets each mesh from its recorded base position, and puts it back exactly. */
function Explode({ parts }: { parts: Part[] }) {
  const amount = useRef(0);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  useFrame((_, dt) => {
    const s = useLabStore.getState();
    const goal = s.mode === "explode" ? s.separation : 0;
    if (amount.current === goal) return;
    const next = reduced ? goal : THREE.MathUtils.damp(amount.current, goal, 4.5, Math.min(dt, 0.2));
    amount.current = Math.abs(next - goal) < 0.0005 ? goal : next;
    for (const p of parts) p.mesh.position.copy(p.base).addScaledVector(p.offset, amount.current);
  });
  useEffect(
    () => () => {
      for (const p of parts) p.mesh.position.copy(p.base);
      amount.current = 0;
    },
    [parts],
  );
  return null;
}

/** Removes the half of the body in front of the plane (GPU clipping) and draws the true cut face. */
function SectionCut({ parts }: { parts: Part[] }) {
  const gl = useThree((s) => s.gl);
  const plane = useMemo(() => new THREE.Plane(), []);
  const face = useRef<THREE.Mesh>(null);
  const last = useRef("");
  const lastCut = useRef(0);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaTest: 0.5, color: "#d8d8d8" }), []);
  const slices = useMemo(() => parts.map((p) => sliceMesh(p.id, p.mesh)), [parts]);

  useEffect(() => {
    if (!slices.length) return;
    const range = (a: Axis) => axisRange(slices, a);
    useSectionStore.setState({
      ranges: { axial: range("axial"), sagittal: range("sagittal"), coronal: range("coronal") },
      centres: Object.fromEntries(slices.map((m) => [m.id, [0, 1, 2].map((i) => (m.min[i] + m.max[i]) / 2) as [number, number, number]])),
    });
    const before = gl.localClippingEnabled;
    gl.localClippingEnabled = true;
    const materials = parts.map((p) => p.mesh.material as THREE.Material);
    for (const m of materials) {
      m.clippingPlanes = [plane];
      m.needsUpdate = true;
    }
    dissectionStage.accept = (hit) => plane.distanceToPoint(hit.point) >= 0;
    dissectionStage.faceId = (hit) => {
      const s = useSectionStore.getState().section;
      return s && hit.object === face.current ? structureAt(s, hit.point) : null;
    };
    return () => {
      for (const m of materials) {
        m.clippingPlanes = null;
        m.needsUpdate = true;
      }
      gl.localClippingEnabled = before;
      dissectionStage.accept = null;
      dissectionStage.faceId = null;
      useSectionStore.setState({ section: null });
    };
  }, [gl, parts, plane, slices]);

  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );

  useFrame(({ clock }) => {
    if (!slices.length || !face.current) return;
    const lab = useLabStore.getState();
    const { axis, flip } = lab;
    const position = lab.plane[axis];
    const { n, u, v } = FRAMES[axis];
    // Keeps the side below / behind / to the body's right of the plane (or the other, flipped).
    const sign = flip ? 1 : -1;
    plane.normal.set(0, 0, 0).setComponent(n, sign);
    plane.constant = -sign * position;

    const visible: SliceMesh[] = slices.filter((m) => stageAlpha(m.id, lab) > 0.3);
    const key = `${axis}|${position.toFixed(5)}|${visible.map((m) => m.id).join()}`;
    // Recompute only on change, and at most ~20 times a second while the slider is dragged.
    if (key === last.current || clock.elapsedTime - lastCut.current < 0.05) return;
    last.current = key;
    lastCut.current = clock.elapsedTime;
    const s = cutSection(slices, visible, axis, position);
    material.map?.dispose();
    const map = new THREE.DataTexture(s.pixels, s.width, s.height);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    if (!material.map) material.needsUpdate = true;
    material.map = map;
    const [w, h] = sectionSize(s);
    const mesh = face.current;
    mesh.matrix.makeBasis(u.clone().multiplyScalar(w), v.clone().multiplyScalar(h), new THREE.Vector3().crossVectors(u, v));
    const centre = u.clone().multiplyScalar(s.u0 + w / 2).addScaledVector(v, s.v0 + h / 2);
    centre.setComponent(n, position);
    mesh.matrix.setPosition(centre);
    mesh.matrixWorldNeedsUpdate = true;
    useSectionStore.setState({ section: s });
  });

  return (
    // The (empty) handler makes the face part of pointer picking; AnatomyModel resolves the structure.
    <mesh ref={face} material={material} matrixAutoUpdate={false} frustumCulled={false} onClick={() => {}} onPointerMove={() => {}}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
}

const tmp = new THREE.Vector3();
const ROW = 19;

/**
 * Atlas-style labels: names stand in two columns beside the model, joined to their structures by
 * leader lines. With only a few labels they sit next to the structure instead.
 */
function LabelLayout({ parts }: { parts: Part[] }) {
  const byId = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const ys = useRef(new Map<string, number>());
  useFrame(({ camera, size }) => {
    if (!labelNodes.size) return;
    const many = labelNodes.size > 3;
    const cols: { id: string; x: number; y: number }[][] = [[], []];
    for (const [id, n] of labelNodes) {
      const p = byId.get(id);
      if (!p) {
        n.text.style.opacity = "0";
        continue;
      }
      tmp.copy(p.anchor).sub(p.base).add(p.mesh.position).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * size.width;
      const y = (-tmp.y * 0.5 + 0.5) * size.height;
      const off = tmp.z > 1 || x < 0 || y < 0 || x > size.width || y > size.height;
      const o = off ? "0" : "1";
      n.text.style.opacity = o;
      n.line.style.opacity = o;
      n.dot.style.opacity = o;
      if (!off) cols[x < size.width / 2 ? 0 : 1].push({ id, x, y });
    }
    const top = 96;
    const bottom = size.height - 150;
    cols.forEach((col, side) => {
      col.sort((a, b) => a.y - b.y);
      // Push labels apart downwards, then shift the column back up if it overruns.
      const goal = col.map((c) => THREE.MathUtils.clamp(many ? c.y : c.y - 34, top, bottom));
      for (let i = 1; i < goal.length; i++) goal[i] = Math.max(goal[i], goal[i - 1] + ROW);
      for (let i = goal.length - 1; i >= 0; i--) goal[i] = Math.min(goal[i], bottom - (goal.length - 1 - i) * ROW);
      col.forEach((c, i) => {
        const n = labelNodes.get(c.id)!;
        const y = ys.current.get(c.id) ?? goal[i];
        const yy = y + (goal[i] - y) * 0.2;
        ys.current.set(c.id, yy);
        const w = n.text.offsetWidth;
        const x = many ? (side ? size.width - 14 - w : 14) : THREE.MathUtils.clamp(c.x + (side ? 56 : -56 - w), 8, size.width - w - 8);
        n.text.style.transform = `translate3d(${x.toFixed(1)}px, ${(yy - 9).toFixed(1)}px, 0)`;
        n.line.setAttribute("x1", (side ? x - 4 : x + w + 4).toFixed(1));
        n.line.setAttribute("y1", yy.toFixed(1));
        n.line.setAttribute("x2", c.x.toFixed(1));
        n.line.setAttribute("y2", c.y.toFixed(1));
        n.dot.setAttribute("cx", c.x.toFixed(1));
        n.dot.setAttribute("cy", c.y.toFixed(1));
      });
    });
  });
  return null;
}

export function LabLayers() {
  const parts = useParts();
  const mode = useLabStore((s) => s.mode);
  const scene = useThree((s) => s.scene);
  // Frame the body once the model is really here; earlier there is nothing to measure.
  const ready = parts.length > 0;
  useEffect(() => {
    // A guide opened by a link frames its own first step.
    if (ready && !useLabStore.getState().guide) homeCamera();
  }, [ready]);
  // Development only: lets tests inspect transforms and visibility.
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const w = window as unknown as { __hxLab?: unknown };
    w.__hxLab = { scene, parts, lab: useLabStore, section: useSectionStore, anatomy: useAnatomyStore, THREE };
    return () => {
      delete w.__hxLab;
    };
  }, [scene, parts]);
  return (
    <>
      <Stage />
      <Explode parts={parts} />
      {mode === "section" && <SectionCut parts={parts} />}
      <LabelLayout parts={parts} />
    </>
  );
}
