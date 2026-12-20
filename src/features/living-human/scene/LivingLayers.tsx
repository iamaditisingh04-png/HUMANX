"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useAnatomyStore } from "@/lib/store";
import { tissueGlow, tissueStyle } from "@/components/anatomy/tissueGlow";
import type { TissueUniforms } from "@/components/anatomy/materials";
import { prefersReducedMotion } from "@/lib/motion";
import { resetRuntime, simRuntime, stepSimulation, useSimStore } from "../simStore";
import { CIRCULATION_STEPS, MUSCLES } from "../content";
import { buildCirculation, buildNeural, chamberCenters, oxyAt, sampleAt, worldBox, type BuiltPath } from "./anchors";
import { prepareHeartChambers } from "./heartChambers";
import { labelAnchors, labelElements, useSimLabels, type SimLabel } from "./labels";

const OXY = new THREE.Color("#d2544c");
const DEOXY = new THREE.Color("#5f74d4");
const NEURAL = new THREE.Color("#97e3f0");

/**
 * True once the anatomical model is actually attached to this canvas's scene. The store's
 * loadedIds survive client navigation (the GLB is cached), so they can be set before the
 * model is mounted here; geometry-derived layers wait for the real objects instead.
 */
function useLoaded() {
  const scene = useThree((s) => s.scene);
  const usable = useAnatomyStore((s) => s.loadedIds.length > 0 && !s.model.active.isPlaceholder);
  const [inScene, setInScene] = useState(false);
  useFrame(() => {
    const present = usable && !!scene.getObjectByName("heart");
    if (present !== inScene) setInScene(present);
  });
  return usable && inScene;
}

// ------------------------------------------------------------------ clock

/** Advances the simulation models; pauses with the UI, honours speed and reset. */
function SimDriver() {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    // Development-only handle for inspecting the simulation from the browser console.
    if (process.env.NODE_ENV === "development") (window as unknown as { __hxLiving?: unknown }).__hxLiving = { scene, runtime: simRuntime };
  }, [scene]);
  useEffect(() => {
    resetRuntime();
    // Reduced motion: start paused, the student starts the animation explicitly.
    if (prefersReducedMotion()) useSimStore.getState().set({ running: false });
    tissueStyle.highlightEmissive = 0.15;
    let last = useSimStore.getState().resetNonce;
    const unsub = useSimStore.subscribe((s) => {
      if (s.resetNonce !== last) {
        last = s.resetNonce;
        resetRuntime();
      }
    });
    return () => {
      unsub();
      tissueStyle.highlightEmissive = 1;
    };
  }, []);
  useFrame((_, dt) => {
    const s = useSimStore.getState();
    if (s.running) stepSimulation(Math.min(dt, 0.1) * s.speed);
    else if (s.breathMode === "manual") stepSimulation(0);
  });
  return null;
}

// ------------------------------------------------------------------ organ deformation

function uniformsOf(obj: THREE.Object3D | undefined): TissueUniforms | null {
  const m = (obj as THREE.Mesh | undefined)?.material as THREE.Material | undefined;
  return (m?.userData?.hxUniforms as TissueUniforms | undefined) ?? null;
}

/**
 * Heart chambers, lungs and rib cage move through vertex deformation in the shared tissue
 * shader (no new meshes). The heart and lungs keep working in every simulation, as in life.
 */
function OrganMotion() {
  const scene = useThree((s) => s.scene);
  const loaded = useLoaded();
  const targets = useMemo(() => {
    if (!loaded) return [];
    const out: { u: TissueUniforms; mode: number; kind: "heart" | "breath" }[] = [];
    for (const [id, mode, kind] of [
      ["heart", 1, "heart"],
      ["lung_left", 2, "breath"],
      ["lung_right", 2, "breath"],
      ["rib_cage", 3, "breath"],
    ] as const) {
      const mesh = scene.getObjectByName(id) as THREE.Mesh | undefined;
      const u = uniformsOf(mesh);
      if (!mesh?.geometry || !u) continue;
      if (id === "heart" && !prepareHeartChambers(mesh.geometry)) continue;
      mesh.geometry.computeBoundingBox();
      u.uHxBoxMin.value.copy(mesh.geometry.boundingBox!.min);
      u.uHxBoxMax.value.copy(mesh.geometry.boundingBox!.max);
      out.push({ u, mode, kind });
    }
    return out;
  }, [loaded, scene]);

  // The model is shared with the hub and the explorer: switch deformation off on leave.
  useEffect(() => {
    for (const t of targets) t.u.uHxDefMode.value = t.mode;
    return () => {
      for (const t of targets) {
        t.u.uHxDefMode.value = 0;
        t.u.uHxDef.value.set(0, 0, 0, 0);
      }
    };
  }, [targets]);

  useFrame(() => {
    const sim = useSimStore.getState().sim;
    const { cardiac, breath } = simRuntime;
    for (const t of targets) {
      if (t.kind === "heart") t.u.uHxDef.value.set(cardiac.atria, cardiac.ventricles, 0, 0);
      // Breathing is exaggerated slightly in its own simulation so the motion is readable.
      else t.u.uHxDef.value.set(breath.volume * (sim === "breathing" ? 1 : 0.6), 0, 0, 0);
    }
  });
  return null;
}

// ------------------------------------------------------------------ diaphragm (schematic)

/** The model has no diaphragm mesh, so a schematic dome sits under the lungs and flattens on inspiration. */
function Diaphragm() {
  const scene = useThree((s) => s.scene);
  const loaded = useLoaded();
  const sim = useSimStore((s) => s.sim);
  const ref = useRef<THREE.Mesh>(null);
  const setup = useMemo(() => {
    if (!loaded) return null;
    const l = worldBox(scene, "lung_left");
    const r = worldBox(scene, "lung_right");
    if (!l || !r) return null;
    const box = l.clone().union(r);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    return { apex: new THREE.Vector3(c.x, box.min.y + size.y * 0.1, c.z), w: size.x * 0.55, d: size.z * 0.55, h: size.y * 0.16 };
  }, [loaded, scene]);
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 48, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), []);
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#9b4a3e",
        roughness: 0.5,
        sheen: 0.6,
        sheenColor: new THREE.Color("#d79a8c"),
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);

  useFrame(() => {
    const m = ref.current;
    if (!m || !setup) return;
    const v = simRuntime.breath.volume;
    // Contraction pulls the central tendon down (≈1–2 cm in quiet breathing) and flattens the dome.
    const flatten = 1 - 0.3 * v;
    m.scale.set(setup.w, setup.h * flatten, setup.d);
    m.position.set(setup.apex.x, setup.apex.y - setup.h * flatten - v * setup.h * 0.35, setup.apex.z);
    labelAnchors.get("diaphragm")?.set(setup.apex.x - setup.w * 0.55, m.position.y + setup.h * flatten * 0.75, setup.apex.z + setup.d * 0.4);
  });
  if (!setup || sim !== "breathing") return null;
  return <mesh ref={ref} geometry={geometry} material={material} renderOrder={2} />;
}

// ------------------------------------------------------------------ glowing pathways

const TUBE_VERT = /* glsl */ `
attribute vec3 color;
varying float vU;
varying vec3 vColor;
void main() {
  vU = uv.x;
  vColor = color;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const TUBE_FRAG = /* glsl */ `
uniform float uBase;
uniform float uDim;
uniform vec2 uRange;
uniform float uHead;
uniform float uTrail;
uniform float uOpacity;
varying float vU;
varying vec3 vColor;
void main() {
  float inRange = step(uRange.x, vU) * step(vU, uRange.y);
  float a = uBase * mix(uDim, 1.0, inRange);
  float d = uHead - vU;
  a += step(0.0, d) * exp(-d / uTrail) * 0.8 + exp(-d * d * 9000.0) * 1.4;
  gl_FragColor = vec4(vColor * a * uOpacity, 1.0);
}`;

function makeTube(path: BuiltPath, radius: number, colorAt: (u: number) => THREE.Color) {
  const segs = Math.max(64, Math.round(path.length * 260));
  const geom = new THREE.TubeGeometry(path.curve, segs, radius, 6, false);
  const uv = geom.getAttribute("uv");
  const colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) colorAt(uv.getX(i)).toArray(colors, i * 3);
  geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.ShaderMaterial({
    vertexShader: TUBE_VERT,
    fragmentShader: TUBE_FRAG,
    uniforms: {
      uBase: { value: 0.22 },
      uDim: { value: 1 },
      uRange: { value: new THREE.Vector2(0, 1) },
      uHead: { value: -1 },
      uTrail: { value: 0.06 },
      uOpacity: { value: 0 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  return mesh;
}

const POINT_VERT = /* glsl */ `
attribute vec3 color;
attribute float aAlpha;
uniform float uSize;
uniform float uViewport;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * projectionMatrix[1][1] * uViewport * 0.5 / -mv.z;
  vColor = color;
  vAlpha = aAlpha;
}`;
const POINT_FRAG = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = dot(c, c) * 4.0;
  if (r > 1.0) discard;
  float a = (1.0 - r) * (1.0 - r);
  gl_FragColor = vec4(vColor * a * vAlpha * uOpacity, 1.0);
}`;

/** Fades a layer in and out instead of popping. */
function useFade(visible: boolean) {
  const f = useRef(0);
  return (dt: number) => {
    f.current = THREE.MathUtils.damp(f.current, visible ? 1 : 0, 5, dt);
    return f.current;
  };
}

// ------------------------------------------------------------------ circulation

function CirculationLayer() {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const loaded = useLoaded();
  const sim = useSimStore((s) => s.sim);
  const visible = sim === "circulation";
  const fade = useFade(visible);
  const model = useMemo(() => (loaded ? buildCirculation(scene) : null), [loaded, scene]);

  const built = useMemo(() => {
    if (!model) return null;
    const tubes = model.paths.map((p) => makeTube(p, 0.0016, (u) => DEOXY.clone().lerp(OXY, oxyAt(p, u))));
    // Particles spread along each path in proportion to its length.
    const total = model.paths.reduce((a, p) => a + p.length, 0);
    const N = 560;
    const owner: number[] = [];
    const u: number[] = [];
    model.paths.forEach((p, i) => {
      const n = Math.max(12, Math.round((N * p.length) / total));
      for (let k = 0; k < n; k++) {
        owner.push(i);
        u.push((k + Math.random() * 0.6) / n);
      }
    });
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(owner.length * 3), 3));
    geom.setAttribute("color", new THREE.BufferAttribute(new Float32Array(owner.length * 3), 3));
    geom.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(owner.length), 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      uniforms: { uSize: { value: 0.0105 }, uViewport: { value: 800 }, uOpacity: { value: 0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geom, mat);
    points.renderOrder = 11;
    points.frustumCulled = false;
    return { tubes, points, owner: Int16Array.from(owner), u: Float32Array.from(u) };
  }, [model]);

  useEffect(
    () => () => {
      if (!built) return;
      for (const t of built.tubes) {
        t.geometry.dispose();
        (t.material as THREE.Material).dispose();
      }
      built.points.geometry.dispose();
      (built.points.material as THREE.Material).dispose();
    },
    [built],
  );

  const tmp = useMemo(() => new THREE.Vector3(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const size = useMemo(() => new THREE.Vector2(), []);

  useFrame((_, dt) => {
    if (!built || !model) return;
    const o = fade(dt);
    const s = useSimStore.getState();
    const step = s.followStep !== null ? CIRCULATION_STEPS[s.followStep] : null;
    // Highlight range per path for the followed step.
    const ranges = model.paths.map((p) => {
      if (!step) return null;
      for (const seg of step.segments) {
        if (!p.id.startsWith(seg.paths)) continue;
        const from = seg.from.map((n) => p.at[n]).find((v) => v !== undefined);
        const to = seg.to.map((n) => p.at[n]).find((v) => v !== undefined);
        if (from !== undefined && to !== undefined) return [from, to] as const;
      }
      return [2, 2] as const; // nothing on this path
    });
    built.tubes.forEach((t, i) => {
      const m = t.material as THREE.ShaderMaterial;
      m.uniforms.uOpacity.value = o;
      const r = ranges[i];
      m.uniforms.uRange.value.set(r ? r[0] : 0, r ? r[1] : 1);
      m.uniforms.uDim.value = r ? 0.18 : 1;
      m.uniforms.uBase.value = r ? 0.6 : 0.3;
    });
    const pm = built.points.material as THREE.ShaderMaterial;
    pm.uniforms.uOpacity.value = o;
    pm.uniforms.uViewport.value = gl.getDrawingBufferSize(size).y;
    built.points.visible = o > 0.01;
    for (const t of built.tubes) t.visible = o > 0.01;
    if (o < 0.01) return;

    // Blood moves fastest during ventricular ejection (pulsatile flow); speeds are not to scale.
    const simDt = s.running ? Math.min(dt, 0.1) * s.speed : 0;
    const surge = 0.45 + 1.25 * simRuntime.cardiac.ejection;
    const pos = built.points.geometry.getAttribute("position") as THREE.BufferAttribute;
    const colA = built.points.geometry.getAttribute("color") as THREE.BufferAttribute;
    const alpha = built.points.geometry.getAttribute("aAlpha") as THREE.BufferAttribute;
    for (let i = 0; i < built.u.length; i++) {
      const p = model.paths[built.owner[i]];
      let u = built.u[i] + (simDt * 0.11 * surge) / p.length;
      if (u > 1) u -= 1;
      built.u[i] = u;
      sampleAt(p, u, tmp);
      pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
      col.copy(DEOXY).lerp(OXY, oxyAt(p, u));
      colA.setXYZ(i, col.r, col.g, col.b);
      const r = ranges[built.owner[i]];
      alpha.setX(i, r ? (u >= r[0] && u <= r[1] ? 1 : 0.1) : 0.85);
    }
    pos.needsUpdate = true;
    colA.needsUpdate = true;
    alpha.needsUpdate = true;
  });

  if (!built) return null;
  return (
    <group>
      {built.tubes.map((t) => (
        <primitive key={t.uuid} object={t} />
      ))}
      <primitive object={built.points} />
    </group>
  );
}

// ------------------------------------------------------------------ neural pathways

const SYNAPSE_VERT = POINT_VERT;

function NeuralLayer() {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const loaded = useLoaded();
  const sim = useSimStore((s) => s.sim);
  const pathway = useSimStore((s) => s.pathway);
  const fade = useFade(sim === "neural");
  const models = useMemo(() => (loaded ? buildNeural(scene) : {}), [loaded, scene]);
  const model = models[pathway] ?? null;

  const built = useMemo(() => {
    if (!model) return null;
    const tube = makeTube(model.path, 0.0014, () => NEURAL);
    const geom = new THREE.BufferGeometry();
    const pts = model.synapses.map((f) => sampleAt(model.path, f, new THREE.Vector3()));
    geom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts.flatMap((p) => p.toArray())), 3));
    geom.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pts.flatMap(() => [0.75, 0.92, 1])), 3));
    geom.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(pts.length).fill(0.3), 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: SYNAPSE_VERT,
      fragmentShader: POINT_FRAG,
      uniforms: { uSize: { value: 0.03 }, uViewport: { value: 800 }, uOpacity: { value: 0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const synapses = new THREE.Points(geom, mat);
    synapses.renderOrder = 12;
    synapses.frustumCulled = false;
    return { tube, synapses };
  }, [model]);

  useEffect(
    () => () => {
      if (!built) return;
      built.tube.geometry.dispose();
      (built.tube.material as THREE.Material).dispose();
      built.synapses.geometry.dispose();
      (built.synapses.material as THREE.Material).dispose();
    },
    [built],
  );

  // The structure that responds glows when the signal arrives; cleared on change/unmount.
  useEffect(() => {
    const id = model?.effector;
    if (!id) return;
    const color = new THREE.Color(id === "brain" ? "#9386d8" : id === "heart" ? "#65d6e8" : "#e0845f");
    const entry = { color, intensity: 0 };
    tissueGlow.set(id, entry);
    return () => {
      if (tissueGlow.get(id) === entry) tissueGlow.delete(id);
    };
  }, [model]);

  const size = useMemo(() => new THREE.Vector2(), []);
  useFrame((_, dt) => {
    if (!built || !model) return;
    const o = fade(dt);
    built.tube.visible = built.synapses.visible = o > 0.01;
    const sig = simRuntime.signal;
    const tm = built.tube.material as THREE.ShaderMaterial;
    tm.uniforms.uOpacity.value = o;
    tm.uniforms.uBase.value = 0.3;
    tm.uniforms.uHead.value = sig.head;
    tm.uniforms.uTrail.value = 0.08;
    const sm = built.synapses.material as THREE.ShaderMaterial;
    sm.uniforms.uOpacity.value = o;
    sm.uniforms.uViewport.value = gl.getDrawingBufferSize(size).y;
    const alpha = built.synapses.geometry.getAttribute("aAlpha") as THREE.BufferAttribute;
    let pulse = 0;
    model.synapses.forEach((f, i) => {
      // Synapses flash as the impulse crosses them (transmitter release), then settle.
      const d = sig.head - f;
      const k = d >= 0 && d < 0.25 ? Math.exp(-d * 14) : 0;
      pulse = Math.max(pulse, k);
      alpha.setX(i, 0.25 + k * 1.4);
    });
    simRuntime.synapsePulse = pulse;
    alpha.needsUpdate = true;
    const glow = model.effector ? tissueGlow.get(model.effector) : undefined;
    if (glow) glow.intensity = sim === "neural" ? sig.response * 0.55 : 0;
  });

  if (!built) return null;
  return (
    <group>
      <primitive object={built.tube} />
      <primitive object={built.synapses} />
    </group>
  );
}

// ------------------------------------------------------------------ muscle activation

/**
 * The model has no skeleton rig, so muscles cannot move joints honestly. Activation is shown
 * as tissue glow (an isometric-style demonstration) and the attached bones are labelled.
 */
function MuscleLayer() {
  const sim = useSimStore((s) => s.sim);
  const muscle = useSimStore((s) => s.muscle);
  const ids = useMemo(() => (sim === "muscle" ? MUSCLES[muscle].meshes : []), [sim, muscle]);

  useEffect(() => {
    const color = new THREE.Color("#e0845f");
    const entries = ids.map((id) => [id, { color, intensity: 0 }] as const);
    for (const [id, e] of entries) tissueGlow.set(id, e);
    return () => {
      for (const [id, e] of entries) if (tissueGlow.get(id) === e) tissueGlow.delete(id);
    };
  }, [ids]);

  useFrame(() => {
    const a = simRuntime.muscle.activation;
    for (const id of ids) {
      const g = tissueGlow.get(id);
      if (g) g.intensity = 0.06 + a * 0.5;
    }
  });
  return null;
}

// ------------------------------------------------------------------ labels

/** Chooses the labels for the active simulation and computes their anchors from the model. */
function LabelSource() {
  const scene = useThree((s) => s.scene);
  const loaded = useLoaded();
  const sim = useSimStore((s) => s.sim);
  const pathway = useSimStore((s) => s.pathway);
  const muscle = useSimStore((s) => s.muscle);
  const neural = useMemo(() => (loaded ? buildNeural(scene) : {}), [loaded, scene]);

  useEffect(() => {
    labelAnchors.clear();
    if (!loaded) return useSimLabels.getState().setLabels([]);
    const labels: SimLabel[] = [];
    const add = (id: string, text: string, p: THREE.Vector3 | null | undefined, tone: SimLabel["tone"] = "neutral", dx?: number, dy?: number) => {
      if (!p) return;
      labels.push({ id, text, tone, dx, dy });
      labelAnchors.set(id, p.clone());
    };
    const center = (id: string) => worldBox(scene, id)?.getCenter(new THREE.Vector3());
    const ch = chamberCenters(scene);

    if (sim === "heartbeat" || sim === "circulation") {
      // Text is pushed outwards from the heart (the body's right is screen-left from the front).
      const circ = sim === "circulation";
      add("ra", "Right atrium", ch?.["right-atrium"], circ ? "deoxy" : "neutral", -70, -18);
      add("rv", "Right ventricle", ch?.["right-ventricle"], circ ? "deoxy" : "neutral", -60, 46);
      add("la", "Left atrium", ch?.["left-atrium"], circ ? "oxy" : "neutral", 70, -40);
      add("lv", "Left ventricle", ch?.["left-ventricle"], circ ? "oxy" : "neutral", 64, 30);
    }
    if (sim === "circulation") {
      const aorta = worldBox(scene, "aorta");
      if (aorta) add("aorta", "Aorta", new THREE.Vector3(aorta.max.x, aorta.max.y - 0.01, aorta.max.z), "oxy");
      const lr = worldBox(scene, "lung_right");
      if (lr) add("lungs", "Lung capillaries · gas exchange", new THREE.Vector3(THREE.MathUtils.lerp(lr.min.x, lr.max.x, 0.3), THREE.MathUtils.lerp(lr.min.y, lr.max.y, 0.4), lr.max.z), "neutral", 30, 40);
      const heart = worldBox(scene, "heart");
      if (heart) add("cava", "Venae cavae (schematic)", new THREE.Vector3(heart.min.x - 0.02, heart.min.y - 0.05, heart.max.z), "schematic");
    }
    if (sim === "breathing") {
      add("trachea", "Trachea", center("trachea"));
      add("lung_left", "Left lung", center("lung_left"));
      add("lung_right", "Right lung", center("lung_right"));
      const ribs = worldBox(scene, "rib_cage");
      if (ribs) add("ribs", "Rib cage · external intercostals", new THREE.Vector3(ribs.max.x, ribs.min.y + (ribs.max.y - ribs.min.y) * 0.35, ribs.max.z));
      labels.push({ id: "diaphragm", text: "Diaphragm (schematic)", tone: "schematic" });
      labelAnchors.set("diaphragm", new THREE.Vector3());
    }
    if (sim === "neural") {
      for (const l of neural[pathway]?.labels ?? []) add(`n-${l.id}`, l.text, l.p, "neural");
    }
    if (sim === "muscle") {
      for (const l of MUSCLES[muscle].labels) {
        const b = worldBox(scene, l.mesh);
        if (!b) continue;
        const [fx, fy, fz] = l.at;
        const p = new THREE.Vector3(THREE.MathUtils.lerp(b.min.x, b.max.x, fx), THREE.MathUtils.lerp(b.min.y, b.max.y, fy), THREE.MathUtils.lerp(b.min.z, b.max.z, fz));
        add(`m-${l.id}`, l.text, p, l.tone ?? "neutral", l.dx, l.dy);
      }
    }
    useSimLabels.getState().setLabels(labels);
  }, [loaded, scene, sim, pathway, muscle, neural]);

  useEffect(() => () => useSimLabels.getState().setLabels([]), []);
  return null;
}

/** Projects every label anchor to the screen each frame (DOM labels, no React updates). */
function LabelTracker() {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    for (const [id, el] of labelElements) {
      const a = labelAnchors.get(id);
      if (!a) {
        el.style.opacity = "0";
        continue;
      }
      v.copy(a).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = v.z < 1 ? "1" : "0";
    }
  });
  return null;
}

/** Everything the Living Human adds to the shared anatomy canvas. */
export function LivingLayers() {
  return (
    <>
      <SimDriver />
      <OrganMotion />
      <Diaphragm />
      <CirculationLayer />
      <NeuralLayer />
      <MuscleLayer />
      <LabelSource />
      <LabelTracker />
    </>
  );
}

export type { BuiltPath };
