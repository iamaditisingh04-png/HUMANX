"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Blend,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Focus,
  Layers2,
  Redo2,
  RotateCcw,
  Undo2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { toast } from "@/components/ui/toast";
import { ORGANS } from "@/data/organs";
import { ease, spring } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { LAYERS, layerOf, membersOf } from "../layers";
import { homeCamera, stageAlpha, useLabStore, type Axis, type LabMode } from "../labStore";
import { useSectionStore } from "../scene/sectionStore";
import { FRAMES } from "../scene/slicer";

const MODES: { id: LabMode; label: string; title: string }[] = [
  { id: "dissect", label: "Dissect", title: "Remove and isolate structures" },
  { id: "explode", label: "Exploded view", title: "Move structures apart by group" },
  { id: "section", label: "Cross-section", title: "Cut through the model" },
];

const AXES: { id: Axis; label: string; title: string; low: string; high: string }[] = [
  { id: "axial", label: "Axial", title: "Transverse plane: upper and lower portions", low: "Feet", high: "Head" },
  { id: "sagittal", label: "Sagittal", title: "Sagittal plane: right and left sides", low: "Right", high: "Left" },
  { id: "coronal", label: "Coronal", title: "Frontal plane: front and back portions", low: "Back", high: "Front" },
];

/** Structures whose centre makes a useful preset for each plane. */
const PRESETS: Record<Axis, string[]> = {
  axial: ["brain", "heart", "liver", "kidney_left", "pelvis", "femur_left"],
  sagittal: ["vertebral_column", "heart", "lung_left", "kidney_right"],
  coronal: ["heart", "liver", "esophagus", "kidney_left"],
};

function Segments<T extends string>({ label, items, value, onChange }: { label: string; items: { id: T; label: string; title: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 items-center gap-0.5 rounded-control border border-line p-0.5">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="radio"
          aria-checked={it.id === value}
          title={it.title}
          onClick={() => onChange(it.id)}
          className={`relative h-8 whitespace-nowrap rounded-control px-2.5 text-[11.5px] transition-colors ${it.id === value ? "text-cyan-50" : "text-slate-500 hover:text-slate-200"}`}
        >
          {it.id === value && (
            <motion.span layoutId={`hx-lab-${label}`} transition={spring.soft} className="absolute inset-0 rounded-control bg-accent-soft shadow-[inset_0_0_0_1px_rgba(101,214,232,0.28)]" />
          )}
          <span className="relative">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

function Act({ icon: Icon, label, shortcut, onClick, disabled, active }: { icon: LucideIcon; label: string; shortcut?: string; onClick: () => void; disabled?: boolean; active?: boolean }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={shortcut ? `${label} (${shortcut})` : label}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={spring.snap}
      className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control px-2.5 text-[11.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
        active ? "bg-accent-soft text-cyan-50" : "text-slate-300 enabled:hover:bg-white/[0.06] enabled:hover:text-slate-50"
      }`}
    >
      <Icon size={14} strokeWidth={1.75} />
      {label}
    </motion.button>
  );
}

const Divider = () => <span className="mx-1 hidden h-5 w-px shrink-0 bg-line-strong lg:block" />;

/** Dissection toolbar: mode, the actions on the selected structure, history and camera. */
export function Dock() {
  const lab = useLabStore();
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const { sendCamera, select } = useAnatomyStore.getState();
  const { mode, dissection, staging } = lab;
  const locked = !!staging;
  const layer = selectedId ? layerOf(selectedId) : null;
  const visible = !!selectedId && stageAlpha(selectedId, lab) > 0;
  const isolated = !!selectedId && dissection.isolated === selectedId;
  const seeThrough = !!selectedId && (dissection.alpha[selectedId] ?? 1) < 1;
  const anyHidden = dissection.hidden.size > 0 || !!dissection.isolated;

  return (
    <section
      aria-label="Dissection toolbar"
      className="relative z-10 flex flex-col gap-2 border-t border-line bg-ink-900/90 p-3 backdrop-blur-md lg:absolute lg:inset-x-4 lg:bottom-4 lg:rounded-card lg:border lg:p-2.5"
    >
      <AnimatePresence mode="wait" initial={false}>
        {mode !== "dissect" && (
          <motion.div
            key={mode}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: ease.out }}
            className="overflow-hidden"
          >
            {mode === "explode" ? <ExplodeControls /> : <SectionControls />}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5" role="toolbar" aria-label="Dissection tools">
        <Segments label="Mode" items={MODES} value={mode} onChange={(m) => !locked && lab.set({ mode: m })} />
        <Divider />
        <Act icon={visible || !selectedId ? EyeOff : Eye} label={visible || !selectedId ? "Hide" : "Show"} shortcut="H" disabled={!selectedId || locked} onClick={() => selectedId && (visible ? lab.hide([selectedId]) : lab.reveal([selectedId]))} />
        <Act icon={Crosshair} label={isolated ? "Exit isolation" : "Isolate"} shortcut="I" active={isolated} disabled={(!selectedId && !dissection.isolated) || locked} onClick={() => lab.isolate(isolated ? null : selectedId)} />
        <Act icon={Blend} label="See-through" shortcut="T" active={seeThrough} disabled={!visible || locked} onClick={() => selectedId && lab.setAlpha([selectedId], seeThrough ? 1 : 0.25, true)} />
        <Act
          icon={Layers2}
          label={layer ? `Hide ${LAYERS.find((l) => l.id === layer)!.name.toLowerCase()}` : "Hide layer"}
          disabled={!layer || !visible || locked}
          onClick={() => layer && lab.hide(membersOf(layer, loadedIds))}
        />
        <Act icon={Eye} label="Reveal all" disabled={!anyHidden || locked} onClick={lab.revealAll} />
        <Divider />
        <IconButton icon={Undo2} label="Restore previous state (Ctrl+Z)" disabled={!lab.past.length || locked} onClick={lab.undo} />
        <IconButton icon={Redo2} label="Redo (Ctrl+Y)" disabled={!lab.future.length || locked} onClick={lab.redo} />
        <Act
          icon={RotateCcw}
          label="Reset"
          disabled={locked}
          onClick={() => {
            const changed = anyHidden || lab.past.length > 0;
            const restore = lab.resetDissection();
            if (changed) toast("Body restored. Your dissection was cleared.", { tone: "info", action: { label: "Undo", run: restore } });
            select(null);
            homeCamera();
          }}
        />
        <Divider />
        <IconButton icon={Focus} label="Focus camera on selection (F)" disabled={!visible} onClick={() => selectedId && sendCamera({ type: "focus", organId: selectedId })} />
        <IconButton icon={ZoomIn} label="Zoom in" onClick={() => sendCamera({ type: "zoom", factor: 0.75 })} />
        <IconButton icon={ZoomOut} label="Zoom out" onClick={() => sendCamera({ type: "zoom", factor: 1.33 })} />
        <IconButton icon={ChevronLeft} label="Rotate left" onClick={() => sendCamera({ type: "orbit", azimuth: -Math.PI / 4 })} />
        <IconButton icon={ChevronRight} label="Rotate right" onClick={() => sendCamera({ type: "orbit", azimuth: Math.PI / 4 })} />
      </div>
    </section>
  );
}

function ExplodeControls() {
  const separation = useLabStore((s) => s.separation);
  const { set } = useLabStore.getState();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 pb-1">
      <label className="flex min-w-[220px] flex-1 items-center gap-3 text-[12px] text-slate-300">
        Separation
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(separation * 100)}
          aria-label="Separation"
          onChange={(e) => set({ separation: Number(e.target.value) / 100 })}
          className="hx-range min-w-0 flex-1"
        />
        <span className="w-9 text-right font-mono text-[11px] tabular-nums text-slate-400">{Math.round(separation * 100)}%</span>
      </label>
      <button type="button" onClick={() => set({ mode: "dissect" })} className="rounded-control border border-line px-3 py-1.5 text-[11.5px] text-slate-300 hover:border-line-strong hover:text-slate-50">
        Return to anatomical position
      </button>
      <p className="w-full text-[11px] text-slate-500">Distances are for teaching, not anatomy. The skin is set aside because it encloses everything.</p>
    </div>
  );
}

function SectionControls() {
  const axis = useLabStore((s) => s.axis);
  const flip = useLabStore((s) => s.flip);
  const value = useLabStore((s) => s.plane[s.axis]);
  const ranges = useSectionStore((s) => s.ranges);
  const centres = useSectionStore((s) => s.centres);
  const { set, setPlane } = useLabStore.getState();
  const a = AXES.find((x) => x.id === axis)!;
  const [lo, hi] = ranges?.[axis] ?? [-1, 2];
  const n = FRAMES[axis].n;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 pb-1">
      <Segments label="Plane" items={AXES} value={axis} onChange={(v) => set({ axis: v, flip: false })} />
      <label className="flex min-w-[240px] flex-1 items-center gap-2 text-[11px] text-slate-500">
        {a.low}
        <input
          type="range"
          min={lo}
          max={hi}
          step={0.001}
          value={value}
          aria-label={`${a.label} plane position`}
          aria-valuetext={position(axis, value)}
          onChange={(e) => setPlane(Number(e.target.value))}
          className="hx-range min-w-0 flex-1"
        />
        {a.high}
        <span className="w-[150px] text-right font-mono text-[10.5px] tabular-nums text-slate-300">{position(axis, value)}</span>
      </label>
      <button
        type="button"
        aria-pressed={flip}
        onClick={() => set({ flip: !flip })}
        className="flex items-center gap-1.5 rounded-control border border-line px-2.5 py-1.5 text-[11.5px] text-slate-300 hover:border-line-strong hover:text-slate-50"
      >
        <FlipHorizontal2 size={13} /> Keep other side
      </button>
      <div className="flex w-full flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        Cut through:
        {axis === "sagittal" && <Preset label="Midline" onClick={() => setPlane(0)} />}
        {PRESETS[axis]
          .filter((id) => centres[id] && !(axis === "sagittal" && id === "vertebral_column"))
          .map((id) => (
            <Preset key={id} label={ORGANS[id].name.replace(" (Left)", "")} onClick={() => setPlane(centres[id][n])} />
          ))}
      </div>
    </div>
  );
}

const Preset = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="rounded-control border border-line px-2 py-0.5 text-[11px] text-slate-400 hover:border-accent/40 hover:text-slate-100">
    {label}
  </button>
);

/** Plane position in plain words, from the model's own coordinates. */
function position(axis: Axis, v: number): string {
  const cm = Math.abs(v * 100).toFixed(1);
  if (axis === "axial") return `${cm} cm above soles`;
  if (Math.abs(v) < 0.0005) return axis === "sagittal" ? "Midline" : "Centre";
  if (axis === "sagittal") return `${cm} cm to body's ${v > 0 ? "left" : "right"}`;
  return `${cm} cm ${v > 0 ? "in front" : "behind"}`;
}
