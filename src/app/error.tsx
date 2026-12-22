"use client";

import { RecoveryScreen } from "@/components/layout/RecoveryScreen";

/** Any page that fails while rendering: say so plainly, offer to try again, keep a way home. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? ((error as Error & { digest?: string }).digest ?? null) : null;
  return (
    <RecoveryScreen
      kicker="Something went wrong"
      title="This page stopped working"
      body="Your progress is saved. Try again; if it keeps happening, go back to the World Hub and reopen the world. A slow connection or a failed 3D load are the usual causes."
      detail={digest}
      action={
        <button type="button" onClick={() => retry()} className="inline-flex h-10 items-center rounded-control bg-accent px-4 text-[13px] font-medium text-[#06141a] hover:brightness-110">
          Try again
        </button>
      }
    />
  );
}
