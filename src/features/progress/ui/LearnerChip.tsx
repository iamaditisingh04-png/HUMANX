"use client";

import Link from "next/link";
import { useAccount } from "../account";
import { AvatarMark } from "./AccountPanel";

/** The way to "My learning" from every world: the student's symbol when signed in. */
export function LearnerChip({ active }: { active: boolean }) {
  const profile = useAccount((s) => s.profile);
  return (
    <Link
      href="/learning"
      aria-current={active ? "page" : undefined}
      title="My learning"
      className={`flex h-7 items-center gap-1.5 rounded-control border pl-0.5 pr-2 text-[12px] transition-colors ${active ? "border-accent/50 text-cyan-50" : "border-line text-slate-400 hover:border-line-strong hover:text-slate-100"}`}
    >
      <AvatarMark avatar={profile?.avatar ?? null} size={22} />
      <span className="hidden 2xl:inline">{profile ? profile.display_name : "My learning"}</span>
    </Link>
  );
}
