import type { StateStorage } from "zustand/middleware";

/**
 * localStorage that never throws. Storage can be blocked or full; `onFail` then runs once so the
 * interface can say that work will not be kept, instead of silently losing it.
 */
export function safeStorage(onFail?: () => void): StateStorage {
  let told = false;
  return {
    getItem: (k) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    setItem: (k, v) => {
      try {
        localStorage.setItem(k, v);
        told = false;
      } catch {
        if (!told) onFail?.();
        told = true;
      }
    },
    removeItem: (k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // Nothing was stored.
      }
    },
  };
}

export const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
