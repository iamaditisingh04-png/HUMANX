"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { prefersReducedMotion } from "@/lib/motion";

/** Slow drifting particles: soft points, additive, around and behind the figure. */
export function ParticleField({ count = 420, strength }: { count?: number; /** Read every frame: 0 hides the particles, 1 is normal. */ strength?: () => number }) {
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
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uStrength: { value: 1 } },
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
        uniform float uStrength;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(0.62, 0.84, 0.95) * a * vAlpha * uStrength, 1.0);
        }`,
    });
    return { geometry, material };
  }, [count]);

  useFrame(({ clock, gl }) => {
    material.uniforms.uTime.value = reduced ? 12 : clock.elapsedTime;
    material.uniforms.uPixel.value = gl.getPixelRatio();
    material.uniforms.uStrength.value = strength ? strength() : 1;
  });
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
