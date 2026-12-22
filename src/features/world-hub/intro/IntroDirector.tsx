"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { dissectionStage, tissueGlow, tissueStyle } from "@/components/anatomy/tissueGlow";
import type { TissueUniforms } from "@/components/anatomy/materials";
import { ORGANS } from "@/data/organs";
import { buildCirculation, buildNeural, oxyAt } from "@/features/living-human/scene/anchors";
import { prepareHeartChambers } from "@/features/living-human/scene/heartChambers";
import { makeTube } from "@/features/living-human/scene/pathways";
import { useAnatomyStore } from "@/lib/store";
import { introClock, SKIP_SECONDS } from "./introStore";
import { INTRO_TOTAL, introAt, ramp, SHOTS, type IntroFrame, type Reveal } from "./timeline";

/** Light levels the hub's lights and particles read every frame (1 = the hub's normal look). */
export const introLook = { key: 1, rim: 1, particles: 1 };

const OXY = new THREE.Color("#c4544b");
const DEOXY = new THREE.Color("#4f6fc0");
const NERVE = new THREE.Color("#65d6e8");
const HEART_GLOW = new THREE.Color("#d9705f");

type Group = keyof Reveal;
function groupOf(id: string): Group {
  if (id === "heart") return "heart";
  switch (ORGANS[id]?.system) {
    case "integumentary":
      return "skin";
    case "skeletal":
      return "skeleton";
    case "cardiovascular":
      return "vessels";
    case "respiratory":
      return "lungs";
    case "nervous":
      return "nervous";
    default:
      return "rest";
  }
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function blend(a: IntroFrame, b: IntroFrame, k: number): IntroFrame {
  const reveal = { ...a.reveal };
  for (const g of Object.keys(reveal) as Group[]) reveal[g] = mix(a.reveal[g], b.reveal[g], k);
  return {
    reveal,
    scan: k < 0.25 ? a.scan : null,
    key: mix(a.key, b.key, k),
    rim: mix(a.rim, b.rim, k),
    particles: mix(a.particles, b.particles, k),
    heartGlow: mix(a.heartGlow, b.heartGlow, k),
    motion: mix(a.motion, b.motion, k),
    flow: mix(a.flow, b.flow, k),
    signals: mix(a.signals, b.signals, k),
  };
}

/** Where the camera is at time t: one smooth curve through the shots. */
function useShots() {
  return useMemo(() => {
    const pos = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
    const look = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.look)), false, "centripetal");
    const n = SHOTS.length - 1;
    const u = (t: number) => {
      if (t <= 0) return 0;
      if (t >= INTRO_TOTAL) return 1;
      let i = 0;
      while (i < n - 1 && t > SHOTS[i + 1].t) i++;
      const local = (t - SHOTS[i].t) / (SHOTS[i + 1].t - SHOTS[i].t);
      return (i + local) / n;
    };
    return (t: number, outPos: THREE.Vector3, outLook: THREE.Vector3) => {
      const k = u(t);
      pos.getPoint(k, outPos);
      look.getPoint(k, outLook);
    };
  }, []);
}

interface Motion {
  heart: TissueUniforms | null;
  breath: TissueUniforms[];
}
const uniformsOf = (o: THREE.Object3D | undefined) => ((o as THREE.Mesh | undefined)?.material as THREE.Material | undefined)?.userData?.hxUniforms as TissueUniforms | undefined;

/**
 * Plays the opening inside the hub's own scene, with the model already on screen: structures
 * fade in system by system (through the Dissection Lab's opacity channel), the heart beats and
 * the lungs breathe (the Living Human's shader deformation), blood and nerve signals run along
 * the Living Human's schematic paths, and a scanning band crosses the body. Everything it
 * changes is put back when it unmounts.
 */
export function IntroDirector() {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const shots = useShots();
  const root = useRef<THREE.Group>(null);
  const built = useRef<{ flow: THREE.Mesh[]; nerves: THREE.Mesh[] } | null>(null);
  const motion = useRef<Motion | null>(null);
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), endPos: new THREE.Vector3(), endLook: new THREE.Vector3() }), []);
  const groups = useMemo(() => loadedIds.map((id) => [id, groupOf(id)] as const), [loadedIds]);
  const final = useMemo(() => introAt(INTRO_TOTAL), []);

  useEffect(() => {
    dissectionStage.active = true;
    dissectionStage.alpha.clear();
    return () => {
      dissectionStage.active = false;
      dissectionStage.alpha.clear();
      tissueStyle.scan = null;
      tissueGlow.delete("heart");
      introLook.key = introLook.rim = introLook.particles = 1;
      scene.environmentIntensity = 1;
      for (const u of [motion.current?.heart, ...(motion.current?.breath ?? [])]) {
        if (!u) continue;
        u.uHxDefMode.value = 0;
        u.uHxDef.value.set(0, 0, 0, 0);
      }
      motion.current = null;
      for (const m of [...(built.current?.flow ?? []), ...(built.current?.nerves ?? [])]) {
        m.removeFromParent();
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      built.current = null;
    };
  }, [scene]);

  useFrame(() => {
    if (!loadedIds.length) return;
    const t = introClock.skippedAt ?? introClock.t;
    // Built on the first frames, once the hub has squared the figure up (it sways otherwise).
    if (!built.current && t > 0.2 && root.current) {
      scene.updateMatrixWorld(true);
      const flow = (buildCirculation(scene)?.paths ?? []).map((p) => makeTube(p, 0.0016, (u) => DEOXY.clone().lerp(OXY, oxyAt(p, u))));
      const nerves = Object.values(buildNeural(scene)).flatMap((n) => (n ? [makeTube(n.path, 0.0013, () => NERVE)] : []));
      for (const m of flow) (m.material as THREE.ShaderMaterial).uniforms.uBase.value = 0.32;
      for (const m of [...flow, ...nerves]) root.current.add(m);
      built.current = { flow, nerves };
    }
    if (!motion.current) {
      const breath: TissueUniforms[] = [];
      for (const [id, mode] of [["lung_left", 2], ["lung_right", 2], ["rib_cage", 3]] as const) {
        const mesh = scene.getObjectByName(id) as THREE.Mesh | undefined;
        const u = uniformsOf(mesh);
        if (!mesh?.geometry || !u) continue;
        mesh.geometry.computeBoundingBox();
        u.uHxBoxMin.value.copy(mesh.geometry.boundingBox!.min);
        u.uHxBoxMax.value.copy(mesh.geometry.boundingBox!.max);
        u.uHxDefMode.value = mode;
        breath.push(u);
      }
      const heartMesh = scene.getObjectByName("heart") as THREE.Mesh | undefined;
      let heart = uniformsOf(heartMesh) ?? null;
      if (heart && heartMesh?.geometry && prepareHeartChambers(heartMesh.geometry)) {
        heartMesh.geometry.computeBoundingBox();
        heart.uHxBoxMin.value.copy(heartMesh.geometry.boundingBox!.min);
        heart.uHxBoxMax.value.copy(heartMesh.geometry.boundingBox!.max);
        heart.uHxDefMode.value = 1;
      } else heart = null;
      motion.current = { heart, breath };
    }

    const leaving = introClock.skippedAt !== null ? ramp(introClock.leave, 0, SKIP_SECONDS) : 0;
    const f = leaving > 0 ? blend(introAt(t), final, leaving) : introAt(t);

    shots(t, tmp.pos, tmp.look);
    if (leaving > 0) {
      shots(INTRO_TOTAL, tmp.endPos, tmp.endLook);
      tmp.pos.lerp(tmp.endPos, leaving);
      tmp.look.lerp(tmp.endLook, leaving);
    }
    camera.position.copy(tmp.pos);
    camera.lookAt(tmp.look);

    for (const [id, g] of groups) dissectionStage.alpha.set(id, f.reveal[g]);
    // A narrow range around the band keeps it a thin line (the shader sizes it by the range).
    tissueStyle.scan = f.scan === null ? null : { y: f.scan, min: f.scan - 0.2, max: f.scan + 0.2 };
    introLook.key = f.key;
    introLook.rim = f.rim;
    introLook.particles = f.particles;
    scene.environmentIntensity = f.key;

    // One beat a second: atria, then ventricles (in step with the optional heartbeat sound).
    const phase = introClock.t % 1;
    const atria = Math.exp(-((phase - 0.05) ** 2) / 0.0015);
    const ventricles = phase > 0.12 && phase < 0.45 ? Math.sin((Math.PI * (phase - 0.12)) / 0.33) : 0;
    if (motion.current.heart) motion.current.heart.uHxDef.value.set(atria * f.motion, ventricles * f.motion, 0, 0);
    const volume = (0.5 - 0.5 * Math.cos((2 * Math.PI * introClock.t) / 4.2)) * f.motion;
    for (const u of motion.current.breath) u.uHxDef.value.set(volume * 0.8, 0, 0, 0);
    if (f.heartGlow > 0.01) tissueGlow.set("heart", { color: HEART_GLOW, intensity: f.heartGlow * (0.08 + 0.3 * Math.max(atria * 0.6, ventricles)) });
    else tissueGlow.delete("heart");

    if (built.current) {
      for (const m of built.current.flow) {
        const u = (m.material as THREE.ShaderMaterial).uniforms;
        u.uOpacity.value = f.flow;
        u.uHead.value = (introClock.t * 0.32) % 1.2;
        m.visible = f.flow > 0.01;
      }
      built.current.nerves.forEach((m, i) => {
        const u = (m.material as THREE.ShaderMaterial).uniforms;
        u.uOpacity.value = f.signals;
        u.uHead.value = (introClock.t * 0.55 + i * 0.37) % 1.25;
        m.visible = f.signals > 0.01;
      });
    }
  });

  return <group ref={root} />;
}
