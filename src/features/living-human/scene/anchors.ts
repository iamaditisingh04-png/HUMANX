import * as THREE from "three";
import { prepareHeartChambers, type Chamber } from "./heartChambers";
import type { PathwayId } from "../simStore";

/**
 * Builds the Living Human pathways from the loaded anatomy. Positions come from the real
 * meshes where the model has them (heart chambers, aorta, lungs, brain, vertebral column,
 * muscles, bones). Vessels and nerves the model does not contain (venae cavae, pulmonary
 * vessels, peripheral nerves, the spinal cord itself) are schematic curves between those
 * anchors — the UI labels them as such.
 */

export interface PathPoint {
  name: string;
  p: THREE.Vector3;
  /** Circulation: blood oxygenation at this point, 0 (deoxygenated) … 1 (oxygenated). */
  oxy?: number;
}

export interface BuiltPath {
  id: string;
  curve: THREE.CatmullRomCurve3;
  points: PathPoint[];
  /** Arc-length fraction (0..1) of each named control point. */
  at: Record<string, number>;
  /** Arc-length samples of position and oxygenation (for particles and tube colours). */
  samples: THREE.Vector3[];
  oxy: Float32Array;
  length: number;
}

const SAMPLES = 400;

export function buildPath(id: string, points: PathPoint[]): BuiltPath {
  const curve = new THREE.CatmullRomCurve3(
    points.map((q) => q.p),
    false,
    "centripetal",
  );
  const lengths = curve.getLengths(SAMPLES * 2);
  const total = lengths[lengths.length - 1] || 1;
  const at: Record<string, number> = {};
  const fr: number[] = [];
  points.forEach((q, i) => {
    const k = Math.round((i / Math.max(1, points.length - 1)) * (lengths.length - 1));
    const f = lengths[k] / total;
    at[q.name] = f;
    fr.push(f);
  });
  const samples: THREE.Vector3[] = [];
  const oxy = new Float32Array(SAMPLES + 1);
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    samples.push(curve.getPointAt(u));
    // Piecewise-linear oxygenation between control points.
    let j = 0;
    while (j < fr.length - 2 && fr[j + 1] < u) j++;
    const a = points[j].oxy ?? 0;
    const b = points[j + 1]?.oxy ?? a;
    const t = fr[j + 1] > fr[j] ? THREE.MathUtils.clamp((u - fr[j]) / (fr[j + 1] - fr[j]), 0, 1) : 0;
    oxy[i] = a + (b - a) * t;
  }
  return { id, curve, points, at, samples, oxy, length: total };
}

export function sampleAt(path: BuiltPath, u: number, out: THREE.Vector3) {
  const f = THREE.MathUtils.clamp(u, 0, 1) * SAMPLES;
  const i = Math.floor(f);
  const a = path.samples[i];
  const b = path.samples[Math.min(SAMPLES, i + 1)];
  return out.copy(a).lerp(b, f - i);
}

export function oxyAt(path: BuiltPath, u: number) {
  return path.oxy[Math.round(THREE.MathUtils.clamp(u, 0, 1) * SAMPLES)];
}

// ------------------------------------------------------------------ helpers

export function worldBox(scene: THREE.Object3D, id: string): THREE.Box3 | null {
  const obj = scene.getObjectByName(id);
  if (!obj) return null;
  obj.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(obj);
  return b.isEmpty() ? null : b;
}

/** World-space vertices of a mesh (decimated). */
function worldVertices(scene: THREE.Object3D, id: string, stride = 3): THREE.Vector3[] {
  const obj = scene.getObjectByName(id) as THREE.Mesh | undefined;
  const pos = obj?.geometry?.getAttribute("position") as THREE.BufferAttribute | undefined;
  if (!obj || !pos) return [];
  obj.updateWorldMatrix(true, false);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i += stride) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld));
  return out;
}

/** Centroids of horizontal slices between y0 (top) and y1 (bottom). */
function sliceCentroids(verts: THREE.Vector3[], y0: number, y1: number, n: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const hi = y0 + ((y1 - y0) * i) / n;
    const lo = y0 + ((y1 - y0) * (i + 1)) / n;
    const c = new THREE.Vector3();
    let k = 0;
    for (const v of verts) {
      if (v.y <= hi && v.y > lo) {
        c.add(v);
        k++;
      }
    }
    if (k > 4) out.push(c.divideScalar(k));
  }
  return out;
}

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerpBox = (b: THREE.Box3, fx: number, fy: number, fz: number) =>
  v3(THREE.MathUtils.lerp(b.min.x, b.max.x, fx), THREE.MathUtils.lerp(b.min.y, b.max.y, fy), THREE.MathUtils.lerp(b.min.z, b.max.z, fz));

/** World-space centre of each heart chamber, derived from the heart mesh. */
export function chamberCenters(scene: THREE.Object3D): Record<Chamber, THREE.Vector3> | null {
  const heart = scene.getObjectByName("heart") as THREE.Mesh | undefined;
  if (!heart?.geometry) return null;
  const info = prepareHeartChambers(heart.geometry);
  if (!info) return null;
  heart.updateWorldMatrix(true, false);
  const box = new THREE.Box3().setFromObject(heart);
  const fallback: Record<Chamber, THREE.Vector3> = {
    "right-atrium": lerpBox(box, 0.2, 0.62, 0.45),
    "left-atrium": lerpBox(box, 0.58, 0.75, 0.25),
    "right-ventricle": lerpBox(box, 0.4, 0.38, 0.75),
    "left-ventricle": lerpBox(box, 0.72, 0.3, 0.5),
  };
  const out = {} as Record<Chamber, THREE.Vector3>;
  for (const ch of Object.keys(fallback) as Chamber[]) {
    const c = info.centers[ch];
    out[ch] = c ? c.clone().applyMatrix4(heart.matrixWorld) : fallback[ch];
  }
  return out;
}

// ------------------------------------------------------------------ circulation

export interface CirculationModel {
  paths: BuiltPath[];
  chambers: Record<Chamber, THREE.Vector3>;
}

export function buildCirculation(scene: THREE.Object3D): CirculationModel | null {
  const ch = chamberCenters(scene);
  const heart = worldBox(scene, "heart");
  const aorta = worldBox(scene, "aorta");
  const lungL = worldBox(scene, "lung_left");
  const lungR = worldBox(scene, "lung_right");
  if (!ch || !heart || !lungL || !lungR) return null;
  const brain = worldBox(scene, "brain");
  const legL = worldBox(scene, "tibia_fibula_left");
  const legR = worldBox(scene, "tibia_fibula_right");
  const RA = ch["right-atrium"];
  const RV = ch["right-ventricle"];
  const LA = ch["left-atrium"];
  const LV = ch["left-ventricle"];
  const hTop = heart.max.y;
  const hSize = heart.getSize(new THREE.Vector3());

  // Pulmonary circulation (schematic vessels: the model has no pulmonary arteries or veins).
  const trunk = v3(heart.getCenter(new THREE.Vector3()).x + hSize.x * 0.05, hTop + hSize.y * 0.05, RV.z - hSize.z * 0.05);
  const lung = (b: THREE.Box3, side: 1 | -1, name: string): PathPoint[] => {
    const medial = side > 0 ? b.min.x : b.max.x;
    const hilum = v3(medial + side * (b.max.x - b.min.x) * 0.18, THREE.MathUtils.lerp(b.min.y, b.max.y, 0.6), THREE.MathUtils.lerp(b.min.z, b.max.z, 0.45));
    return [
      { name: `${name}-artery`, p: hilum.clone().add(v3(0, 0.012, 0)), oxy: 0 },
      { name: `${name}-capillaries-in`, p: lerpBox(b, side > 0 ? 0.72 : 0.28, 0.68, 0.5), oxy: 0 },
      { name: `${name}-alveoli`, p: lerpBox(b, side > 0 ? 0.82 : 0.18, 0.4, 0.45), oxy: 0.5 },
      { name: `${name}-capillaries-out`, p: lerpBox(b, side > 0 ? 0.58 : 0.42, 0.26, 0.45), oxy: 1 },
      { name: `${name}-vein`, p: hilum.clone().add(v3(0, -0.018, -0.01)), oxy: 1 },
    ];
  };
  const pulm = (side: 1 | -1, b: THREE.Box3, id: string) =>
    buildPath(id, [
      { name: "ra", p: RA, oxy: 0 },
      { name: "rv", p: RV, oxy: 0 },
      { name: "trunk", p: trunk, oxy: 0 },
      ...lung(b, side, "lung"),
      { name: "la", p: LA, oxy: 1 },
      { name: "lv", p: LV, oxy: 1 },
    ]);

  // Systemic circulation: ascending aorta → arch → descending aorta follow the aorta mesh.
  const aortaVerts = aorta ? worldVertices(scene, "aorta", 2) : [];
  let archTop = v3(LV.x - hSize.x * 0.1, hTop + hSize.y * 0.35, LV.z - hSize.z * 0.2);
  let descending: THREE.Vector3[] = [];
  if (aorta && aortaVerts.length) {
    const top = aortaVerts.filter((v) => v.y > aorta.max.y - 0.008);
    if (top.length) archTop = top.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(top.length);
    // Below the arch only the descending aorta remains, so slice centroids trace its centreline.
    const startY = Math.min(hTop - hSize.y * 0.05, archTop.y - 0.07);
    descending = sliceCentroids(aortaVerts, startY, aorta.min.y + 0.004, 9);
  }
  const ascending = v3(THREE.MathUtils.lerp(LV.x, archTop.x, 0.4) - hSize.x * 0.12, hTop + hSize.y * 0.02, THREE.MathUtils.lerp(LV.z, archTop.z, 0.3));
  const bif = descending.length ? descending[descending.length - 1] : v3(0, heart.min.y - 0.3, LV.z - 0.05);
  // Inferior vena cava: right of the aorta and slightly anterior (schematic).
  const ivc = (y: number) => v3(bif.x - 0.03, y, bif.z + 0.012);
  const svcTop = v3(RA.x - 0.005, hTop + hSize.y * 0.25, RA.z - 0.01);

  const systemicStart: PathPoint[] = [
    { name: "lv", p: LV, oxy: 1 },
    { name: "ascending", p: ascending, oxy: 1 },
    { name: "arch", p: archTop, oxy: 1 },
  ];
  const paths: BuiltPath[] = [pulm(-1, lungR, "pulmonary-right"), pulm(1, lungL, "pulmonary-left")];

  if (brain) {
    const neck = v3(archTop.x + 0.012, brain.min.y - 0.02, archTop.z + 0.02);
    paths.push(
      buildPath("systemic-head", [
        ...systemicStart,
        { name: "carotid", p: neck, oxy: 1 },
        { name: "capillaries-in", p: lerpBox(brain, 0.55, 0.45, 0.55), oxy: 1 },
        { name: "capillaries", p: lerpBox(brain, 0.45, 0.62, 0.45), oxy: 0.5 },
        { name: "capillaries-out", p: lerpBox(brain, 0.35, 0.35, 0.4), oxy: 0 },
        { name: "jugular", p: v3(neck.x - 0.045, neck.y, neck.z - 0.005), oxy: 0 },
        { name: "svc", p: svcTop, oxy: 0 },
        { name: "ra", p: RA, oxy: 0 },
      ]),
    );
  }
  for (const [leg, side, id] of [
    [legL, 1, "systemic-left-leg"],
    [legR, -1, "systemic-right-leg"],
  ] as const) {
    if (!leg) continue;
    const knee = v3(THREE.MathUtils.lerp(leg.min.x, leg.max.x, 0.5), leg.max.y + 0.05, THREE.MathUtils.lerp(leg.min.z, leg.max.z, 0.45));
    const iliac = v3(bif.x + side * 0.07, bif.y - 0.12, bif.z + 0.02);
    paths.push(
      buildPath(id, [
        ...systemicStart,
        ...descending.map((p, i) => ({ name: i === descending.length - 1 ? "bifurcation" : `desc-${i}`, p, oxy: 1 })),
        { name: "iliac", p: iliac, oxy: 1 },
        { name: "femoral", p: knee.clone().add(v3(0, 0.2, 0.01)), oxy: 1 },
        { name: "capillaries-in", p: knee.clone().add(v3(0, -0.2, 0.0)), oxy: 1 },
        { name: "capillaries", p: v3(knee.x, leg.min.y + 0.05, knee.z), oxy: 0.5 },
        { name: "capillaries-out", p: knee.clone().add(v3(-side * 0.012, -0.22, -0.02)), oxy: 0 },
        { name: "femoral-vein", p: knee.clone().add(v3(-side * 0.015, 0.2, -0.005)), oxy: 0 },
        { name: "iliac-vein", p: iliac.clone().add(v3(-side * 0.02, 0.02, -0.01)), oxy: 0 },
        { name: "ivc", p: ivc(bif.y + 0.02), oxy: 0 },
        { name: "ivc-upper", p: ivc(heart.min.y - 0.04), oxy: 0 },
        { name: "ra", p: RA, oxy: 0 },
      ]),
    );
  }
  return { paths, chambers: ch };
}

// ------------------------------------------------------------------ neural pathways

export interface NeuralModel {
  id: PathwayId;
  path: BuiltPath;
  /** Arc-length fractions where the signal crosses a synapse. */
  synapses: number[];
  /** Structure that responds when the signal arrives. */
  effector: string | null;
  /** Anchors for labels (world space). */
  labels: { id: string; text: string; p: THREE.Vector3 }[];
}

export function buildNeural(scene: THREE.Object3D): Partial<Record<PathwayId, NeuralModel>> {
  const brain = worldBox(scene, "brain");
  const spine = worldBox(scene, "vertebral_column");
  if (!brain || !spine) return {};
  const bs = brain.getSize(new THREE.Vector3());
  const ss = spine.getSize(new THREE.Vector3());
  const spineVerts = worldVertices(scene, "vertebral_column", 4);
  // The spinal canal lies behind the vertebral bodies: take slice centroids, shifted posteriorly.
  const canal = (fy: number) => {
    const y = spine.max.y - ss.y * fy;
    const band = spineVerts.filter((v) => Math.abs(v.y - y) < ss.y * 0.02);
    const c = band.length ? band.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(band.length) : lerpBox(spine, 0.5, 1 - fy, 0.4);
    return c.add(v3(0, 0, -ss.z * 0.12));
  };
  const cord = (from: number, to: number, n = 6) => Array.from({ length: n }, (_, i) => canal(from + ((to - from) * i) / (n - 1)));

  const motorCortexR = lerpBox(brain, 0.28, 0.93, 0.5);
  const sensoryCortexR = lerpBox(brain, 0.3, 0.9, 0.4);
  const thalamus = lerpBox(brain, 0.47, 0.55, 0.5);
  // The medulla is the lowest part of the brain: the centre of its bottom slice.
  const low = worldVertices(scene, "brain", 4).filter((v) => v.y < brain.min.y + bs.y * 0.05);
  const medulla = low.length ? low.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(low.length).add(v3(0, bs.y * 0.03, 0)) : lerpBox(brain, 0.5, 0.08, 0.42);
  const pt = (name: string, p: THREE.Vector3): PathPoint => ({ name, p });
  const out: Partial<Record<PathwayId, NeuralModel>> = {};

  // Motor: right motor cortex → corticospinal tract (crosses at the medulla) → C5–C6 → musculocutaneous nerve → left biceps.
  const biceps = worldBox(scene, "biceps_brachii_left");
  const clavL = worldBox(scene, "clavicle_left");
  if (biceps) {
    const exitC = canal(0.1);
    const plexus = clavL ? lerpBox(clavL, 0.45, 0.2, 0.3) : exitC.clone().add(v3(0.08, -0.02, 0.02));
    const path = buildPath("motor", [
      pt("cortex", motorCortexR),
      pt("internal-capsule", lerpBox(brain, 0.4, 0.55, 0.5)),
      pt("brainstem", medulla.clone().add(v3(-0.008, 0.02, 0))),
      pt("decussation", medulla),
      ...cord(0.02, 0.1, 3).map((p, i) => pt(`cord-${i}`, p.add(v3(0.006, 0, 0)))),
      pt("plexus", plexus),
      pt("arm", lerpBox(biceps, 0.4, 0.85, 0.3)),
      pt("muscle", biceps.getCenter(new THREE.Vector3())),
    ]);
    out.motor = {
      id: "motor",
      path,
      synapses: [path.at["cord-2"]],
      effector: "biceps_brachii_left",
      labels: [
        { id: "cortex", text: "Primary motor cortex (right)", p: motorCortexR },
        { id: "decussation", text: "Pyramidal decussation", p: medulla },
        { id: "synapse", text: "Synapse on lower motor neuron · C5–C6", p: canal(0.1) },
        { id: "effector", text: "Left biceps brachii", p: biceps.getCenter(new THREE.Vector3()) },
      ],
    };
  }

  // Sensory: left fingertip → median nerve → dorsal root → dorsal column → medulla (crosses) → thalamus → right sensory cortex.
  const hand = worldBox(scene, "hand_bones_left");
  const forearm = worldBox(scene, "forearm_bones_left");
  if (hand && forearm) {
    const path = buildPath("sensory", [
      pt("receptor", lerpBox(hand, 0.55, 0.05, 0.6)),
      pt("wrist", lerpBox(hand, 0.5, 0.9, 0.6)),
      pt("forearm", lerpBox(forearm, 0.5, 0.5, 0.65)),
      pt("elbow", lerpBox(forearm, 0.45, 1, 0.6)),
      pt("plexus", clavL ? lerpBox(clavL, 0.4, 0.1, 0.2) : canal(0.12).add(v3(0.07, 0, 0))),
      pt("dorsal-root", canal(0.14).add(v3(0.01, 0, -0.008))),
      ...cord(0.11, 0.0, 3).map((p, i) => pt(`column-${i}`, p.add(v3(0.004, 0, -0.006)))),
      pt("medulla", medulla.clone().add(v3(0.004, 0, 0))),
      pt("lemniscus", medulla.clone().add(v3(-0.01, 0.03, 0.005))),
      pt("thalamus", thalamus),
      pt("cortex", sensoryCortexR),
    ]);
    out.sensory = {
      id: "sensory",
      path,
      synapses: [path.at["medulla"], path.at["thalamus"]],
      effector: "brain",
      labels: [
        { id: "receptor", text: "Touch receptor · left index finger", p: lerpBox(hand, 0.55, 0.05, 0.6) },
        { id: "column", text: "Dorsal column (same side)", p: canal(0.06) },
        { id: "medulla", text: "Medulla · synapse, crosses midline", p: medulla },
        { id: "thalamus", text: "Thalamus · synapse", p: thalamus },
        { id: "cortex", text: "Somatosensory cortex (right)", p: sensoryCortexR },
      ],
    };
  }

  // Patellar (knee-jerk) reflex: stretch receptor → femoral nerve → L2–L4 segments → motor neuron → quadriceps.
  const patella = worldBox(scene, "patella_left");
  const quad = worldBox(scene, "quadriceps_left");
  const pelvis = worldBox(scene, "pelvis");
  if (patella && quad) {
    const seg = canal(0.5);
    const groin = pelvis ? lerpBox(pelvis, 0.7, 0.25, 0.75) : lerpBox(quad, 0.4, 1, 0.6);
    const thigh = lerpBox(quad, 0.4, 0.6, 0.8);
    const path = buildPath("reflex", [
      pt("spindle", lerpBox(quad, 0.5, 0.15, 0.75)),
      pt("thigh", thigh),
      pt("groin", groin),
      pt("plexus", seg.clone().add(v3(0.05, -0.08, 0.04))),
      pt("dorsal-root", seg.clone().add(v3(0.008, 0, -0.004))),
      pt("synapse", seg),
      pt("ventral-root", seg.clone().add(v3(0.01, -0.01, 0.01))),
      pt("plexus-out", seg.clone().add(v3(0.055, -0.09, 0.05))),
      pt("groin-out", groin.clone().add(v3(0.008, -0.01, 0.012))),
      pt("thigh-out", thigh.clone().add(v3(0.01, 0, 0.012))),
      pt("muscle", quad.getCenter(new THREE.Vector3()).add(v3(0, 0, 0.02))),
    ]);
    out.reflex = {
      id: "reflex",
      path,
      synapses: [path.at["synapse"]],
      effector: "quadriceps_left",
      labels: [
        { id: "tap", text: "Tendon tap · muscle spindle stretched", p: patella.getCenter(new THREE.Vector3()) },
        { id: "synapse", text: "Spinal cord L2–L4 · one synapse", p: seg },
        { id: "effector", text: "Quadriceps contracts", p: quad.getCenter(new THREE.Vector3()) },
      ],
    };
  }

  // Parasympathetic: medulla → right vagus nerve → cardiac plexus → sinoatrial node.
  const ch = chamberCenters(scene);
  const heart = worldBox(scene, "heart");
  if (ch && heart) {
    const sa = ch["right-atrium"].clone().add(v3(0, (heart.max.y - heart.min.y) * 0.15, 0));
    const path = buildPath("vagal", [
      pt("nucleus", medulla),
      pt("jugular-foramen", medulla.clone().add(v3(-0.025, -0.02, 0.01))),
      pt("neck", v3(medulla.x - 0.035, (medulla.y + heart.max.y) / 2, medulla.z + 0.03)),
      pt("thorax", v3(sa.x - 0.01, heart.max.y + 0.05, sa.z)),
      pt("plexus", v3(sa.x, heart.max.y, sa.z + 0.005)),
      pt("sa-node", sa),
    ]);
    out.vagal = {
      id: "vagal",
      path,
      synapses: [path.at["plexus"]],
      effector: "heart",
      labels: [
        { id: "nucleus", text: "Medulla · cardiac centre", p: medulla },
        { id: "nerve", text: "Right vagus nerve (CN X)", p: v3(medulla.x - 0.035, (medulla.y + heart.max.y) / 2, medulla.z + 0.03) },
        { id: "sa", text: "Sinoatrial node · rate slows", p: sa },
      ],
    };
  }
  return out;
}
