"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useLoader, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { ModelSource } from "@/lib/modelConfig";
import { isMeshVisible, useAnatomyStore } from "@/lib/store";
import { ORGANS } from "@/data/organs";
import type { SystemId } from "@/types/anatomy";
import { createTissueMaterial } from "./materials";
import { scenePicker } from "./picking";

interface MeshEntry {
  id: string;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  system: SystemId | undefined;
  isShell: boolean;
}

const SELECT_COLOR = new THREE.Color("#3aa6c9");
const HOVER_COLOR = new THREE.Color("#5f86ad");
const BLACK = new THREE.Color("#000000");
/** Skin opacity in the translucent (x-ray) layer. */
const SHELL_TRANSLUCENT = 0.13;
/** Opacity of non-selected structures while something is selected (focus mode). */
const GHOST_OPACITY = 0.18;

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

/**
 * Loads the anatomy GLB and makes every named mesh selectable.
 * Visual state (visibility, layers, highlight) is applied imperatively each frame from
 * the store, so selection changes never re-render the React tree of the scene.
 */
export function AnatomyModel({ source }: { source: ModelSource }) {
  const { scene } = useLoader(GLTFLoader, source.url, extendLoader, onProgress);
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
      list.push({ id, mesh: obj, material, system, isShell });
    });
    return list;
  }, [scene, source]);

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const byMesh = useMemo(() => new Map<THREE.Object3D, MeshEntry>(entries.map((e) => [e.mesh, e])), [entries]);

  useEffect(() => {
    setLoadedIds([...new Set(entries.map((e) => e.id))]);
    // "fallback" is set by the canvas error boundary and must stay visible.
    const { model, setModel } = useAnatomyStore.getState();
    if (model.status === "loading") setModel({ status: "ready" });
  }, [entries, setLoadedIds, source]);

  useFrame(({ clock }) => {
    const s = useAnatomyStore.getState();
    const pulse = 0.32 + Math.sin(clock.elapsedTime * 2.4) * 0.1;
    const selected = s.selectedId ? byId.get(s.selectedId) : undefined;
    const highlighted = new Set(s.highlightIds);
    // Focus mode ghosts everything except the selection (or the tour's highlighted set).
    const focusMode = (!!selected && !selected.isShell) || highlighted.size > 0;
    const focused = (e: MeshEntry) => e.id === s.selectedId || highlighted.has(e.id);
    for (const e of entries) {
      e.mesh.visible = isMeshVisible(e.id, e.system, s);
      const m = e.material;
      if (e.id === s.selectedId) {
        m.emissive.copy(SELECT_COLOR);
        m.emissiveIntensity = pulse;
      } else if (highlighted.has(e.id)) {
        m.emissive.copy(SELECT_COLOR);
        m.emissiveIntensity = pulse * 0.45;
      } else if (e.id === s.hoveredId) {
        m.emissive.copy(HOVER_COLOR);
        m.emissiveIntensity = 0.22;
      } else {
        m.emissive.copy(BLACK);
        m.emissiveIntensity = 0;
      }
      const goal = targetOpacity(e, focused(e), s.isolatedId, s.layerMode, focusMode);
      e.mesh.userData.hxGoal = goal;
      m.opacity += (goal - m.opacity) * 0.16; // smooth fade
      m.depthWrite = m.opacity > 0.95;
      e.mesh.castShadow = m.opacity > 0.5;
    }
  });

  /** Picks the nearest hit; a see-through skin is skipped so deeper structures can be picked. */
  const pickHits = (hits: THREE.Intersection[]): string | null => {
    let shellHit: string | null = null;
    for (const hit of hits) {
      const entry = byMesh.get(hit.object);
      if (!entry || !hit.object.visible) continue;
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
