"use client";

import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { readHand, type Gesture } from "./handGestures";
import { gestureActions, gestureSample, useGestureStore, type CameraStatus } from "./gestureStore";

const WASM_PATH = "/mediapipe/wasm";
const MODEL_PATH = "/mediapipe/hand_landmarker.task";
const MAX_FPS = 30;
const STABLE_FRAMES = 5; // a gesture must persist ~165 ms (5 frames) before it acts
const LOST_FRAMES = 6; // tolerate brief detection drop-outs
const SELECT_COOLDOWN_MS = 900;
const SMOOTHING = 0.45; // EMA factor for hand position (higher = snappier)

let landmarkerPromise: Promise<HandLandmarker> | null = null;

/** Loads MediaPipe lazily (only after the user enables the camera); GPU with CPU fallback. */
function getLandmarker(): Promise<HandLandmarker> {
  landmarkerPromise ??= (async () => {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
    const options = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: MODEL_PATH, delegate },
      runningMode: "VIDEO" as const,
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.5,
    });
    try {
      return await HandLandmarker.createFromOptions(fileset, options("GPU"));
    } catch {
      return await HandLandmarker.createFromOptions(fileset, options("CPU"));
    }
  })();
  landmarkerPromise.catch(() => (landmarkerPromise = null));
  return landmarkerPromise;
}

/** Frees the hand model and its graphics memory. The files stay in the browser cache, so it loads again quickly. */
export function releaseLandmarker() {
  const p = landmarkerPromise;
  landmarkerPromise = null;
  p?.then((l) => l.close()).catch(() => {});
}

/**
 * Owns the webcam stream and the detection loop.
 * One instance per mounted gesture feature; `stop()` releases the camera completely.
 */
export class HandTracker {
  private video: HTMLVideoElement;
  private stream: MediaStream | null = null;
  private landmarker: HandLandmarker | null = null;
  private frameHandle = 0;
  private running = false;
  private lastVideoTime = -1;
  private lastInference = 0;

  // Gesture state machine
  private candidate: Gesture = "none";
  private candidateFrames = 0;
  private active: Gesture = "none";
  private missingFrames = 0;
  private wasPinching = false;
  private pinchArmed = true;
  private lastSelectAt = 0;
  private smooth: { x: number; y: number } | null = null;
  private anchor: { x: number; y: number } | null = null;
  /** Distance between two palms at the previous frame (two-hand zoom). */
  private spread: number | null = null;

  // FPS readout
  private frames = 0;
  private fpsSince = 0;

  constructor(video: HTMLVideoElement) {
    this.video = video;
  }

  /** Incremented on every start/stop so a stale async start can detect it was cancelled. */
  private session = 0;

  /**
   * Must be called from a user action (click) — this is the only place the camera is requested.
   * Never re-prompts after a denial: the browser's own setting must be changed first.
   */
  async start() {
    const store = useGestureStore.getState();
    if (this.stream || store.status === "requesting" || store.status === "loading") return;
    if (!window.isSecureContext) {
      store.setStatus("unsupported", "Camera access needs a secure (HTTPS) connection.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      store.setStatus("unsupported", "This browser does not support camera access.");
      return;
    }
    if (store.permission === "denied") {
      store.setStatus("denied", "Camera access is blocked for this site.");
      return;
    }

    const session = ++this.session;
    store.setStatus("requesting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 }, facingMode: "user" },
        audio: false,
      });
    } catch (err) {
      if (session !== this.session) return;
      const [status, message] = describeMediaError(err);
      if (status === "denied") store.setPermission("denied");
      store.setStatus(status, message);
      return;
    }
    // Stopped or unmounted while the permission prompt was open: release immediately.
    if (session !== this.session) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    this.stream = stream;
    store.setPermission("granted");
    store.setStatus("loading");
    // A track can end on its own (camera unplugged, permission revoked, OS privacy switch).
    stream.getVideoTracks().forEach((t) =>
      t.addEventListener("ended", () => {
        if (this.stream === stream) this.stop("unavailable", "The camera was disconnected or access was revoked.");
      }),
    );
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.playsInline = true;
    try {
      await this.video.play();
      // MediaPipe is downloaded and initialised only now, asynchronously — the 3D scene keeps running.
      this.landmarker = await getLandmarker();
    } catch (err) {
      if (session !== this.session) return;
      console.warn("[HUMANX] hand tracking failed to start:", err);
      this.stop("error", "Hand tracking could not be loaded. Mouse and touch controls still work.");
      return;
    }
    if (session !== this.session) return; // stopped while loading
    this.running = true;
    this.fpsSince = performance.now();
    useGestureStore.getState().setStatus("running");
    this.schedule();
  }

  /** Stops detection and every camera track (the browser's camera indicator turns off). */
  stop(status: CameraStatus = "off", error: string | null = null) {
    this.session++;
    this.running = false;
    if (this.frameHandle) {
      cancelAnimationFrame(this.frameHandle);
      this.frameHandle = 0;
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.pause();
    this.video.srcObject = null;
    this.reset();
    const store = useGestureStore.getState();
    store.setReading("none", null, 0);
    store.setFps(0);
    store.setStatus(status, error);
  }

  /** True while a camera stream is held (used by tests and cleanup checks). */
  get hasStream() {
    return !!this.stream;
  }

  private reset() {
    this.candidate = this.active = "none";
    this.candidateFrames = this.missingFrames = 0;
    this.wasPinching = false;
    this.pinchArmed = true;
    this.smooth = this.anchor = null;
    this.spread = null;
    gestureActions.rotateX = gestureActions.rotateY = gestureActions.zoom = 0;
    gestureActions.select = null;
  }

  /**
   * Polls on animation frames but runs inference only for new video frames, capped at MAX_FPS.
   * (requestAnimationFrame also pauses automatically in background tabs.)
   */
  private schedule() {
    if (!this.running) return;
    this.frameHandle = requestAnimationFrame(() => this.tick());
  }

  private tick() {
    if (!this.running || !this.landmarker) return;
    const now = performance.now();
    const fresh = this.video.currentTime !== this.lastVideoTime;
    if (fresh && !document.hidden && now - this.lastInference >= 1000 / MAX_FPS - 2 && this.video.readyState >= 2) {
      this.lastVideoTime = this.video.currentTime;
      this.lastInference = now;
      const result = this.landmarker.detectForVideo(this.video, now);
      this.handle(result.landmarks, now);
      this.frames++;
      if (now - this.fpsSince > 1000) {
        useGestureStore.getState().setFps(Math.round((this.frames * 1000) / (now - this.fpsSince)));
        this.frames = 0;
        this.fpsSince = now;
      }
    }
    this.schedule();
  }

  private handle(hands: { x: number; y: number }[][], now: number) {
    const store = useGestureStore.getState();
    // While calibrating, the hand is measured and moves nothing.
    if (store.calibrating) {
      const r = hands.length ? readHand(hands[0], 0.01, false) : null;
      gestureSample.push(r ? { pinch: r.pinchRatio, x: r.palm.x, open: r.gesture === "open_palm" } : null);
      this.reset();
      store.setReading(r ? "neutral" : "none", r?.pointer ?? null, hands.length);
      return;
    }
    const { settings } = store;

    if (!hands.length) {
      if (++this.missingFrames >= LOST_FRAMES) {
        this.reset();
        store.setReading("none", null, 0);
      }
      return;
    }
    this.missingFrames = 0;

    const on = settings.enabled;
    const reading = readHand(hands[0], settings.pinchThreshold, this.wasPinching);
    const second = hands[1] && on.zoom ? readHand(hands[1], settings.pinchThreshold, false) : null;
    // Two hands override single-hand gestures (zoom by their distance). Disabled gestures read as neutral.
    let raw: Gesture = second ? "two_hands" : reading.gesture;
    if ((raw === "open_palm" && !on.rotate) || (raw === "pinch" && !on.select) || (raw === "fist" && !on.pause)) raw = "neutral";
    this.wasPinching = raw === "pinch";

    // Debounce: switch gestures only after a few consistent frames.
    if (raw === this.candidate) this.candidateFrames++;
    else {
      this.candidate = raw;
      this.candidateFrames = 1;
    }
    if (this.candidateFrames >= STABLE_FRAMES && this.active !== this.candidate) {
      this.active = this.candidate;
      this.anchor = null; // new gesture: don't turn the transition into movement
      this.spread = null;
      if (this.active !== "pinch") this.pinchArmed = true; // releasing the pinch re-arms selection
    }

    // Smoothed cursor (between thumb and index tips).
    const p = reading.pointer;
    this.smooth = this.smooth ? { x: this.smooth.x + (p.x - this.smooth.x) * SMOOTHING, y: this.smooth.y + (p.y - this.smooth.y) * SMOOTHING } : { ...p };
    const palm = reading.palm;

    // Act only while the current frame agrees with the active gesture, so the frames spent
    // switching gestures (e.g. palm → fist) never leak movement into the old one.
    if (raw !== this.active) {
      this.anchor = null;
      this.spread = null;
    } else switch (this.active) {
      case "open_palm": // palm movement rotates the body
      case "pinch": {
        // pinch-and-hold "grabs" the body: same rotation, after the selection below
        if (this.anchor) {
          gestureActions.rotateX += (palm.x - this.anchor.x) * settings.rotateSensitivity * 4;
          gestureActions.rotateY += (palm.y - this.anchor.y) * settings.rotateSensitivity * 3;
        }
        this.anchor = { ...palm };
        break;
      }
      case "two_hands": {
        if (second) {
          const d = Math.hypot(palm.x - second.palm.x, palm.y - second.palm.y);
          // Hands moving apart (d grows) zooms in.
          if (this.spread !== null) gestureActions.zoom -= (d - this.spread) * settings.zoomSensitivity * 2.5;
          this.spread = d;
        }
        break;
      }
      // "fist" = controls paused; "neutral" = cursor only. Neither moves the camera.
    }

    // Selection: once per pinch, after a cooldown, and only after the hand has released.
    if (this.active === "pinch" && this.pinchArmed && now - this.lastSelectAt > SELECT_COOLDOWN_MS) {
      gestureActions.select = { ...this.smooth };
      this.pinchArmed = false;
      this.lastSelectAt = now;
    }

    store.setReading(this.active, { x: +this.smooth.x.toFixed(3), y: +this.smooth.y.toFixed(3) }, hands.length);
  }
}

/** Maps getUserMedia errors to a status and a plain-language message. */
function describeMediaError(err: unknown): [CameraStatus, string] {
  const name = err instanceof Error ? err.name : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return ["denied", "Camera permission was denied."];
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return ["unavailable", "No usable camera was found."];
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return ["in-use", "The camera is in use by another app or browser tab, or blocked by the system."];
    default:
      return ["error", "The camera could not be started."];
  }
}
