"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ChevronDown, Grab, Hand, HandFist, MousePointer2, ShieldCheck, X, type LucideIcon } from "lucide-react";
import { CalibrationPanel } from "./CalibrationPanel";
import { HandTracker, releaseLandmarker } from "./handTracker";
import {
  CAMERA_ACTIVE,
  DEFAULT_SETTINGS,
  useGestureStore,
  watchCameraPermission,
  type CameraStatus,
  type GestureSettings,
  type GestureToggles,
} from "./gestureStore";
import { GESTURE_LABEL } from "./handGestures";

const CAMERA_TEXT: Record<CameraStatus, string> = {
  off: "Off",
  requesting: "Off — awaiting permission",
  loading: "On",
  running: "On",
  denied: "Off",
  unavailable: "Off",
  "in-use": "Off",
  unsupported: "Off",
  error: "Off",
};

const PERMISSION_TEXT = { unknown: "Not checked", prompt: "Not requested", granted: "Granted", denied: "Blocked" } as const;

const SLIDERS: { key: "rotateSensitivity" | "zoomSensitivity" | "pinchThreshold"; label: string; min: number; max: number; step: number }[] = [
  { key: "rotateSensitivity", label: "Rotation", min: 0.5, max: 3, step: 0.1 },
  { key: "zoomSensitivity", label: "Zoom", min: 0.5, max: 3, step: 0.1 },
  { key: "pinchThreshold", label: "Pinch ease", min: 0.2, max: 0.5, step: 0.01 },
];

/** Gesture tutorial and per-gesture switches share one definition. */
const GESTURES: { key: keyof GestureToggles; icons: LucideIcon[]; name: string; how: string; action: string }[] = [
  { key: "rotate", icons: [Hand], name: "Open palm", how: "Hold your palm up and move it", action: "Rotate body" },
  { key: "select", icons: [Grab], name: "Pinch", how: "Touch thumb and index tips", action: "Select · hold to grab" },
  { key: "pause", icons: [HandFist], name: "Closed fist", how: "Make a fist", action: "Pause hand controls" },
  { key: "zoom", icons: [Hand, Hand], name: "Two hands", how: "Move hands apart or together", action: "Zoom in / out" },
];

const MOUSE_FALLBACK = "Mouse and touch still work: drag to rotate, scroll to zoom, right-drag to pan, click to select.";

function GestureGlyph({ icons, active }: { icons: LucideIcon[]; active?: boolean }) {
  return (
    <span
      className={`grid h-9 w-11 shrink-0 place-items-center rounded-control border ${active ? "border-accent/60 bg-accent-soft text-cyan-100" : "border-line bg-ink-950 text-slate-400"}`}
    >
      <span className="flex items-center">
        {icons.map((Icon, i) => (
          <Icon key={i} size={icons.length > 1 ? 13 : 17} strokeWidth={1.5} className={i === 1 ? "-ml-0.5 -scale-x-100" : ""} />
        ))}
      </span>
    </span>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${checked ? "bg-accent-strong/80" : "bg-white/10"}`}
    >
      <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform ${checked ? "translate-x-3.5" : "translate-x-0.5"}`} />
    </button>
  );
}

/** Hand cursor drawn over the viewport while a hand is tracked. */
function GestureCursor() {
  const cursor = useGestureStore((s) => s.cursor);
  const gesture = useGestureStore((s) => s.gesture);
  if (!cursor) return null;
  const pinch = gesture === "pinch";
  const paused = gesture === "fist";
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
    >
      <div
        className={`rounded-full border transition-[width,height] duration-100 ${
          pinch ? "h-4 w-4 border-cyan-200 bg-accent-strong/60" : paused ? "h-6 w-6 border-dashed border-slate-500" : "h-7 w-7 border-slate-300/70 bg-white/5"
        }`}
      />
      {/* The recognised gesture, in words, beside the hand. */}
      {gesture !== "neutral" && gesture !== "none" && (
        <span className="absolute left-full top-1/2 ml-2 -translate-y-1/2 whitespace-nowrap rounded-xs bg-ink-950/85 px-2 py-1 text-[12px] text-slate-100">{GESTURE_LABEL[gesture]}</span>
      )}
    </div>
  );
}

/**
 * Hand-tracking control panel, shared by the Body Explorer and Immersive Mode.
 * Privacy rules enforced here and in HandTracker:
 * - the camera is requested only from the "Enable hand tracking" click, after the explanation;
 * - after a denial it is never requested again until the browser setting changes;
 * - every track stops on "Disable", on page hide, and when the page is left;
 * - frames stay in memory for on-device inference only — nothing is recorded, stored or uploaded.
 */
export function GestureControl() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackerRef = useRef<HandTracker | null>(null);
  const panelOpen = useGestureStore((s) => s.panelOpen);
  const status = useGestureStore((s) => s.status);
  const permission = useGestureStore((s) => s.permission);
  const error = useGestureStore((s) => s.error);
  const gesture = useGestureStore((s) => s.gesture);
  const hands = useGestureStore((s) => s.hands);
  const fps = useGestureStore((s) => s.fps);
  const showPreview = useGestureStore((s) => s.showPreview);
  const settings = useGestureStore((s) => s.settings);
  const { setPanelOpen, updateSettings, toggleGesture, setShowPreview } = useGestureStore.getState();
  const [tutorialOpen, setTutorialOpen] = useState(false);

  const cameraOn = CAMERA_ACTIVE.includes(status);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracker = new HandTracker(video);
    trackerRef.current = tracker;
    const unwatch = watchCameraPermission(); // reads state only; never prompts
    const onPageHide = () => tracker.stop();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      unwatch();
      tracker.stop(); // leaving the page always releases the camera
      releaseLandmarker();
      useGestureStore.getState().setCalibrating(false);
      trackerRef.current = null;
    };
  }, []);

  // If the user re-allows the camera in browser settings, clear the "blocked" message.
  useEffect(() => {
    if (status === "denied" && (permission === "prompt" || permission === "granted")) useGestureStore.getState().setStatus("off");
  }, [permission, status]);

  const enable = () => void trackerRef.current?.start();
  const disable = () => trackerRef.current?.stop();

  const recheckPermission = async () => {
    try {
      const s = await navigator.permissions?.query({ name: "camera" as PermissionName });
      if (s) useGestureStore.getState().setPermission(s.state);
    } catch {
      /* Permissions API unavailable */
    }
  };

  const trackingText =
    status === "loading" ? "Loading hand model…" : status === "running" ? (hands ? (gesture === "fist" ? "Paused (fist)" : "Tracking") : "No hand in view") : "Idle";

  return (
    <>
      <GestureCursor />

      {/* Privacy indicator: shown whenever a stream exists or is being requested, even with the panel closed. */}
      {!panelOpen && (cameraOn || status === "requesting") && (
        <div className="glass pointer-events-auto absolute left-4 top-[68px] flex items-center gap-2 rounded-control py-1 pl-2.5 pr-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-300">
          <span className={`h-1.5 w-1.5 rounded-full ${cameraOn ? "animate-pulse bg-red-400" : "bg-amber-300"}`} />
          <button type="button" onClick={() => setPanelOpen(true)} className="hover:text-white">
            {cameraOn ? `Camera on · ${GESTURE_LABEL[gesture]}` : "Waiting for camera permission"}
          </button>
          <button type="button" onClick={disable} className="ml-1 rounded-xs border border-line px-1.5 py-0.5 text-slate-300 hover:border-line-strong hover:text-white">
            Turn off
          </button>
        </div>
      )}

      {/* Always mounted (it owns the <video> the tracker reads); hidden with CSS when closed. */}
      <section
        aria-label="Hand tracking"
        aria-hidden={!panelOpen}
        inert={!panelOpen}
        className={`glass thin-scroll absolute left-4 top-[68px] z-10 max-h-[calc(100%-150px)] w-[300px] overflow-y-auto rounded-control shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-[opacity,transform] duration-150 ${
          panelOpen ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-1.5 opacity-0"
        }`}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-ink-900/95 px-3 py-2">
          <h2 className="section-label flex items-center gap-1.5">
            <Hand size={12} /> Hand tracking
          </h2>
          <div className="flex items-center gap-2">
            {/* Privacy pill reflects the real stream state only. */}
            <span
              role="status"
              className={`flex items-center gap-1.5 rounded-xs border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${
                cameraOn ? "border-red-400/40 text-red-200" : "border-line text-slate-500"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${cameraOn ? "animate-pulse bg-red-400" : "bg-slate-600"}`} />
              {cameraOn ? "Camera on" : "Camera off"}
            </span>
            <button type="button" onClick={() => setPanelOpen(false)} aria-label="Close hand tracking panel" className="-mr-1.5 grid h-7 w-7 place-items-center rounded-control text-slate-500 hover:bg-white/[0.06] hover:text-slate-200">
              <X size={13} />
            </button>
          </div>
        </header>

        <div className="px-3 py-3">
          <dl className="grid grid-cols-[84px_1fr] gap-y-1 text-[11.5px]" aria-live="polite">
            <dt className="text-slate-500">Camera</dt>
            <dd className={cameraOn ? "text-red-200" : "text-slate-300"}>{CAMERA_TEXT[status]}</dd>
            <dt className="text-slate-500">Permission</dt>
            <dd className={permission === "denied" ? "text-amber-200" : "text-slate-300"}>{PERMISSION_TEXT[permission]}</dd>
            <dt className="text-slate-500">Tracking</dt>
            <dd className="text-slate-300">
              {trackingText}
              {status === "running" && <span className="ml-1.5 font-mono text-[10.5px] text-slate-500">{fps} fps</span>}
            </dd>
            {status === "running" && (
              <>
                <dt className="text-slate-500">Gesture</dt>
                <dd className="text-slate-100">
                  {GESTURE_LABEL[gesture]}
                  {hands > 1 && <span className="ml-1 text-slate-500">({hands} hands)</span>}
                </dd>
              </>
            )}
          </dl>

          {/* Explanation shown before any request */}
          {(status === "off" || status === "requesting") && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-[12px] leading-relaxed text-slate-300">
                Control the 3D body with your hands. The camera is used only to locate your hands and recognise the gestures listed below.
              </p>
              <ul className="mt-2.5 flex flex-col gap-1.5 text-[11.5px] leading-snug text-slate-400">
                <li className="flex gap-2">
                  <ShieldCheck size={13} className="mt-px shrink-0 text-emerald-300/80" /> Video is processed on this device.
                </li>
                <li className="flex gap-2">
                  <ShieldCheck size={13} className="mt-px shrink-0 text-emerald-300/80" /> Nothing is recorded, stored or uploaded.
                </li>
                <li className="flex gap-2">
                  <ShieldCheck size={13} className="mt-px shrink-0 text-emerald-300/80" /> The camera turns off when you disable it or leave this page.
                </li>
              </ul>
              <button
                type="button"
                onClick={enable}
                disabled={status === "requesting"}
                className="mt-3 flex h-8 w-full items-center justify-center gap-2 rounded-control border border-accent/45 bg-accent-soft text-[12px] text-slate-100 hover:border-accent disabled:opacity-60"
              >
                <Camera size={14} /> {status === "requesting" ? "Waiting for browser permission…" : "Enable hand tracking"}
              </button>
              <p className="mt-1.5 text-center text-[10.5px] text-slate-600">
                {status === "requesting" ? "Respond to the browser's prompt to continue." : "Your browser will ask for camera permission."}
              </p>
            </div>
          )}

          {/* Problem states: the camera is never re-requested automatically */}
          {status === "denied" && (
            <div className="mt-3 border-t border-line pt-3 text-[11.5px] leading-relaxed">
              <p className="text-amber-200/90">{error ?? "Camera access is blocked for this site."}</p>
              <ol className="mt-2 list-decimal pl-4 text-slate-400">
                <li>Click the camera or lock icon in the address bar.</li>
                <li>Set Camera to “Allow” for this site.</li>
                <li>Return here and choose “Check again”.</li>
              </ol>
              <button type="button" onClick={recheckPermission} className="mt-2 rounded-control border border-line px-2.5 py-1 text-[11px] text-slate-300 hover:border-line-strong">
                Check again
              </button>
              <p className="mt-2.5 text-[10.5px] text-slate-500">{MOUSE_FALLBACK}</p>
            </div>
          )}
          {(status === "unavailable" || status === "in-use" || status === "error" || status === "unsupported") && (
            <div className="mt-3 border-t border-line pt-3 text-[11.5px] leading-relaxed">
              <p className="text-amber-200/90">{error}</p>
              {status === "in-use" && <p className="mt-1 text-slate-400">Close other apps or tabs using the camera, then try again.</p>}
              {status !== "unsupported" && (
                <button type="button" onClick={enable} className="mt-2 rounded-control border border-line px-2.5 py-1 text-[11px] text-slate-300 hover:border-line-strong">
                  Try again
                </button>
              )}
              <p className="mt-2.5 text-[10.5px] text-slate-500">{MOUSE_FALLBACK}</p>
            </div>
          )}

          {cameraOn && (
            <div className="mt-3 border-t border-line pt-3">
              <button
                type="button"
                onClick={disable}
                className="flex h-8 w-full items-center justify-center gap-2 rounded-control border border-red-400/35 bg-red-500/10 text-[12px] text-red-100 hover:border-red-400/60"
              >
                <CameraOff size={14} /> Disable camera
              </button>
              <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-slate-400">
                Show camera preview
                <Switch checked={showPreview} onChange={() => setShowPreview(!showPreview)} label="Show camera preview" />
              </div>
            </div>
          )}

          {/* The tracker's video source: visible only when the user asks for a preview. */}
          <div className={cameraOn && showPreview ? "relative mt-2.5 overflow-hidden rounded-control border border-line bg-black" : "pointer-events-none absolute h-px w-px overflow-hidden opacity-0"}>
            <video ref={videoRef} className="aspect-[4/3] w-full -scale-x-100 object-cover" muted playsInline aria-label="Camera preview (mirrored)" />
          </div>

          {/* Gesture tutorial + enable switches */}
          <div className="mt-3 border-t border-line pt-2.5">
            <button
              type="button"
              onClick={() => setTutorialOpen(!tutorialOpen)}
              aria-expanded={tutorialOpen || cameraOn}
              className="section-label flex w-full items-center justify-between"
            >
              Gestures
              {!cameraOn && <ChevronDown size={12} className={`transition-transform ${tutorialOpen ? "rotate-180" : ""}`} />}
            </button>
            {(tutorialOpen || cameraOn) && (
              <ul className="mt-2 flex flex-col gap-2">
                {GESTURES.map((g) => {
                  const live =
                    status === "running" &&
                    ((g.key === "rotate" && gesture === "open_palm") ||
                      (g.key === "select" && gesture === "pinch") ||
                      (g.key === "pause" && gesture === "fist") ||
                      (g.key === "zoom" && gesture === "two_hands"));
                  const on = settings.enabled[g.key];
                  return (
                    <li key={g.key} className={`flex items-center gap-2.5 ${on ? "" : "opacity-45"}`}>
                      <GestureGlyph icons={g.icons} active={live} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11.5px] text-slate-200">
                          {g.name} <span className="text-slate-500">→ {g.action}</span>
                        </p>
                        <p className="text-[10.5px] text-slate-500">{g.how}</p>
                      </div>
                      <Switch checked={on} onChange={() => toggleGesture(g.key)} label={`${g.name} gesture`} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {status === "running" && <CalibrationPanel />}

          {cameraOn && (
            <div role="group" aria-labelledby="gesture-sensitivity" className="mt-3 border-t border-line pt-2.5">
              <p id="gesture-sensitivity" className="section-label mb-2">
                Sensitivity
              </p>
              {SLIDERS.map((s) => (
                <label key={s.key} className="mb-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                  <span className="w-[68px] shrink-0">{s.label}</span>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={settings[s.key]}
                    onChange={(e) => updateSettings({ [s.key]: Number(e.target.value) } as Partial<GestureSettings>)}
                    className="h-1 flex-1 accent-[#65d6e8]"
                  />
                  <span className="w-8 text-right font-mono text-[10.5px] tabular-nums text-slate-500">{settings[s.key].toFixed(s.step < 0.1 ? 2 : 1)}</span>
                </label>
              ))}
              <button type="button" onClick={() => updateSettings({ ...DEFAULT_SETTINGS, enabled: settings.enabled })} className="mt-1 text-[10.5px] text-slate-500 hover:text-slate-200">
                Reset sensitivity
              </button>
            </div>
          )}

          <p className="mt-3 flex items-start gap-1.5 border-t border-line pt-2.5 text-[10.5px] leading-relaxed text-slate-600">
            <MousePointer2 size={11} className="mt-px shrink-0" />
            Hand and mouse controls work together; the mouse always stays available.
          </p>
        </div>
      </section>
    </>
  );
}
