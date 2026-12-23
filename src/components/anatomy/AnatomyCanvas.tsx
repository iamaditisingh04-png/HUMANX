"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Grid, Lightformer, OrbitControls } from "@react-three/drei";
import { EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { AnatomyModel, releaseModel, releaseOthers } from "./AnatomyModel";
import { LabelTracker } from "./StructureLabels";
import { CursorLight, StageBackdrop } from "./StageEffects";
import { CameraController, HOME_POSITION, HOME_TARGET } from "./CameraController";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { restoreVariant, useAnatomyStore } from "@/lib/store";
import { FALLBACK_MODEL, modelOf, PRIMARY_MODEL } from "@/lib/modelConfig";

/** Records a fatal load error; the DOM overlay in the page displays it. */
function ReportError({ error }: { error: Error }) {
  useEffect(() => {
    console.error("[HUMANX] fallback model failed:", error.message);
    useAnatomyStore.getState().setModel({ status: "error", error: error.message });
  }, [error]);
  return null;
}

/** Shown when the variant's model fails: records the error and loads the placeholder. */
function FallbackModel({ error, label, url }: { error: Error; label: string; url: string }) {
  useEffect(() => {
    console.warn(`[HUMANX] ${label} model failed, using placeholder:`, error.message);
    releaseModel(url); // forget the failure, so a retry really loads again
    useAnatomyStore.getState().setModel({
      active: FALLBACK_MODEL,
      status: "fallback",
      error: error.message,
      loadedBytes: 0,
      totalBytes: 0,
    });
  }, [error, label, url]);
  return (
    <ErrorBoundary fallback={(err) => <ReportError error={err} />}>
      <Suspense fallback={null}>
        <AnatomyModel source={FALLBACK_MODEL} />
      </Suspense>
    </ErrorBoundary>
  );
}

/** The chosen variant's model, falling back to the placeholder GLB if it fails (shared by every viewport). */
export function ModelWithFallback() {
  useEffect(restoreVariant, []);
  const source = useAnatomyStore((s) => modelOf(s.variant)) ?? PRIMARY_MODEL;
  const attempt = useAnatomyStore((s) => s.model.attempt);
  // One body in memory at a time. Effects run after the previous model has left the scene.
  useEffect(() => releaseOthers(source.url), [source, attempt]);
  return (
    <ErrorBoundary key={`${source.id}-${attempt}`} fallback={(err) => <FallbackModel error={err} label={source.label} url={source.url} />}>
      <Suspense fallback={null}>
        <AnatomyModel source={source} />
      </Suspense>
    </ErrorBoundary>
  );
}

/**
 * Self-contained 3D viewport. Knows nothing about the page layout — only the store.
 * `children` lets a feature add scene-level behaviour (e.g. the tour's scroll camera rig).
 * `paused` stops rendering (the scene stays loaded) while another view covers it.
 * `immersive` drops the reference grid, travels the camera cinematically and allows closer views.
 * `xr` is for an AR session on this same renderer: no background, fog, floor or post-processing, so the room shows through.
 */
export default function AnatomyCanvas({ children, paused = false, immersive = false, xr = false }: { children?: ReactNode; paused?: boolean; immersive?: boolean; xr?: boolean }) {
  const autoRotate = useAnatomyStore((s) => s.autoRotate);

  return (
    <Canvas
      shadows
      frameloop={paused ? "never" : "always"}
      dpr={[1, 2]}
      camera={{ position: HOME_POSITION.toArray(), fov: 35, near: 0.05, far: 60 }}
      // MSAA is handled by the composer (SMAA); AGX tone mapping is applied as the last effect.
      gl={{ antialias: false, preserveDrawingBuffer: false, powerPreference: "high-performance" }}
      onPointerMissed={(e) => {
        if (e.type === "click" && (e as MouseEvent).detail === 2) useAnatomyStore.getState().select(null);
      }}
    >
      {/* Graphite tinted towards midnight blue; the halo behind the model adds depth. */}
      {!xr && (
        <>
          <color attach="background" args={["#090c13"]} />
          <fog attach="fog" args={["#090c13", 6, 13]} />
          <StageBackdrop />
          <CursorLight />
        </>
      )}

      {/* Studio lighting: soft neutral key, cool fill, subdued rim. */}
      <hemisphereLight args={["#e6ecf2", "#1a1612", 0.55]} />
      <directionalLight
        castShadow
        position={[1.6, 3.6, 2.8]}
        intensity={2.1}
        color="#fff6ec"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
        shadow-camera-left={-1.2}
        shadow-camera-right={1.2}
        shadow-camera-top={2.1}
        shadow-camera-bottom={-0.3}
      />
      <directionalLight position={[-2.4, 1.8, 1.6]} intensity={0.55} color="#c9d8ea" />
      <spotLight position={[0, 2.4, -2.6]} angle={0.7} penumbra={1} intensity={14} color="#9fc3d9" />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={1.6} position={[0, 4, 2.5]} scale={[5, 2, 1]} color="#f4f1ec" />
        <Lightformer form="rect" intensity={0.6} position={[-4, 1.2, 0.5]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} color="#b8cbe0" />
        <Lightformer form="rect" intensity={0.5} position={[4, 1.2, 0.5]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} color="#d9dfe6" />
        <Lightformer form="ring" intensity={0.4} position={[0, 1, -4]} scale={3} color="#8fb6cc" />
      </Environment>

      <ModelWithFallback />

      {!xr && <mesh rotation-x={-Math.PI / 2} receiveShadow position-y={-0.001}>
        <circleGeometry args={[1.6, 64]} />
        <shadowMaterial opacity={0.5} />
      </mesh>}
      {!immersive && !xr && <Grid
        infiniteGrid
        cellSize={0.1}
        sectionSize={0.5}
        cellThickness={0.4}
        sectionThickness={0.8}
        cellColor="#151c29"
        sectionColor="#22304a"
        fadeDistance={7}
        fadeStrength={2.5}
      />}
      <LabelTracker />

      <OrbitControls
        makeDefault
        enabled={!xr}
        target={HOME_TARGET.toArray()}
        enableDamping
        dampingFactor={0.08}
        minDistance={immersive ? 0.14 : 0.25}
        maxDistance={6}
        maxPolarAngle={Math.PI * 0.92}
        autoRotate={autoRotate}
        autoRotateSpeed={0.8}
      />
      <CameraController cinematic={immersive} />
      {children}

      {!xr && <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.12} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes />
        <SMAA />
        <Vignette offset={0.32} darkness={0.55} />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>}
    </Canvas>
  );
}
