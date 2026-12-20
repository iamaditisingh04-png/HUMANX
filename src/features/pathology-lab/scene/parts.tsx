"use client";

import { createContext, useContext, useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, MeshStandardMaterial, Object3D, SphereGeometry, type BufferGeometry, type InstancedMesh, type Mesh } from "three";
import { hash, type Ring } from "../simulation/models";
import { createSection, fillSection, LENGTH } from "./section";

/**
 * The stage currently drawn (eased towards the slider), shared without re-rendering React.
 * `flow` is the same idea for the moving blood, air or urine.
 */
export interface Drawn {
  stage: RefObject<number>;
  flow: RefObject<boolean>;
}
export const DrawnContext = createContext<Drawn | null>(null);
export function useDrawn(): Drawn {
  const drawn = useContext(DrawnContext);
  if (!drawn) throw new Error("Mechanism parts must be drawn inside a specimen.");
  return drawn;
}

const dummy = new Object3D();
export const DOT = new SphereGeometry(1, 12, 10);

export { hash };

/** Runs when the drawn stage has changed (and once at the start). */
export function useStageChange(apply: (s: number) => void) {
  const { stage } = useDrawn();
  const last = useRef(-1);
  useFrame(() => {
    if (stage.current === last.current) return;
    last.current = stage.current;
    apply(stage.current);
  });
}

/** One tissue layer of a tube cut lengthwise. Colour can shift with the stage (for example inflammation). */
export function SectionLayer({
  inner,
  outer,
  color,
  changed = color,
  mix,
}: {
  inner: (t: number, s: number) => Ring;
  outer: (t: number, s: number) => Ring;
  color: string;
  changed?: string;
  mix?: (s: number) => number;
}) {
  const geometry = useMemo(createSection, []);
  const material = useMemo(() => new MeshStandardMaterial({ color, roughness: 0.72, side: 2 }), [color]);
  const [from, to] = useMemo(() => [new Color(color), new Color(changed)], [color, changed]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useStageChange((s) => {
    fillSection(geometry, (t) => inner(t, s), (t) => outer(t, s));
    if (mix) material.color.copy(from).lerp(to, mix(s));
  });
  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

/**
 * Particles carried along a tube. Speed follows the channel: the same flow through a narrower
 * part moves faster, and less flow slows everything down. They stay in the half that is drawn.
 */
export function TubeFlow({
  lumen,
  flow,
  color,
  count,
  size,
  squash = 1,
  breathe,
  base = 0.16,
}: {
  lumen: (t: number, s: number) => Ring;
  flow: (s: number) => number;
  color: string;
  count: number;
  size: number;
  squash?: number;
  /** Air: in and out instead of one way. */
  breathe?: boolean;
  base?: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const { stage, flow: moving } = useDrawn();
  const items = useMemo(() => Array.from({ length: count }, (_, i) => ({ t: hash(i + 1), rho: Math.sqrt(hash(i + 300)) * 0.9, angle: hash(i + 700) * Math.PI })), [count]);
  const breath = useRef(0);
  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const s = stage.current;
    const dt = moving.current ? Math.min(delta, 0.1) : 0;
    breath.current += dt;
    const q = flow(s);
    const dir = breathe ? Math.sin(breath.current * 1.5) * 1.6 : 1;
    items.forEach((p, i) => {
      const speed = Math.min(1.1, (q / lumen(p.t, s).r ** 2) * base * (1.15 - p.rho * p.rho));
      p.t = (p.t + speed * dt * dir + 1) % 1;
      const r = lumen(p.t, s);
      const reach = Math.max(0, r.r - size) * p.rho;
      dummy.position.set((p.t - 0.5) * LENGTH, r.c + Math.cos(p.angle) * reach, -Math.sin(p.angle) * reach);
      dummy.scale.set(size * squash, size, size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[DOT, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial color={color} roughness={0.5} />
    </instancedMesh>
  );
}

/** Instances whose position and size depend only on the stage. */
export function StageDots({
  count,
  place,
  color,
  opacity = 1,
  geometry = DOT,
}: {
  count: number;
  place: (i: number, s: number, o: Object3D) => void;
  color: string;
  opacity?: number;
  geometry?: BufferGeometry;
}) {
  const ref = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  useStageChange((s) => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      place(i, s, o);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial color={color} roughness={0.6} transparent={opacity < 1} opacity={opacity} />
    </instancedMesh>
  );
}

/** A single mesh moved and scaled by the stage. */
export function useStageMesh(apply: (s: number, mesh: Mesh) => void) {
  const ref = useRef<Mesh>(null);
  useStageChange((s) => {
    if (ref.current) apply(s, ref.current);
  });
  return ref;
}
