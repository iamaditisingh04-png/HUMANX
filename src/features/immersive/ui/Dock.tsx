"use client";

import { Compass, GitCompareArrows, Hand, Layers, ListChecks, RotateCcw, Tag, View, ZoomIn, ZoomOut, Eraser } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { useGestureStore, CAMERA_ACTIVE } from "@/features/gesture-control/gestureStore";
import { useAnatomyStore } from "@/lib/store";
import { useArStore } from "../ar/ar";
import { useImmersiveStore, type Tool } from "../immersiveStore";
import { scope } from "../scope";

function ToolButton({ tool, icon, label }: { tool: Exclude<Tool, null>; icon: typeof Compass; label: string }) {
  const active = useImmersiveStore((s) => s.tool === tool);
  return <IconButton icon={icon} label={label} active={active} onClick={() => useImmersiveStore.getState().set({ tool: active ? null : tool })} />;
}

/** One row of controls. Every action here also has a keyboard key, and the body itself responds to touch. */
export function Dock({ onAr }: { onAr: () => void }) {
  const labels = useAnatomyStore((s) => s.showLabels);
  const hands = useGestureStore((s) => s.panelOpen || CAMERA_ACTIVE.includes(s.status));
  const ar = useArStore((s) => s.support === "supported");
  const cam = (cmd: Parameters<ReturnType<typeof useAnatomyStore.getState>["sendCamera"]>[0]) => useAnatomyStore.getState().sendCamera(cmd);
  return (
    <nav aria-label="Immersive controls" className="glass pointer-events-auto absolute bottom-4 left-1/2 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-card p-1.5 shadow-overlay">
      <ToolButton tool="systems" icon={Layers} label="Body systems and discoveries" />
      <ToolButton tool="tours" icon={Compass} label="Guided tours" />
      <ToolButton tool="compare" icon={GitCompareArrows} label="Compare structures" />
      <ToolButton tool="check" icon={ListChecks} label="Check yourself" />
      <IconButton icon={Hand} label="Hand gestures" active={hands} onClick={() => useGestureStore.getState().setPanelOpen(!useGestureStore.getState().panelOpen)} />
      {ar && <IconButton icon={View} label="View in your room (AR, experimental)" onClick={onAr} />}
      <span aria-hidden className="mx-1 h-5 w-px bg-line" />
      <IconButton icon={ZoomIn} label="Zoom in (+)" onClick={() => cam({ type: "zoom", factor: 0.75 })} />
      <IconButton icon={ZoomOut} label="Zoom out (−)" onClick={() => cam({ type: "zoom", factor: 1.35 })} />
      <IconButton icon={Tag} label="Names on the body (L)" active={labels} onClick={() => useAnatomyStore.getState().toggleLabels()} />
      <IconButton icon={RotateCcw} label="Reset camera (R)" onClick={() => cam({ type: "reset" })} />
      <IconButton icon={Eraser} label="Reset scene" onClick={() => scope.reset()} />
    </nav>
  );
}
