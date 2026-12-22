"use client";

import { Users } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { SkeletonText, AccountsOff } from "@/components/ui/feedback";
import { useAccount } from "@/features/progress/account";
import { AccountPanel } from "@/features/progress/ui/AccountPanel";
import { Room } from "./Room";

/** A session opens only for a signed-in member with a profile. */
export function ClassroomGate({ id }: { id: string }) {
  const status = useAccount((s) => s.status);
  const profile = useAccount((s) => s.profile);
  const loaded = useAccount((s) => s.profileLoaded);
  if (status === "signed-in" && loaded && profile) return <Room id={id} />;
  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="mx-auto w-full max-w-[460px] p-8">
        {status === "unavailable" ? (
          <AccountsOff icon={Users} title="Classrooms need accounts" why="A classroom is shared between people, so everyone signs in." />
        ) : status === "loading" || (status === "signed-in" && !loaded) ? (
          <SkeletonText rows={3} />
        ) : (
          <>
            <p className="mb-3 text-[13.5px] text-slate-200">{status === "signed-out" ? "Sign in to open this session." : "Choose the name classmates will see."}</p>
            <AccountPanel />
          </>
        )}
      </main>
    </div>
  );
}
