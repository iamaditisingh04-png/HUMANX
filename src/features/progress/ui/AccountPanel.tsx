"use client";

import { useEffect, useState } from "react";
import { Activity, Bone, Brain, CloudOff, Dna, Download, LogOut, Mail, Microscope, RefreshCw, Trash2, Wind, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { SkeletonText } from "@/components/ui/feedback";
import { toast } from "@/components/ui/toast";
import { LEVELS as TUTOR_LEVELS } from "@/features/ai-tutor/types";
import { useLearningStore } from "@/features/learning/learningStore";
import { AVATARS, deleteAccount, saveProfile, sendSignInEmail, signOut, useAccount, validName, verifyCode, type Avatar, type Level } from "../account";
import { claimDeviceHistory, clearDeviceHistory, flush, useProgress } from "../recorder";

export const AVATAR_ICON: Record<Avatar, LucideIcon> = { pulse: Activity, neuron: Brain, helix: Dna, lung: Wind, bone: Bone, cell: Microscope };
const AVATAR_NAME: Record<Avatar, string> = { pulse: "Pulse", neuron: "Neuron", helix: "Helix", lung: "Breath", bone: "Bone", cell: "Cell" };

export function AvatarMark({ avatar, size = 44 }: { avatar: Avatar | null; size?: number }) {
  const Icon = avatar ? AVATAR_ICON[avatar] : Activity;
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center rounded-full border border-accent/30 bg-[radial-gradient(circle_at_35%_30%,rgba(101,214,232,0.22),rgba(8,13,20,0.9)_70%)] text-cyan-100" style={{ width: size, height: size }}>
      <Icon size={size * 0.44} strokeWidth={1.6} />
    </span>
  );
}

const field = "h-9 w-full rounded-control border border-line-strong bg-ink-950 px-3 text-[13.5px] text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none";

function SignIn() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const send = async () => {
    setBusy(true);
    setError(null);
    const err = await sendSignInEmail(email, "/learning");
    setBusy(false);
    if (err) setError(err);
    else setSent(true);
  };
  const verify = async () => {
    setBusy(true);
    setError(null);
    const err = await verifyCode(email, code);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] leading-relaxed text-slate-400">Sign in to keep your progress across devices. HUMANX emails you a link and a code; there is no password.</p>
      {!sent ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) void send();
          }}
        >
          <label className="text-[12.5px] text-slate-300" htmlFor="hx-email">
            Email
          </label>
          <input id="hx-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="you@example.com" />
          <Button type="submit" variant="primary" icon={Mail} busy={busy} disabledReason={valid ? undefined : "Enter your email address"}>
            Email me a sign-in link
          </Button>
        </form>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{6,10}$/.test(code.trim())) void verify();
          }}
        >
          <p className="text-[13px] text-slate-200">Check {email.trim()} for the link. Or type the code from the email:</p>
          <input inputMode="numeric" autoComplete="one-time-code" aria-label="Code from the email" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${field} font-mono tracking-[0.3em]`} placeholder="123456" />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" busy={busy} disabledReason={/^\d{6,10}$/.test(code) ? undefined : "Enter the code from the email"}>
              Sign in
            </Button>
            <Button variant="ghost" onClick={() => setSent(false)}>
              Use another email
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="text-[12.5px] text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}

export function ProfileForm({ onDone }: { onDone?: () => void }) {
  const profile = useAccount((s) => s.profile);
  const [name, setName] = useState(profile?.display_name ?? "");
  const [avatar, setAvatar] = useState<Avatar>(profile?.avatar ?? "pulse");
  const [level, setLevel] = useState<Level>(profile?.level ?? useLearningStore.getState().level);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    const err = await saveProfile({ display_name: name, avatar, level });
    setBusy(false);
    setError(err);
    if (!err) {
      useLearningStore.getState().setLevel(level);
      onDone?.();
    }
  };
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="hx-name" className="text-[12.5px] text-slate-300">
          Name shown to you (and, later, to classmates you join)
        </label>
        <input id="hx-name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} className={field} placeholder="e.g. Sam" autoComplete="nickname" />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-[12.5px] text-slate-300">Symbol</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => (
            <button key={a} type="button" aria-pressed={avatar === a} aria-label={AVATAR_NAME[a]} onClick={() => setAvatar(a)} className={`rounded-full p-0.5 transition ${avatar === a ? "ring-2 ring-accent" : "opacity-60 hover:opacity-100"}`}>
              <AvatarMark avatar={a} size={36} />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-[12.5px] text-slate-300">Learning level (how explanations are pitched)</legend>
        <div className="flex flex-wrap gap-1.5">
          {TUTOR_LEVELS.map((l) => (
            <button key={l.key} type="button" aria-pressed={level === l.key} onClick={() => setLevel(l.key)} className={`rounded-control border px-2.5 py-1.5 text-[12px] ${level === l.key ? "border-accent/50 bg-accent-soft text-cyan-50" : "border-line text-slate-400 hover:text-slate-100"}`}>
              {l.label}
            </button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-[12.5px] text-red-200">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" busy={busy} disabledReason={validName(name) ? undefined : "Use 2–32 letters, numbers or spaces"}>
          Save profile
        </Button>
        {onDone && profile && (
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function SyncLine() {
  const sync = useProgress((s) => s.sync);
  const error = useProgress((s) => s.syncError);
  if (sync === "synced" || sync === "local") return <p className="text-[12px] text-slate-500">{sync === "synced" ? "Saved to your account." : ""}</p>;
  if (sync === "syncing") return <p className="text-[12px] text-slate-500">Saving…</p>;
  return (
    <p className="flex flex-wrap items-center gap-2 text-[12px] text-amber-100/80">
      <CloudOff size={12} aria-hidden /> {error}
      <button type="button" className="inline-flex items-center gap-1 text-slate-300 underline-offset-2 hover:underline" onClick={() => void flush()}>
        <RefreshCw size={11} aria-hidden /> Retry
      </button>
    </p>
  );
}

function Claim() {
  const unclaimed = useProgress((s) => s.unclaimed);
  if (!unclaimed) return null;
  return (
    <div className="rounded-control border border-accent/25 bg-accent-soft/40 p-3">
      <p className="text-[13px] text-slate-100">
        {unclaimed} {unclaimed === 1 ? "activity was" : "activities were"} recorded on this device while you were signed out.
      </p>
      <p className="mt-1 text-[12.5px] text-slate-400">Add them to your account only if they are yours (not someone else using this computer).</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <Button size="sm" variant="primary" onClick={claimDeviceHistory}>
          Add to my account
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            if (await confirmAction({ title: "Remove this device's activity?", body: "The activity recorded here while signed out will be deleted from this browser. Your account is not affected.", confirm: "Remove from this device" })) clearDeviceHistory();
          }}
        >
          Not mine — remove
        </Button>
      </div>
    </div>
  );
}

/** Sign-in, profile and data controls. Honest about where progress is kept in every state. */
export function AccountPanel() {
  const status = useAccount((s) => s.status);
  const profile = useAccount((s) => s.profile);
  const loaded = useAccount((s) => s.profileLoaded);
  const email = useAccount((s) => s.email);
  const [editing, setEditing] = useState(false);

  // The profile's level is the tutor's level too.
  useEffect(() => {
    if (profile) useLearningStore.getState().setLevel(profile.level);
  }, [profile]);

  if (status === "unavailable")
    return (
      <p className="text-[13px] leading-relaxed text-slate-400">
        Progress is saved in this browser only. Accounts are not set up on this HUMANX server, so it cannot follow you to another device.
      </p>
    );
  if (status === "loading" || (status === "signed-in" && !loaded)) return <SkeletonText rows={3} />;
  if (status === "signed-out") return <SignIn />;
  if (!profile || editing) return <ProfileForm onDone={profile ? () => setEditing(false) : undefined} />;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12.5px] text-slate-500">Signed in as {email}</p>
      <SyncLine />
      <Claim />
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" onClick={() => setEditing(true)}>
          Edit profile
        </Button>
        <a href="/api/progress/export" download className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong px-2.5 text-[12px] text-slate-200 transition-colors hover:border-accent/50">
          <Download size={13} aria-hidden /> Download my data
        </a>
        <Button size="sm" variant="ghost" icon={LogOut} onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
      <Button
        size="sm"
        variant="ghost"
        icon={Trash2}
        className="self-start text-red-200/80"
        onClick={async () => {
          const ok = await confirmAction({
            title: "Delete your HUMANX account?",
            body: "Your profile, every recorded activity and answer, and your resume points are deleted from HUMANX's database. This cannot be undone. Download your data first if you want a copy.",
            confirm: "Delete my account",
          });
          if (!ok) return;
          const err = await deleteAccount();
          toast(err ?? "Your account and its data were deleted.", { tone: err ? "error" : undefined });
        }}
      >
        Delete account
      </Button>
    </div>
  );
}
