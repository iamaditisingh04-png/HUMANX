"use client";

import { create } from "zustand";
import type { HandSample } from "./calibration";
import type { Gesture } from "./handGestures";

/**
 * Camera / tracking lifecycle.
 * - off: no stream (initial state; nothing is requested on page load)
 * - requesting: browser permission prompt is open
 * - loading: camera granted, hand model initialising
 * - running: camera on and tracking
 * - denied / unavailable / in-use / unsupported / error: no stream; reason in `error`
 */
export type CameraStatus = "off" | "requesting" | "loading" | "running" | "denied" | "unavailable" | "in-use" | "unsupported" | "error";

/** Browser permission state as reported by the Permissions API (queried without prompting). */
export type CameraPermission = "unknown" | "prompt" | "granted" | "denied";

export interface GestureToggles {
  rotate: boolean;
  select: boolean;
  pause: boolean;
  zoom: boolean;
}

export interface GestureSettings {
  /** Rotation per unit of hand movement. */
  rotateSensitivity: number;
  /** Zoom per unit of two-hand distance change. */
  zoomSensitivity: number;
  /** Pinch threshold as a fraction of hand size (higher = triggers more easily). */
  pinchThreshold: number;
  enabled: GestureToggles;
}

export const DEFAULT_SETTINGS: GestureSettings = {
  rotateSensitivity: 1.5,
  zoomSensitivity: 1.5,
  pinchThreshold: 0.33,
  enabled: { rotate: true, select: true, pause: true, zoom: true },
};

/** A stream exists only in these states — the only ones in which the UI may say "camera on". */
export const CAMERA_ACTIVE: CameraStatus[] = ["loading", "running"];

interface GestureState {
  panelOpen: boolean;
  status: CameraStatus;
  permission: CameraPermission;
  error: string | null;
  gesture: Gesture;
  /** Hand cursor in viewport-normalised coordinates, or null when no hand is visible. */
  cursor: { x: number; y: number } | null;
  hands: number;
  /** Inference rate actually achieved, for the status readout. */
  fps: number;
  showPreview: boolean;
  settings: GestureSettings;
  calibrating: boolean;
  setCalibrating: (on: boolean) => void;
  setPanelOpen: (open: boolean) => void;
  setStatus: (status: CameraStatus, error?: string | null) => void;
  setPermission: (permission: CameraPermission) => void;
  setReading: (gesture: Gesture, cursor: { x: number; y: number } | null, hands?: number) => void;
  setFps: (fps: number) => void;
  setShowPreview: (show: boolean) => void;
  updateSettings: (patch: Partial<GestureSettings>) => void;
  toggleGesture: (key: keyof GestureToggles) => void;
}

/** Measurements for calibration only: numbers, never images, and thrown away when it ends. */
export const gestureSample = {
  list: [] as HandSample[],
  push(s: HandSample | null) {
    if (s) this.list.push(s);
  },
  clear() {
    this.list = [];
  },
};

export const useGestureStore = create<GestureState>((set) => ({
  panelOpen: false,
  status: "off",
  permission: "unknown",
  error: null,
  gesture: "none",
  cursor: null,
  hands: 0,
  fps: 0,
  showPreview: false,
  settings: DEFAULT_SETTINGS,
  calibrating: false,
  setCalibrating: (calibrating) => {
    gestureSample.clear();
    set({ calibrating });
  },
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  setStatus: (status, error = null) => set({ status, error }),
  setPermission: (permission) => set((s) => (s.permission === permission ? s : { permission })),
  setReading: (gesture, cursor, hands = cursor ? 1 : 0) =>
    set((s) =>
      s.gesture === gesture && s.hands === hands && s.cursor?.x === cursor?.x && s.cursor?.y === cursor?.y ? s : { gesture, cursor, hands },
    ),
  setFps: (fps) => set({ fps }),
  setShowPreview: (showPreview) => set({ showPreview }),
  updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  toggleGesture: (key) => set((s) => ({ settings: { ...s.settings, enabled: { ...s.settings.enabled, [key]: !s.settings.enabled[key] } } })),
}));

/**
 * Reads the camera permission without prompting (Permissions API). Browsers that can't
 * report it (e.g. Firefox for "camera") leave it "unknown". Returns an unsubscribe function.
 */
export function watchCameraPermission(): () => void {
  let status: PermissionStatus | null = null;
  let cancelled = false;
  const apply = () => status && useGestureStore.getState().setPermission(status.state as CameraPermission);
  navigator.permissions
    ?.query({ name: "camera" as PermissionName })
    .then((s) => {
      if (cancelled) return;
      status = s;
      apply();
      s.addEventListener("change", apply);
    })
    .catch(() => useGestureStore.getState().setPermission("unknown"));
  return () => {
    cancelled = true;
    status?.removeEventListener("change", apply);
  };
}

/**
 * Actions produced by the tracker and consumed once per frame by the 3D scene.
 * Accumulated in a plain object so the 30 Hz tracker never triggers React renders for them.
 */
export const gestureActions = {
  rotateX: 0,
  rotateY: 0,
  zoom: 0,
  /** Viewport-normalised point to select at, set once per pinch. */
  select: null as { x: number; y: number } | null,
};
