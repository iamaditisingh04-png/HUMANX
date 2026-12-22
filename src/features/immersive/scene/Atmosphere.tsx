"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ParticleField } from "@/components/anatomy/ParticleField";
import { useAnatomyStore } from "@/lib/store";

/**
 * A tall, soft shaft of light behind the body. It always faces the camera around the vertical
 * axis, so it gives depth from every side. `strength` is read every frame.
 */
export function LightShaft({ strength }: { strength: () => number }) {
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uStrength: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uStrength;
          void main(){
            float spread = mix(0.12, 0.34, 1.0 - vUv.y);
            float beam = exp(-pow((vUv.x - 0.5) / spread, 2.0) * 3.0);
            float fall = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
            gl_FragColor = vec4(vec3(0.045, 0.085, 0.11) * beam * fall * uStrength, 1.0);
          }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m) return;
    const a = Math.atan2(camera.position.x, camera.position.z);
    m.rotation.y = a;
    m.position.set(-Math.sin(a) * 0.9, 1.15, -Math.cos(a) * 0.9);
    material.uniforms.uStrength.value = strength();
  });
  return (
    <mesh ref={ref} material={material} renderOrder={-9} frustumCulled={false}>
      <planeGeometry args={[2.6, 3.4]} />
    </mesh>
  );
}

/** Drifting motes and a shaft of light. Both fall back when something is in focus, so the anatomy stays first. */
export function Atmosphere() {
  const small = useThree((s) => s.size.width < 768);
  const level = useRef(0);
  useFrame((_, dt) => {
    const s = useAnatomyStore.getState();
    const goal = s.selectedId || s.highlightIds.length ? 0.35 : 1;
    level.current = THREE.MathUtils.damp(level.current, goal, 1.8, dt);
  });
  const strength = () => level.current;
  return (
    <>
      <LightShaft strength={strength} />
      <ParticleField count={small ? 120 : 260} strength={strength} />
    </>
  );
}
