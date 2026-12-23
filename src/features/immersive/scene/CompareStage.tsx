"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { createTissueMaterial } from "@/components/anatomy/materials";
import { HOME_POSITION, HOME_TARGET } from "@/components/anatomy/CameraController";
import { ORGANS } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import { useImmersiveStore } from "../immersiveStore";
import { useSpecimenSizes } from "./specimenSizes";

/** Half the height of the view at the resting camera distance. */
const HALF_VIEW = HOME_POSITION.distanceTo(HOME_TARGET) * Math.tan(THREE.MathUtils.degToRad(17.5));

/** A free-standing copy of a structure: the model's own geometry, centred, with its own material. */
function specimen(scene: THREE.Object3D, id: string) {
  const source = scene.getObjectByName(id);
  if (!source) return null;
  source.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(source);
  const toCentre = new THREE.Matrix4().makeTranslation(box.getCenter(new THREE.Vector3()).negate());
  const material = createTissueMaterial(id, ORGANS[id]?.system);
  const group = new THREE.Group();
  source.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = new THREE.Mesh(o.geometry as THREE.BufferGeometry, material);
    m.matrixAutoUpdate = false;
    m.matrix.multiplyMatrices(toCentre, o.matrixWorld);
    group.add(m);
  });
  return { id, group, material, size: box.getSize(new THREE.Vector3()) };
}
type Specimen = NonNullable<ReturnType<typeof specimen>>;

/**
 * Two structures side by side. They keep their places left and right of the view while the camera
 * orbits, so turning, with any kind of input, shows the same side of both.
 */
export function CompareStage() {
  const on = useImmersiveStore((s) => s.tool === "compare");
  const { a, b } = useImmersiveStore((s) => s.compare);
  const scene = useThree((s) => s.scene);
  const loaded = useAnatomyStore((s) => s.loadedIds);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const [pair, setPair] = useState<Specimen[]>([]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const scale = useRef([0, 0]);
  const right = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!on) return;
    const made = [a, b].flatMap((id) => specimen(scene, id) ?? []);
    scale.current = [0, 0];
    setPair(made);
    useSpecimenSizes.setState(Object.fromEntries(made.map((m) => [m.id, Math.max(m.size.x, m.size.y, m.size.z)])));
    return () => {
      for (const m of made) m.material.dispose(); // the geometry belongs to the model
      setPair([]);
    };
  }, [on, a, b, scene, loaded]);

  useFrame(({ camera, size }, dt) => {
    if (pair.length < 2 || !controls) return;
    const { proportional } = useImmersiveStore.getState().compare;
    const halfWidth = (HALF_VIEW * size.width) / size.height;
    const gap = Math.min(halfWidth * 0.48, 0.72);
    // The upper half of the view is theirs; the panel with the notes sits below.
    const fit = pair.map(({ size: s }) => Math.min((HALF_VIEW * 0.31) / (s.y / 2), (gap * 0.85) / (Math.hypot(s.x, s.z) / 2)));
    const same = Math.min(...fit);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    pair.forEach((_, i) => {
      const g = refs.current[i];
      if (!g) return;
      scale.current[i] = THREE.MathUtils.damp(scale.current[i], proportional ? same : fit[i], 5, dt);
      g.scale.setScalar(Math.max(scale.current[i], 1e-3));
      g.position.copy(controls.target).addScaledVector(right, i ? gap : -gap).addScaledVector(up, HALF_VIEW * 0.4);
    });
  });

  return (
    <>
      {pair.map((s, i) => (
        <group key={`${i}-${s.id}`} ref={(g) => void (refs.current[i] = g)} scale={1e-3}>
          <primitive object={s.group} />
        </group>
      ))}
    </>
  );
}
