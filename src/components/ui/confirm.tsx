"use client";

import { useEffect, useRef } from "react";
import { create } from "zustand";
import { Button } from "./Button";

interface Request {
  title: string;
  body: string;
  /** Names the action, e.g. "Clear progress" (never just "OK"). */
  confirm: string;
  cancel?: string;
  /** "go" for moving on; the default "danger" is for losing or deleting something. */
  tone?: "danger" | "go";
  resolve: (ok: boolean) => void;
}
const useConfirm = create<{ request: Request | null }>(() => ({ request: null }));

/** Ask before losing meaningful work: `if (await confirmAction({...})) …` */
export function confirmAction(req: Omit<Request, "resolve">): Promise<boolean> {
  return new Promise((resolve) => useConfirm.setState({ request: { ...req, resolve } }));
}

export function ConfirmHost() {
  const request = useConfirm((s) => s.request);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (request && !ref.current?.open) ref.current?.showModal();
  }, [request]);
  const answer = (ok: boolean) => {
    ref.current?.close();
    request?.resolve(ok);
    useConfirm.setState({ request: null });
  };
  return (
    <dialog
      ref={ref}
      aria-labelledby="hx-confirm-title"
      aria-describedby="hx-confirm-body"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        answer(false);
      }}
      onClick={(e) => {
        if (e.target === ref.current) answer(false);
      }}
      className="hx-dialog w-[min(420px,calc(100vw-32px))] p-0"
    >
      {request && (
        <div className="p-5">
          <h2 id="hx-confirm-title" className="font-display text-[18px] text-medical">
            {request.title}
          </h2>
          <p id="hx-confirm-body" className="mt-2 text-[13.5px] leading-relaxed text-slate-300">
            {request.body}
          </p>
          {/* The safe choice comes first and takes focus; the destructive one sits apart. */}
          <div className="mt-5 flex items-center justify-between gap-3">
            <Button onClick={() => answer(false)}>{request.cancel ?? "Keep it"}</Button>
            <Button variant={request.tone === "go" ? "primary" : "danger"} onClick={() => answer(true)}>
              {request.confirm}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
