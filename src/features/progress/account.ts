"use client";

import { create } from "zustand";
import { browserSupabase } from "@/lib/supabase/browser";
import { supabaseConfigured } from "@/lib/supabase/config";
import { attachAccount, detachAccount, forgetAccount } from "./recorder";

/**
 * Who is signed in. Accounts are optional: without them (or when the server has no Supabase
 * project configured) HUMANX keeps progress on this device only, and says so.
 * Sign-in is by email (a link or a 6-digit code). HUMANX never sees or stores a password.
 */
export const AVATARS = ["pulse", "neuron", "helix", "lung", "bone", "cell"] as const;
export type Avatar = (typeof AVATARS)[number];
export type Level = "beginner" | "intermediate" | "advanced";
export const LEVELS: readonly Level[] = ["beginner", "intermediate", "advanced"];

export interface Profile {
  display_name: string;
  avatar: Avatar;
  level: Level;
  created_at: string;
}

export type AccountStatus = "unavailable" | "loading" | "signed-out" | "signed-in";

interface AccountState {
  status: AccountStatus;
  uid: string | null;
  email: string | null;
  /** Null until the student has chosen a name (or while it loads). */
  profile: Profile | null;
  profileLoaded: boolean;
}

export const useAccount = create<AccountState>(() => ({ status: supabaseConfigured ? "loading" : "unavailable", uid: null, email: null, profile: null, profileLoaded: false }));

export const NAME_RULE = /^[\p{L}\p{N} .'_-]{2,32}$/u;
export const validName = (n: string) => NAME_RULE.test(n.trim());

async function loadProfile() {
  const sb = browserSupabase();
  if (!sb) return;
  const { data } = await sb.from("profiles").select("display_name,avatar,level,created_at").maybeSingle();
  useAccount.setState({ profile: (data as Profile | null) ?? null, profileLoaded: true });
}

let started = false;
export function startAccount() {
  if (started || typeof window === "undefined") return;
  started = true;
  const sb = browserSupabase();
  if (!sb) return;
  sb.auth.onAuthStateChange((event, session) => {
    const uid = session?.user.id ?? null;
    const was = useAccount.getState().uid;
    // Other Supabase calls must not run inside this callback, so the work is deferred.
    setTimeout(() => {
      if (uid && uid !== was) {
        useAccount.setState({ status: "signed-in", uid, email: session?.user.email ?? null, profile: null, profileLoaded: false });
        void loadProfile();
        void attachAccount(uid);
      } else if (!uid && (was || useAccount.getState().status === "loading")) {
        if (was) detachAccount();
        useAccount.setState({ status: "signed-out", uid: null, email: null, profile: null, profileLoaded: false });
      }
    }, 0);
    void event;
  });
}

const redirect = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

export async function sendSignInEmail(email: string, next = "/learning"): Promise<string | null> {
  const sb = browserSupabase();
  if (!sb) return "Accounts are not set up on this HUMANX server.";
  const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirect(next), shouldCreateUser: true } });
  if (!error) return null;
  return error.status === 429 ? "Too many sign-in emails. Wait a minute and try again." : "The sign-in email could not be sent. Check the address and try again.";
}

export async function verifyCode(email: string, code: string): Promise<string | null> {
  const sb = browserSupabase();
  if (!sb) return "Accounts are not set up on this HUMANX server.";
  const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
  return error ? "That code didn't work. It may have expired; ask for a new email." : null;
}

export async function signOut() {
  await browserSupabase()?.auth.signOut();
}

export async function saveProfile(p: Pick<Profile, "display_name" | "avatar" | "level">): Promise<string | null> {
  const sb = browserSupabase();
  const uid = useAccount.getState().uid;
  if (!sb || !uid) return "Sign in first.";
  if (!validName(p.display_name)) return "Use 2–32 letters, numbers, spaces or . ' _ -";
  const row = { id: uid, display_name: p.display_name.trim(), avatar: p.avatar, level: p.level };
  const { data, error } = await sb.from("profiles").upsert(row).select("display_name,avatar,level,created_at").single();
  if (error) return "Your profile could not be saved. Try again.";
  useAccount.setState({ profile: data as Profile });
  return null;
}

/** Deletes the account and everything stored with it. Cannot be undone. */
export async function deleteAccount(): Promise<string | null> {
  const sb = browserSupabase();
  const uid = useAccount.getState().uid;
  if (!sb || !uid) return "Sign in first.";
  const { error } = await sb.rpc("delete_my_account");
  if (error) return "Your account could not be deleted. Nothing was removed; try again.";
  forgetAccount(uid);
  await sb.auth.signOut({ scope: "local" });
  useAccount.setState({ status: "signed-out", uid: null, email: null, profile: null, profileLoaded: false });
  return null;
}
