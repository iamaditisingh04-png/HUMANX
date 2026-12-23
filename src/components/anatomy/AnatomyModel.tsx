"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { ModelSource } from "@/lib/modelConfig";
import { isMeshVisible, useAnatomyStore } from "@/lib/store";
import { ORGANS } from "@/data/organs";
import type { AnatomyVariant, SystemId } from "@/types/anatomy";
import { useCompareStore } from "@/features/compare/compareStore";
import { createTissueMaterial, type TissueUniforms } from "./materials";
import { prefersReducedMotion } from "@/lib/motion";
import { dissectionStage, tissueGlow, tissueStyle } from "./tissueGlow";
import { scenePicker } from "./picking";

interface MeshEntry {
  id: string;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  uniforms: TissueUniforms;
  baseColor: THREE.Color;
  baseSheen: number;
  system: SystemId | undefined;
  isShell: boolean;
  /** Smoothed 0..1 amount of "ghost" styling (midnight tint + violet rim). */
  ghost: number;
}

const SELECT_COLOR = new THREE.Color("#65d6e8");
const HOVER_COLOR = new THREE.Color("#5f86ad");
const BLACK = new THREE.Color("#000000");
/** Skin opacity in the translucent (x-ray) layer. */
const SHELL_TRANSLUCENT = 0.13;
/** Opacity of non-selected structures while something is selected (focus mode). */
const GHOST_OPACITY = 0.18;
/** Ghosted structures shift towards midnight blue so the focused one carries all the colour. */
const GHOST_TINT = new THREE.Color("#3a4862");
const RIM_FOCUS = new THREE.Color("#7fd0ea");
const RIM_GHOST = new THREE.Color("#8a8fd6");
const RIM_SHELL = new THREE.Color("#65d6e8");
/** Seconds for the selection scan sweep. */
const SCAN_SECONDS = 1.1;

/**
 * Organ id for a mesh: its own name, or the nearest ancestor's name if that is a known
 * organ (multi-primitive glTF meshes load as a named group of unnamed child meshes).
 */
function resolveId(obj: THREE.Object3D, shells: readonly string[]): string | null {
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) {
    if (o.name && (ORGANS[o.name] || shells.includes(o.name))) return o.name;
  }
  return null;
}

/** Meshopt-compressed GLBs decode locally (no CDN decoder download). */
const extendLoader = (loader: GLTFLoader) => {
  loader.setMeshoptDecoder(MeshoptDecoder);
};

/** Streams download progress (bytes) into the store for the loading overlay. */
const onProgress = (e: ProgressEvent) => {
  useAnatomyStore.getState().setModel({ loadedBytes: e.loaded, totalBytes: e.total });
};

/** Scenes in memory, by file. */
const scenes = new Map<string, THREE.Object3D>();

/** Frees a model: its geometry and materials on the graphics card, and the loader's copy (or its error). */
export function releaseModel(url: string) {
  scenes.get(url)?.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) m.dispose();
  });
  scenes.delete(url);
  useLoader.clear(GLTFLoader, url);
}

/** Keeps only this model. Called once the others have left the scene. */
export function releaseOthers(url: string) {
  for (const other of [...scenes.keys()]) if (other !== url) releaseModel(other);
}

/**
 * Loads the anatomy GLB and makes every named mesh selectable.
 * Visual state (visibility, layers, highlight) is applied imperatively each frame from
 * the store, so selection changes never re-render the React tree of the scene.
 */
export function AnatomyModel({ source, body }: { source: ModelSource; /** Set in the comparison, where two bodies share the view. */ body?: AnatomyVariant }) {
  const { scene } = useLoader(GLTFLoader, source.url, extendLoader, onProgress);
  useEffect(() => void scenes.set(source.url, scene), [scene, source]);
  const select = useAnatomyStore((s) => s.select);
  const hover = useAnatomyStore((s) => s.hover);
  const setLoadedIds = useAnatomyStore((s) => s.setLoadedIds);

  const entries = useMemo(() => {
    const list: MeshEntry[] = [];
    const shells: readonly string[] = source.shellMeshes;
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const id = resolveId(obj, shells);
      if (!id) return; // unidentified geometry is neither labelled nor selectable
      const isShell = shells.includes(id);
      const system = (ORGANS[id]?.system ?? obj.userData?.system) as SystemId | undefined;
      // Own tissue material per mesh so highlighting one never affects another.
      // Cached on userData so this stays idempotent (StrictMode runs memos twice).
      let material = obj.userData.hxMaterial as THREE.MeshPhysicalMaterial | undefined;
      if (!material) {
        material = createTissueMaterial(id, system);
        if (isShell) {
          obj.renderOrder = 10; // draw the skin after the anatomy inside it
          // Some source skin patches face inwards; render both sides so the surface is closed.
          material.side = THREE.DoubleSide;
        }
        obj.userData.hxMaterial = material;
        obj.material = material;
      }
      obj.castShadow = true;
      obj.receiveShadow = true;
      list.push({
        id,
        mesh: obj,
        material,
        uniforms: material.userData.hxUniforms as TissueUniforms,
        baseColor: (material.userData.hxBaseColor as THREE.Color | undefined) ?? material.color.clone(),
        baseSheen: material.sheen,
        system,
        isShell,
        ghost: 0,
      });
    });
    return list;
  }, [scene, source]);

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const byMesh = useMemo(() => new Map<THREE.Object3D, MeshEntry>(entries.map((e) => [e.mesh, e])), [entries]);

  useEffect(() => {
    const ids = [...new Set(entries.map((e) => e.id))];
    if (body) {
      useCompareStore.setState((s) => ({ ids: { ...s.ids, [body]: ids } }));
      return;
    }
    setLoadedIds(ids);
    // "fallback" is set by the canvas error boundary and must stay visible.
    const { model, setModel } = useAnatomyStore.getState();
    if (model.status === "loading") setModel({ status: "ready" });
  }, [entries, setLoadedIds, source, body]);

  // Focus staging state: when each structure was last brought into focus, and its height range.
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const focusStart = useRef(new Map<string, number>());
  const scanRange = useRef(new Map<string, [number, number]>());
  const lastFocus = useRef<{ selected: string | null; highlight: string }>({ selected: null, highlight: "" });
  const box = useMemo(() => new THREE.Box3(), []);

  const rangeOf = (id: string): [number, number] => {
    let r = scanRange.current.get(id);
    if (!r) {
      box.makeEmpty();
      for (const e of entries) if (e.id === id) box.expandByObject(e.mesh);
      r = box.isEmpty() ? [0, 1] : [box.min.y, box.max.y];
      scanRange.current.set(id, r);
    }
    return r;
  };

  useFrame(({ clock }, dt) => {
    // By elapsed time, so slow machines fade as quickly as fast ones (0.16 per frame at 60 fps).
    const fade = 1 - Math.exp(-10.5 * Math.min(dt, 0.25));
    const s = useAnatomyStore.getState();
    const t = clock.elapsedTime;
    const pulse = reduced ? 0.24 : 0.22 + Math.sin(t * 2.4) * 0.07;

    // Record the moment a structure enters focus (selection or a guided highlight).
    const hKey = s.highlightIds.join(",");
    if (s.selectedId !== lastFocus.current.selected) {
      if (s.selectedId) focusStart.current.set(s.selectedId, t);
      lastFocus.current.selected = s.selectedId;
    }
    if (hKey !== lastFocus.current.highlight) {
      const before = new Set(lastFocus.current.highlight.split(","));
      for (const id of s.highlightIds) if (!before.has(id)) focusStart.current.set(id, t);
      lastFocus.current.highlight = hKey;
    }

    const selected = s.selectedId ? byId.get(s.selectedId) : undefined;
    const highlighted = new Set(s.highlightIds);
    // Focus mode ghosts everything except the selection (or the tour's highlighted set).
    const lab = dissectionStage.active;
    const focusMode = (!lab && !!selected && !selected.isShell) || highlighted.size > 0;
    const focused = (e: MeshEntry) => e.id === s.selectedId || highlighted.has(e.id);
    for (const e of entries) {
      e.mesh.visible = isMeshVisible(e.id, e.system, s);
      const m = e.material;
      const u = e.uniforms;
      const since = t - (focusStart.current.get(e.id) ?? -99);
      // Pulse to confirm: a short emissive flash that settles into the steady breathing glow.
      const flash = reduced ? 0 : Math.exp(-since * 5) * 0.9;
      if (e.id === s.selectedId) {
        m.emissive.copy(SELECT_COLOR);
        m.emissiveIntensity = pulse + flash;
      } else if (highlighted.has(e.id)) {
        m.emissive.copy(SELECT_COLOR);
        m.emissiveIntensity = (pulse * 0.45 + flash * 0.6) * tissueStyle.highlightEmissive;
      } else if (e.id === s.hoveredId) {
        m.emissive.copy(HOVER_COLOR);
        m.emissiveIntensity = 0.22;
      } else {
        m.emissive.copy(BLACK);
        m.emissiveIntensity = 0;
      }
      const glow = tissueGlow.get(e.id);
      if (glow && glow.intensity > m.emissiveIntensity) {
        m.emissive.copy(glow.color);
        m.emissiveIntensity = glow.intensity;
      }
      let goal = targetOpacity(e, focused(e), s.isolatedId, s.layerMode, focusMode);
      if (lab) goal *= dissectionStage.alpha.get(e.id) ?? 1;
      e.mesh.userData.hxGoal = goal;
      m.opacity += (goal - m.opacity) * fade;
      if (lab && goal < 0.01 && m.opacity < 0.015) e.mesh.visible = false; // fully removed: skip drawing
      m.depthWrite = m.opacity > 0.95;
      e.mesh.castShadow = m.opacity > 0.5;

      // Stage the focus: ghosts cool towards midnight and pick up a faint violet edge.
      const ghostGoal = focusMode && !focused(e) ? 1 : 0;
      e.ghost += (ghostGoal - e.ghost) * 0.12;
      m.color.copy(e.baseColor).lerp(GHOST_TINT, e.ghost * 0.8);
      m.sheen = e.baseSheen * (1 - e.ghost * 0.9);
      if (!u) continue;
      if (focused(e)) {
        u.uHxRimColor.value.copy(RIM_FOCUS);
        u.uHxRim.value = (e.id === s.selectedId ? 0.28 : 0.2) + flash * 0.8;
      } else if (e.ghost > 0.01) {
        u.uHxRimColor.value.copy(RIM_GHOST);
        u.uHxRim.value = e.ghost * (e.isShell ? 0.8 : 0.5);
      } else if (e.isShell) {
        u.uHxRimColor.value.copy(RIM_SHELL);
        u.uHxRim.value = goal < 0.5 ? 0.4 : 0; // x-ray silhouette
      } else {
        u.uHxRim.value = e.id === s.hoveredId ? 0.3 : 0;
      }
      // Scan sweep, once per focus event.
      if (!reduced && focused(e) && since < SCAN_SECONDS) {
        const [lo, hi] = rangeOf(e.id);
        u.uHxScan.value.set(since / SCAN_SECONDS, lo, hi);
      } else if (tissueStyle.scan) {
        const { y, min, max } = tissueStyle.scan;
        u.uHxScan.value.set((max - y) / (max - min), min, max);
      } else if (u.uHxScan.value.x !== -1) {
        u.uHxScan.value.x = -1;
      }
    }
  });

  /** Picks the nearest hit; a see-through skin is skipped so deeper structures can be picked. */
  const pickHits = (hits: THREE.Intersection[]): string | null => {
    let shellHit: string | null = null;
    for (const hit of hits) {
      const face = dissectionStage.active ? dissectionStage.faceId?.(hit) : null;
      if (face) return face;
      const entry = byMesh.get(hit.object);
      if (!entry || !hit.object.visible) continue;
      if (dissectionStage.active && ((hit.object.userData.hxGoal ?? 1) < 0.05 || dissectionStage.accept?.(hit) === false)) continue;
      if (!entry.isShell || (hit.object.userData.hxGoal ?? 1) > 0.5) return entry.id;
      shellHit ??= entry.id;
    }
    return shellHit;
  };
  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => pickHits(e.intersections);

  // Same picking rules for gesture input (raycaster supplied by the caller).
  useEffect(() => {
    const fn = (raycaster: THREE.Raycaster) => pickHits(raycaster.intersectObject(scene, true));
    scenePicker.pick = fn;
    return () => {
      if (scenePicker.pick === fn) scenePicker.pick = null;
    };
  });

  return (
    <primitive
      object={scene}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 5) return; // ignore clicks that were really drags
        select(pick(e));
      }}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        const id = pick(e);
        hover(id);
        document.body.style.cursor = id ? "pointer" : "";
      }}
      onPointerOut={() => {
        hover(null);
        document.body.style.cursor = "";
      }}
    />
  );
}

function targetOpacity(
  e: MeshEntry,
  isFocused: boolean,
  isolatedId: string | null,
  layer: string,
  focusMode: boolean,
): number {
  if (e.isShell) {
    if (isFocused || e.id === isolatedId) return 1;
    if (focusMode) return 0.06;
    return layer === "skin" ? 1 : SHELL_TRANSLUCENT;
  }
  return focusMode && !isFocused ? GHOST_OPACITY : 1;
}
