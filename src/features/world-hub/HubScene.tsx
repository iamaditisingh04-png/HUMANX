"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { ModelWithFallback } from "@/components/anatomy/AnatomyCanvas";
import { CursorLight, StageBackdrop } from "@/components/anatomy/StageEffects";
import { useAnatomyStore } from "@/lib/store";
import { prefersReducedMotion } from "@/lib/motion";
import type { SystemId } from "@/types/anatomy";
import { hotspotElements, SYSTEM_HOTSPOTS, useHubStore } from "./hubStore";

/** Camera framing: full body, slightly low so the figure feels monumental. */
const REST_POS = new THREE.Vector3(0, 0.98, 4.5);
const LOOK = new THREE.Vector3(0, 0.9, 0);
const INTRO_POS = new THREE.Vector3(0, 1.9, 8.5);
const EXIT_POS = new THREE.Vector3(0, 1.25, 1.35);

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Holds the model. Idle sway (not a full spin, so the system markers stay readable),
 * restrained cursor parallax, the intro dolly and the exit dolly into the selected world.
 */
function HubRig({ intro, children }: { intro: "full" | "short"; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const pointer = useRef({ x: 0, y: 0 });
  const startedAt = useRef<number | null>(null);
  const exitAt = useRef<number | null>(null);
  const parallax = useRef({ x: 0, y: 0 });

  useEffect(() => {
    // Track the cursor over the whole hub, not just the canvas (UI columns sit above it).
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const g = group.current;
    if (!g) return;
    const ready = useAnatomyStore.getState().model.status !== "loading";
    const exit = useHubStore.getState().exit;

    // Intro: start the dolly once the model is ready.
    if (ready && startedAt.current === null) startedAt.current = t;
    const introDur = reduced ? 0 : intro === "full" ? 3.2 : 1.1;
    const k = startedAt.current === null ? 0 : introDur === 0 ? 1 : Math.min(1, (t - startedAt.current) / introDur);
    camera.position.lerpVectors(INTRO_POS, REST_POS, easeInOut(k));

    // Exit: dolly towards the chest while the transition veil closes.
    if (exit && exitAt.current === null) exitAt.current = t;
    if (!exit) exitAt.current = null;
    if (exitAt.current !== null && !reduced) {
      const e = Math.min(1, (t - exitAt.current) / 0.9);
      camera.position.lerp(EXIT_POS, easeInOut(e));
    }
    camera.lookAt(LOOK);

    if (reduced) return;
    // Restrained parallax towards the cursor, plus a slow breathing sway.
    parallax.current.x += (pointer.current.x - parallax.current.x) * 0.04;
    parallax.current.y += (pointer.current.y - parallax.current.y) * 0.04;
    g.rotation.y = Math.sin(t * 0.13) * 0.32 + parallax.current.x * 0.22;
    g.rotation.x = -parallax.current.y * 0.035;
    g.position.y = Math.sin(t * 0.6) * 0.006;
  });

  return <group ref={group}>{children}</group>;
}

/** Slow drifting particles: soft points, additive, around and behind the figure. */
function ParticleField({ count = 420 }: { count?: number }) {
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 0.6 + Math.random() * 3.2;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 3.2 - 0.3;
      pos[i * 3 + 2] = Math.sin(a) * r - 0.6;
      seed[i] = Math.random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uPixel;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.y += mod(uTime * (0.015 + aSeed * 0.025) + aSeed * 3.2, 3.2) - 1.6 + 1.3;
          p.x += sin(uTime * 0.2 + aSeed * 40.0) * 0.06;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.4 + aSeed * 2.6) * uPixel * (3.0 / -mv.z);
          // Fade near the top/bottom of the volume and with distance.
          float edge = smoothstep(-0.3, 0.3, p.y) * smoothstep(3.0, 2.2, p.y);
          vAlpha = edge * (0.25 + aSeed * 0.45) * smoothstep(9.0, 3.0, -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(0.62, 0.84, 0.95) * a * vAlpha, 1.0);
        }`,
    });
    return { geometry, material };
  }, [count]);

  useFrame(({ clock, gl }) => {
    material.uniforms.uTime.value = reduced ? 12 : clock.elapsedTime;
    material.uniforms.uPixel.value = gl.getPixelRatio();
  });
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/**
 * Positions the hub's DOM system markers over their structures every frame
 * (anchors are stored in the rig's local space, so they follow the sway and parallax).
 */
function HotspotTracker() {
  const scene = useThree((s) => s.scene);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const groupRef = useRef<THREE.Group>(null);
  const anchors = useRef<{ system: SystemId; local: THREE.Vector3 }[]>([]);
  const v = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const parent = groupRef.current?.parent;
    if (!parent || !loadedIds.length) return;
    parent.updateWorldMatrix(true, true);
    const box = new THREE.Box3();
    anchors.current = SYSTEM_HOTSPOTS.filter((h) => loadedIds.includes(h.organ)).flatMap((h) => {
      const obj = scene.getObjectByName(h.organ);
      if (!obj) return [];
      box.setFromObject(obj);
      return [{ system: h.system, local: parent.worldToLocal(box.getCenter(new THREE.Vector3())) }];
    });
  }, [loadedIds, scene]);

  useFrame(({ camera, size }) => {
    const parent = groupRef.current?.parent;
    if (!parent) return;
    for (const a of anchors.current) {
      const el = hotspotElements[a.system];
      if (!el) continue;
      v.copy(a.local).applyMatrix4(parent.matrixWorld).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      el.style.visibility = v.z < 1 ? "visible" : "hidden";
    }
  });

  return <group ref={groupRef} />;
}

/** A faint pool of light under the feet that fades to nothing (no hard-edged pedestal). */
function FloorGlow() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; void main(){ float r = length(vUv - 0.5) * 2.0; float a = pow(1.0 - smoothstep(0.0, 1.0, r), 2.2) * 0.16; gl_FragColor = vec4(vec3(0.44, 0.65, 0.78) * a, 1.0); }`,
      }),
    [],
  );
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.002} material={material}>
      <planeGeometry args={[1.8, 1.8]} />
    </mesh>
  );
}

export default function HubScene({ intro }: { intro: "full" | "short" }) {
  const [small] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  return (
    <Canvas
      dpr={[1, small ? 1.5 : 2]}
      camera={{ position: INTRO_POS.toArray(), fov: 32, near: 0.05, far: 60 }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
    >
      <color attach="background" args={["#070a12"]} />
      <fog attach="fog" args={["#070a12", 6, 14]} />

      <hemisphereLight args={["#e6ecf2", "#1a1612", 0.5]} />
      <directionalLight position={[1.6, 3.6, 2.8]} intensity={2.0} color="#fff6ec" />
      <directionalLight position={[-2.4, 1.8, 1.6]} intensity={0.5} color="#c9d8ea" />
      {/* Cool cyan and violet rims separate the figure from the dark. */}
      <spotLight position={[1.8, 2.4, -2.4]} angle={0.8} penumbra={1} intensity={18} color="#8fc8e0" />
      <spotLight position={[-1.8, 2.0, -2.2]} angle={0.8} penumbra={1} intensity={10} color="#9a8fd8" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.5} position={[0, 4, 2.5]} scale={[5, 2, 1]} color="#f4f1ec" />
        <Lightformer form="rect" intensity={0.6} position={[-4, 1.2, 0.5]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} color="#b8cbe0" />
        <Lightformer form="ring" intensity={0.4} position={[0, 1, -4]} scale={3} color="#8fb6cc" />
      </Environment>

      <StageBackdrop />
      <ParticleField count={small ? 220 : 420} />
      <CursorLight />

      <HubRig intro={intro}>
        <ModelWithFallback />
        <HotspotTracker />
      </HubRig>

      {/* Soft floor glow under the figure. */}
      <FloorGlow />

      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.12} distanceFalloff={0.6} intensity={1.8} quality="low" halfRes />
        <SMAA />
        <Vignette offset={0.28} darkness={0.62} />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    </Canvas>
  );
}
