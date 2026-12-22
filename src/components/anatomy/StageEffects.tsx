"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useAnatomyStore } from "@/lib/store";
import { prefersReducedMotion } from "@/lib/motion";

const tmp = new THREE.Vector3();

/**
 * Atmospheric backdrop: a soft midnight-blue halo with a faint violet edge, kept behind the
 * model from every camera angle (it sits on the far side of the orbit target and faces the
 * camera). Gives the viewport depth without adding geometry to the scene's lighting.
 */
export function StageBackdrop({ strength }: { /** Read every frame: scales the halo (1 = normal). */ strength?: () => number } = {}) {
  const ref = useRef<THREE.Mesh>(null);
  const controls = useThree((s) => s.controls) as unknown as { target?: THREE.Vector3 } | null;
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: { uFocus: { value: 0 }, uStrength: { value: 1 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uFocus;
          uniform float uStrength;
          void main(){
            vec2 p = vUv - 0.5;
            float r = length(p * vec2(1.0, 0.8));
            vec3 core = vec3(0.028, 0.05, 0.095);     // midnight blue
            vec3 edge = vec3(0.06, 0.05, 0.11);       // muted violet
            float halo = pow(smoothstep(0.5, 0.0, r), 1.8);
            float ring = smoothstep(0.32, 0.4, r) * smoothstep(0.5, 0.4, r);
            vec3 col = core * halo * (1.0 - uFocus * 0.4) + edge * ring * 0.5;
            gl_FragColor = vec4(col * uStrength, 1.0) * max(halo, ring * 0.5);
          }`,
      }),
    [],
  );

  useFrame(({ camera }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const target = controls?.target ?? tmp.set(0, 0.95, 0);
    // Place the halo beyond the target, opposite the camera, and face the camera.
    mesh.position.copy(target).sub(camera.position).normalize().multiplyScalar(4.2).add(target);
    mesh.quaternion.copy(camera.quaternion);
    // The halo dims slightly while a structure is in focus.
    const s = useAnatomyStore.getState();
    const focus = s.selectedId || s.highlightIds.length ? 1 : 0;
    material.uniforms.uFocus.value += (focus - material.uniforms.uFocus.value) * 0.05;
    if (strength) material.uniforms.uStrength.value = strength();
  });

  return (
    <mesh ref={ref} renderOrder={-10} material={material} frustumCulled={false}>
      <planeGeometry args={[9, 9]} />
    </mesh>
  );
}

/**
 * Cursor-reactive key light: a soft cyan light that drifts after the pointer, so moving the
 * mouse across the viewport rakes light over the anatomy. Static under reduced motion.
 */
export function CursorLight() {
  const ref = useRef<THREE.PointLight>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  useFrame(({ pointer, camera }) => {
    const light = ref.current;
    if (!light) return;
    const px = reduced ? 0.35 : pointer.x;
    const py = reduced ? 0.25 : pointer.y;
    // Position in camera space (in front of the model, offset by the pointer), then to world.
    tmp.set(px * 1.4, py * 1.0, -0.6).applyMatrix4(camera.matrixWorld);
    light.position.lerp(tmp, reduced ? 1 : 0.08);
  });
  return <pointLight ref={ref} intensity={1.3} distance={3.5} decay={2} color="#9ed8ee" />;
}
