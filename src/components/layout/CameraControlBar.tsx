"use client";

import { motion } from "framer-motion";
import { spring } from "@/lib/motion";
import { Crosshair, Eye, Hand, Maximize, Minimize, RotateCcw, Rotate3d, ZoomIn, ZoomOut } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { useAnatomyStore } from "@/lib/store";
import { useGestureStore } from "@/features/gesture-control/gestureStore";
import type { LayerMode } from "@/types/anatomy";

const VIEWS = [
  { view: "front", label: "Ant", title: "Anterior view" },
  { view: "back", label: "Post", title: "Posterior view" },
  { view: "left", label: "L Lat", title: "Left lateral view" },
  { view: "right", label: "R Lat", title: "Right lateral view" },
] as const;

const LAYERS: { mode: LayerMode; label: string; title: string }[] = [
  { mode: "skin", label: "Skin", title: "Opaque skin" },
  { mode: "translucent", label: "X-ray", title: "Translucent skin" },
  { mode: "dissected", label: "Dissected", title: "Skin removed" },
  { mode: "skeletal", label: "Skeleton", title: "Bones only" },
];

function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly { key: T; label: string; title: string }[];
  value?: T;
  onChange: (key: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-0.5">
      {items.map((it) => {
        const active = it.key === value;
        return (
          <motion.button
            key={it.key}
            type="button"
            title={it.title}
            aria-pressed={value !== undefined ? active : undefined}
            onClick={() => onChange(it.key)}
            whileTap={{ scale: 0.92 }}
            transition={spring.snap}
            className={`relative h-9 shrink-0 whitespace-nowrap rounded-control px-2.5 font-mono text-[10.5px] uppercase tracking-[0.1em] transition-colors duration-200 ${
              active ? "text-cyan-50" : "text-slate-500 hover:bg-white/[0.06] hover:text-slate-200"
            }`}
          >
            {/* One pill per group slides to the chosen option. */}
            {active && (
              <motion.span
                layoutId={`hx-seg-${label}`}
                transition={spring.soft}
                className="absolute inset-0 rounded-control bg-accent-soft shadow-[inset_0_0_0_1px_rgba(101,214,232,0.28)]"
              />
            )}
            <span className="relative">{it.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

const Divider = () => <div className="mx-1.5 h-5 w-px shrink-0 bg-line-strong" />;

export function CameraControlBar({
  isFullscreen,
  onToggleFullscreen,
  handTracking = true,
}: {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  /** Hide the hand-tracking button on pages that don't mount GestureControl. */
  handTracking?: boolean;
}) {
  const autoRotate = useAnatomyStore((s) => s.autoRotate);
  const layerMode = useAnatomyStore((s) => s.layerMode);
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const isolatedId = useAnatomyStore((s) => s.isolatedId);
  const gesturePanel = useGestureStore((s) => s.panelOpen);
  const gestureLive = useGestureStore((s) => s.status === "running" || s.status === "loading");
  const { sendCamera, toggleAutoRotate, resetVisibility, setLayerMode, isolate, select } = useAnatomyStore.getState();

  const resetAll = () => {
    resetVisibility();
    select(null);
    sendCamera({ type: "reset" });
  };

  return (
    <div className="glass thin-scroll pointer-events-auto flex max-w-[calc(100%-2rem)] items-center overflow-x-auto rounded-card px-1.5 py-1 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.6),0_0_0_1px_rgba(101,214,232,0.04)] [&>*]:shrink-0" role="toolbar" aria-label="Viewport controls">
      <IconButton icon={Rotate3d} label="Turntable rotate" active={autoRotate} onClick={toggleAutoRotate} />
      <IconButton icon={ZoomIn} label="Zoom in" onClick={() => sendCamera({ type: "zoom", factor: 0.7 })} />
      <IconButton icon={ZoomOut} label="Zoom out" onClick={() => sendCamera({ type: "zoom", factor: 1.4 })} />
      <IconButton
        icon={Crosshair}
        label={isolatedId ? "Exit isolation" : "Isolate selection"}
        active={!!isolatedId}
        disabled={!selectedId && !isolatedId}
        onClick={() => isolate(isolatedId ? null : selectedId)}
      />
      <IconButton icon={RotateCcw} label="Reset view & visibility" onClick={resetAll} />
      <Divider />
      <Segmented
        label="View presets"
        items={VIEWS.map((v) => ({ key: v.view, label: v.label, title: v.title }))}
        onChange={(view) => sendCamera({ type: "view", view })}
      />
      <Divider />
      <Segmented
        label="Layers"
        items={LAYERS.map((l) => ({ key: l.mode, label: l.label, title: l.title }))}
        value={layerMode}
        onChange={setLayerMode}
      />
      <Divider />
      {handTracking && <IconButton
        icon={Hand}
        label={gestureLive ? "Hand tracking (camera on)" : "Hand tracking"}
        active={gesturePanel || gestureLive}
        onClick={() => useGestureStore.getState().setPanelOpen(!gesturePanel)}
      />}
      <IconButton icon={Eye} label="Show all structures" onClick={resetVisibility} />
      <IconButton icon={isFullscreen ? Minimize : Maximize} label={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={onToggleFullscreen} />
    </div>
  );
}
