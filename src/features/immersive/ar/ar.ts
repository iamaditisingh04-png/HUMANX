"use client";

import { create } from "zustand";

/** Why AR is or isn't offered. Only "supported" shows the entry point. */
export type ArSupport = "checking" | "supported" | "insecure" | "no-webxr" | "no-ar";

export const AR_REASON: Record<Exclude<ArSupport, "supported" | "checking">, string> = {
  insecure: "AR needs a secure (https) connection, so it is not offered on this address.",
  "no-webxr": "This browser has no WebXR, so AR is not offered. Chrome on an ARCore-capable Android phone supports it.",
  "no-ar": "This browser supports WebXR but not augmented reality on this device.",
};

/** The parts of WebXR used here, typed loosely so no global types are needed. */
export interface XrSessionLike extends EventTarget {
  end(): Promise<void>;
}
interface XrSystemLike {
  isSessionSupported(mode: string): Promise<boolean>;
  requestSession(mode: string, init?: Record<string, unknown>): Promise<XrSessionLike>;
}
const xrOf = () => (navigator as Navigator & { xr?: XrSystemLike }).xr;

export async function detectAr(): Promise<ArSupport> {
  if (!window.isSecureContext) return "insecure";
  const xr = xrOf();
  if (!xr) return "no-webxr";
  try {
    return (await xr.isSessionSupported("immersive-ar")) ? "supported" : "no-ar";
  } catch {
    return "no-ar";
  }
}

interface ArState {
  support: ArSupport;
  /** The running session, handed to the 3D renderer. */
  session: XrSessionLike | null;
  error: string | null;
  scale: number;
  turn: number;
}
export const useArStore = create<ArState>(() => ({ support: "checking", session: null, error: null, scale: 0.35, turn: 0 }));

/** Must run inside the click that asked for it: browsers only start XR on a user action. */
export async function startAr(overlay: HTMLElement | null) {
  const xr = xrOf();
  if (!xr) return;
  try {
    const session = await xr.requestSession("immersive-ar", {
      optionalFeatures: ["local-floor", ...(overlay ? ["dom-overlay"] : [])],
      ...(overlay ? { domOverlay: { root: overlay } } : {}),
    });
    session.addEventListener("end", () => useArStore.setState({ session: null, scale: 0.35, turn: 0 }), { once: true });
    useArStore.setState({ session, error: null });
  } catch (e) {
    useArStore.setState({ error: e instanceof Error ? e.message : "The AR session could not start." });
  }
}

export const endAr = () => void useArStore.getState().session?.end().catch(() => {});
