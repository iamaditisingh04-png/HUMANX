import * as THREE from "three";
import type { SystemId } from "@/types/anatomy";

/**
 * Tissue material presets for the anatomy model.
 * Physical (PBR) materials with muted, atlas-style colours, plus a procedural
 * world-space micro-detail (bump + roughness variation) so surfaces read as tissue
 * rather than plastic. The model has no UVs, so the detail is computed per fragment
 * from world position, which keeps the GLB small.
 */
interface TissuePreset {
  color: string;
  roughness: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenColor?: string;
  /** Detail noise frequency per metre (x, y, z) — anisotropic for muscle fibres. */
  detailFreq: [number, number, number];
  /** Bump strength of the detail noise. */
  detailAmp: number;
}

const BONE: TissuePreset = { color: "#d9cfbc", roughness: 0.62, clearcoat: 0.05, detailFreq: [420, 420, 420], detailAmp: 0.18 };
const MUSCLE: TissuePreset = { color: "#8a3a31", roughness: 0.48, clearcoat: 0.2, clearcoatRoughness: 0.45, sheen: 0.8, sheenColor: "#c9837a", detailFreq: [520, 70, 520], detailAmp: 0.22 };
const WET: Omit<TissuePreset, "color"> = { roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.32, detailFreq: [260, 260, 260], detailAmp: 0.1 };

const BY_SYSTEM: Partial<Record<SystemId, TissuePreset>> = {
  skeletal: BONE,
  muscular: MUSCLE,
  integumentary: { color: "#c69a82", roughness: 0.55, sheen: 0.6, sheenColor: "#f0c4ac", detailFreq: [900, 900, 900], detailAmp: 0.06 },
};

const BY_ORGAN: Record<string, TissuePreset> = {
  teeth: { color: "#ebe4d3", roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2, detailFreq: [600, 600, 600], detailAmp: 0.04 },
  brain: { color: "#d4b1a4", roughness: 0.62, sheen: 0.5, sheenColor: "#f0d0c6", detailFreq: [300, 300, 300], detailAmp: 0.14 },
  spinal_cord: { color: "#e2cfa8", roughness: 0.55, detailFreq: [300, 300, 300], detailAmp: 0.08 },
  heart: { ...WET, color: "#7a2b27", sheen: 0.4, sheenColor: "#b86a60", detailFreq: [380, 380, 380], detailAmp: 0.16 },
  aorta: { ...WET, color: "#983431" },
  lung_left: { color: "#c38f88", roughness: 0.68, sheen: 0.7, sheenColor: "#ecc0b8", detailFreq: [700, 700, 700], detailAmp: 0.14 },
  lung_right: { color: "#c38f88", roughness: 0.68, sheen: 0.7, sheenColor: "#ecc0b8", detailFreq: [700, 700, 700], detailAmp: 0.14 },
  trachea: { ...WET, color: "#d3b3a3", detailFreq: [120, 900, 120], detailAmp: 0.12 },
  thyroid: { ...WET, color: "#9c4d4a" },
  esophagus: { ...WET, color: "#b57b6d" },
  liver: { ...WET, color: "#6a2a22", clearcoat: 0.55 },
  stomach: { ...WET, color: "#c08572" },
  pancreas: { ...WET, color: "#d2a479", roughness: 0.55, detailFreq: [650, 650, 650], detailAmp: 0.2 },
  small_intestine: { ...WET, color: "#c78e7c" },
  large_intestine: { ...WET, color: "#b47c69" },
  spleen: { ...WET, color: "#66283a" },
  kidney_left: { ...WET, color: "#7a3329" },
  kidney_right: { ...WET, color: "#7a3329" },
  urinary_bladder: { ...WET, color: "#c69e80" },
  uterus: { ...WET, color: "#b0605c" },
  cervix: { ...WET, color: "#c77f78" },
  vagina: { ...WET, color: "#b8736d" },
  ovary_left: { ...WET, color: "#d9b9a6" },
  ovary_right: { ...WET, color: "#d9b9a6" },
  uterine_tube_left: { ...WET, color: "#c58079" },
  uterine_tube_right: { ...WET, color: "#c58079" },
  uterine_ligaments: { ...WET, color: "#cdb097", roughness: 0.6 },
  breast_left: { ...WET, color: "#dcc08c", roughness: 0.6 },
  breast_right: { ...WET, color: "#dcc08c", roughness: 0.6 },
  testis_left: { ...WET, color: "#d6bfb0" },
  testis_right: { ...WET, color: "#d6bfb0" },
  epididymis_left: { ...WET, color: "#b9857a" },
  epididymis_right: { ...WET, color: "#b9857a" },
  prostate: { ...WET, color: "#b17468" },
  seminal_vesicle_left: { ...WET, color: "#c9a283" },
  seminal_vesicle_right: { ...WET, color: "#c9a283" },
  penis: { ...WET, color: "#a8625c" },
};

const DEFAULT: TissuePreset = { ...WET, color: "#b98a7c" };

// ---------- shader injection (shared program: per-material values are uniforms)
const NOISE_GLSL = /* glsl */ `
varying vec3 vHxWorld;
uniform vec3 uHxFreq;
uniform float uHxAmp;
uniform vec3 uHxScan;      // x: sweep progress 0..1 (<0 = off), y/z: world min/max Y of the structure
uniform float uHxRim;      // fresnel rim strength
uniform vec3 uHxRimColor;
float hxHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hxNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hxHash(i), hxHash(i + vec3(1,0,0)), f.x), mix(hxHash(i + vec3(0,1,0)), hxHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hxHash(i + vec3(0,0,1)), hxHash(i + vec3(1,0,1)), f.x), mix(hxHash(i + vec3(0,1,1)), hxHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float hxDetail(vec3 p) { return hxNoise(p) * 0.65 + hxNoise(p * 2.7) * 0.35; }
`;

/** Per-material uniforms driven each frame by AnatomyModel (focus staging, scan sweep). */
export interface TissueUniforms {
  uHxFreq: { value: THREE.Vector3 };
  uHxAmp: { value: number };
  /** Living Human deformation: 0 off, 1 heart chambers, 2 lung inflation, 3 rib-cage expansion. */
  uHxDefMode: { value: number };
  /** Deformation amounts (heart: x atria, y ventricles; lungs/ribs: x inflation). */
  uHxDef: { value: THREE.Vector4 };
  /** Object-space bounds of the deformed geometry. */
  uHxBoxMin: { value: THREE.Vector3 };
  uHxBoxMax: { value: THREE.Vector3 };
  uHxScan: { value: THREE.Vector3 };
  uHxRim: { value: number };
  uHxRimColor: { value: THREE.Color };
}

/**
 * Living Human vertex deformation (object space). Off unless uHxDefMode > 0, so every other
 * structure renders exactly as before. Normals are not recomputed: displacements are small.
 */
const DEFORM_GLSL = /* glsl */ `
uniform float uHxDefMode;
uniform vec4 uHxDef;
uniform vec3 uHxBoxMin;
uniform vec3 uHxBoxMax;
attribute vec3 aHxPivot;   // heart: pivot of the chamber group this vertex belongs to
attribute float aHxRegion; // heart: 1 right atrium, 2 left atrium, 3 right ventricle, 4 left ventricle
void hxDeform(inout vec3 p) {
  if (uHxDefMode < 0.5) return;
  vec3 c = (uHxBoxMin + uHxBoxMax) * 0.5;
  float hgt = max(uHxBoxMax.y - uHxBoxMin.y, 1e-4);
  float h = clamp((p.y - uHxBoxMin.y) / hgt, 0.0, 1.0);
  if (uHxDefMode < 1.5) {
    bool atrium = aHxRegion > 0.5 && aHxRegion < 2.5;
    bool ventricle = aHxRegion > 2.5;
    if (atrium) {
      // Atrial systole: both atria squeeze towards their shared centre.
      p = mix(p, aHxPivot, uHxDef.x * 0.09);
    } else if (ventricle) {
      // Ventricular systole: walls move inwards (more towards the apex) and the apex is drawn
      // towards the base. aHxPivot = (ventricular centre x, base plane y, ventricular centre z).
      float toApex = clamp((aHxPivot.y - p.y) / (hgt * 0.8), 0.0, 1.0);
      p.xz = mix(p.xz, aHxPivot.xz, uHxDef.y * 0.1 * (0.3 + 0.7 * toApex));
      p.y += uHxDef.y * 0.09 * (aHxPivot.y - p.y);
    }
  } else if (uHxDefMode < 2.5) {
    // Inspiration: lungs widen and, mostly, lengthen downwards as the diaphragm descends.
    vec3 d = p - c;
    float low = 1.0 - h;
    p.xz += d.xz * uHxDef.x * (0.04 + 0.05 * low);
    p.y -= uHxDef.x * low * low * hgt * 0.09;
  } else {
    // Rib cage: lower ribs swing outwards and forwards ("bucket handle" and "pump handle").
    vec3 d = p - c;
    p.xz += d.xz * uHxDef.x * 0.03 * (0.3 + (1.0 - h));
    p.y += uHxDef.x * hgt * 0.006;
  }
}
`;

function injectDetail(material: THREE.MeshPhysicalMaterial, preset: TissuePreset) {
  const uniforms: TissueUniforms = {
    uHxFreq: { value: new THREE.Vector3(...preset.detailFreq) },
    uHxAmp: { value: preset.detailAmp },
    uHxScan: { value: new THREE.Vector3(-1, 0, 1) },
    uHxRim: { value: 0 },
    uHxRimColor: { value: new THREE.Color("#7fd0ea") },
    uHxDefMode: { value: 0 },
    uHxDef: { value: new THREE.Vector4() },
    uHxBoxMin: { value: new THREE.Vector3(-1, -1, -1) },
    uHxBoxMax: { value: new THREE.Vector3(1, 1, 1) },
  };
  material.userData.hxUniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vHxWorld;\n${DEFORM_GLSL}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nhxDeform(transformed);")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvHxWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE_GLSL}`)
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float hxN = hxDetail(vHxWorld * uHxFreq);
        roughnessFactor = clamp(roughnessFactor * (0.82 + 0.36 * hxN), 0.04, 1.0);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          // Bump from the gradient of the detail noise (finite differences in world space).
          vec3 p = vHxWorld * uHxFreq;
          float e = 0.35;
          float n0 = hxDetail(p);
          vec3 g = vec3(hxDetail(p + vec3(e,0,0)) - n0, hxDetail(p + vec3(0,e,0)) - n0, hxDetail(p + vec3(0,0,e)) - n0) / e;
          vec3 gv = (viewMatrix * vec4(g, 0.0)).xyz;
          normal = normalize(normal - uHxAmp * (gv - dot(gv, normal) * normal));
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          // Fresnel rim: outlines the focused structure and gives ghosted ones an x-ray edge.
          float hxF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.6);
          totalEmissiveRadiance += uHxRimColor * hxF * uHxRim;
          // Scan sweep: a thin band of light travels down the structure once when it is selected.
          if (uHxScan.x >= 0.0 && uHxScan.x <= 1.0) {
            float yy = (vHxWorld.y - uHxScan.y) / max(uHxScan.z - uHxScan.y, 1e-4);
            float d = yy - (1.0 - uHxScan.x);
            float band = exp(-d * d * 700.0);
            float wake = smoothstep(0.0, 0.35, d) * step(0.0, d) * (1.0 - uHxScan.x) * 0.18;
            totalEmissiveRadiance += vec3(0.42, 0.86, 1.0) * (band * 1.4 + wake);
          }
        }`,
      );
  };
  material.customProgramCacheKey = () => "hx-tissue-detail";
}

export function presetFor(id: string, system: SystemId | undefined): TissuePreset {
  return BY_ORGAN[id] ?? (system ? BY_SYSTEM[system] : undefined) ?? DEFAULT;
}

/** Creates the per-mesh tissue material. Every material is transparent-capable for ghosting. */
export function createTissueMaterial(id: string, system: SystemId | undefined): THREE.MeshPhysicalMaterial {
  const p = presetFor(id, system);
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(p.color),
    roughness: p.roughness,
    metalness: 0,
    clearcoat: p.clearcoat ?? 0,
    clearcoatRoughness: p.clearcoatRoughness ?? 0.4,
    sheen: p.sheen ?? 0,
    sheenColor: new THREE.Color(p.sheenColor ?? "#ffffff"),
    sheenRoughness: 0.5,
    transparent: true,
    side: THREE.FrontSide,
  });
  m.name = `hx-${id}`;
  m.userData.hxBaseColor = new THREE.Color(p.color);
  injectDetail(m, p);
  return m;
}
