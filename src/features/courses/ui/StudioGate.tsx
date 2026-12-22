"use client";

import { GraduationCap } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { EmptyState, ErrorNotice, SkeletonText, AccountsOff } from "@/components/ui/feedback";
import { useAccount } from "@/features/progress/account";
import { AccountPanel } from "@/features/progress/ui/AccountPanel";
import { useJson, type StaffRole } from "../client";

/**
 * Faculty Studio is shown only to people the database lists as staff. This gate is for the interface only:
 * every studio request is checked again on the server and by Row Level Security.
 */
export function StudioGate({ children }: { children: (roles: StaffRole[]) => React.ReactNode }) {
  const status = useAccount((s) => s.status);
  const profile = useAccount((s) => s.profile);
  const loaded = useAccount((s) => s.profileLoaded);
  const ready = status === "signed-in" && loaded && !!profile;
  const me = useJson<{ roles: StaffRole[] }>(ready ? "/api/studio/me" : null);

  if (ready && me.data?.roles.length) return <>{children(me.data.roles)}</>;
  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[560px] px-4 py-12">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/60">Faculty Studio</p>
          <h1 className="mt-1 mb-6 font-display text-[30px] leading-tight text-medical">Build courses from the 3D body</h1>
          {status === "unavailable" ? (
            <AccountsOff icon={GraduationCap} title="The studio needs accounts" why="Courses belong to signed-in faculty members." />
          ) : status === "loading" || (status === "signed-in" && !loaded) || (ready && !me.data && !me.error) ? (
            <SkeletonText rows={3} />
          ) : !ready ? (
            <>
              <p className="mb-3 text-[13.5px] text-slate-200">{status === "signed-out" ? "Sign in with your faculty account." : "Choose the name students will see."}</p>
              <AccountPanel />
            </>
          ) : me.error ? (
            <ErrorNotice what={me.error} fix="Check your connection and try again." onRetry={() => void me.reload()} />
          ) : (
            <EmptyState icon={GraduationCap} title="This account is not faculty">
              Faculty access is given by your institution&apos;s HUMANX administrator. Ask them to add the email you signed in with. Students can find published courses under Courses.
            </EmptyState>
          )}
        </div>
      </main>
    </div>
  );
}
