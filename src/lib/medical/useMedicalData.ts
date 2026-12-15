"use client";

import { useEffect, useState } from "react";
import type { MedicalApiError, MedicalApiResult } from "./types";

export type MedicalDataState<T> =
  | { status: "idle" | "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; data: MedicalApiResult<T> };

/**
 * Session cache: one request per URL per page load (the server and HTTP layers cache longer).
 * Failed requests are evicted so Retry hits the network again.
 */
const cache = new Map<string, Promise<MedicalApiResult<unknown>>>();

async function load<T>(url: string): Promise<MedicalApiResult<T>> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then(async (res) => {
      const body = (await res.json().catch(() => null)) as MedicalApiResult<unknown> | MedicalApiError | null;
      if (!res.ok || !body || "error" in body) throw new Error(body && "error" in body ? body.error : `Request failed (${res.status})`);
      return body;
    });
    cache.set(url, p);
    p.catch(() => cache.delete(url));
  }
  return p as Promise<MedicalApiResult<T>>;
}

/** Fetches `url` (debounced so quickly browsing structures doesn't fire a request per click). */
export function useMedicalData<T>(url: string | null, debounceMs = 300) {
  const [state, setState] = useState<MedicalDataState<T>>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url) {
      setState({ status: "idle" });
      return;
    }
    let active = true;
    setState({ status: "loading" });
    const timer = setTimeout(
      () => {
        load<T>(url).then(
          (data) => active && setState({ status: "ready", data }),
          (err: Error) => active && setState({ status: "error", error: err.message }),
        );
      },
      cache.has(url) ? 0 : debounceMs,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [url, attempt, debounceMs]);

  return { state, retry: () => setAttempt((n) => n + 1) };
}
