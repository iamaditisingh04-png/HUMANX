"use client";

import { useCallback, useEffect, useState } from "react";

/** One JSON request. Refusals come back as a message written for the person using HUMANX. */
export async function call<T = Record<string, unknown>>(url: string, init?: { method?: string; body?: unknown }): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? "GET",
      cache: "no-store",
      headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data: data as T } : { ok: false, error: data.error ?? "That didn't work.", status: res.status, data };
  } catch {
    return { ok: false, error: "You're offline. Try again when you reconnect.", status: 0, data: {} };
  }
}

/** GET with loading, error and reload. */
export function useJson<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState(0);
  const load = useCallback(async () => {
    if (!url) return;
    setError(null);
    const r = await call<T>(url);
    if (r.ok) setData(r.data);
    else {
      setError(r.error);
      setStatus(r.status);
    }
  }, [url]);
  useEffect(() => {
    void load();
  }, [load]);
  return { data, error, status, reload: load, setData };
}

export interface StaffRole {
  institution: string;
  role: "faculty" | "admin";
  name: string;
}
