import * as THREE from "three";
import type { BuiltPath } from "./anchors";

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

/** A glowing line along a path. `uHead` is where a travelling signal is, 0–1. */
export function makeTube(path: BuiltPath, radius: number, colorAt: (u: number) => THREE.Color) {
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

export const POINT_VERT = /* glsl */ `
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
export const POINT_FRAG = /* glsl */ `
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
