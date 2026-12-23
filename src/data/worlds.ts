import { supabaseConfigured } from "@/lib/supabase/config";
import type { LayerMode, SystemId } from "@/types/anatomy";

/**
 * The HUMANX worlds, and the one place that says which pages belong to which world (the top bar, the
 * tutor's context and back links all read it). Status is honest:
 * - "available":   the world's core experience exists and opens from the hub.
 * - "setup":       built, but it needs accounts, and accounts are not configured on this server.
 * - "partial":     an early part exists (reached through the Body Explorer); the full world is in development.
 * - "planned":     nothing is built yet; the hub describes it but offers no entry.
 */
export type WorldStatus = "available" | "setup" | "partial" | "planned";

export interface WorldLink {
  label: string;
  href: string;
}

export interface World {
  id: string;
  index: string;
  title: string;
  description: string;
  /** What the user can actually do today (or, for planned worlds, what is intended). */
  today: string;
  status: WorldStatus;
  /** Signature colour, drawn from the HUMANX palette. */
  accent: string;
  /** Primary entry; absent for planned worlds. */
  entry?: WorldLink;
  secondary?: WorldLink;
  /** How the central model previews this world on hover. */
  preview: { highlight?: string[]; system?: SystemId; layer?: LayerMode };
  /** Every page that belongs to the world (prefixes: "/courses" covers "/courses/abc"). */
  routes: string[];
}

/** Built worlds that only work with accounts. */
const accounts = (): WorldStatus => (supabaseConfigured ? "available" : "setup");

export const WORLDS: World[] = [
  {
    id: "body-explorer",
    index: "01",
    title: "Body Explorer",
    description: "Explore the human body, organs and anatomical systems.",
    today: "Interactive 3D atlas: systems, layers, structure inspector, guided tour and live NIH references, on a female or a male body.",
    status: "available",
    accent: "#65d6e8",
    entry: { label: "Enter the explorer", href: "/explorer" },
    secondary: { label: "Guided journey", href: "/tour" },
    preview: {},
    routes: ["/explorer", "/tour", "/compare"],
  },
  {
    id: "living-human",
    index: "02",
    title: "Living Human",
    description: "Watch the body work: heartbeat, circulation, breathing, neural signals and muscle activation, as labelled educational simulations.",
    today: "Five simulations on the real model, with adjustable rates, pause and reset, and beginner/advanced lessons. Simplified models, not patient data.",
    status: "available",
    accent: "#d48a86",
    entry: { label: "Enter Living Human", href: "/living" },
    preview: { highlight: ["heart", "aorta", "lung_left", "lung_right"] },
    routes: ["/living"],
  },
  {
    id: "dissection-lab",
    index: "03",
    title: "Dissection Lab",
    description: "Take the body apart layer by layer, pull it into an exploded view, cut true cross-sections and follow guided dissections.",
    today: "Works with a female or a male body: skin, biceps and quadriceps, skeleton, brain, heart, aorta, the main organs and the reproductive organs. Seven guided dissections and a quiz. Fascia, nerves and most muscles are not modelled.",
    status: "available",
    accent: "#d9c9a8",
    entry: { label: "Enter the Dissection Lab", href: "/dissection" },
    secondary: { label: "Layer view in the explorer", href: "/explorer?layer=dissected" },
    preview: { layer: "dissected" },
    routes: ["/dissection"],
  },
  {
    id: "pathology-lab",
    index: "04",
    title: "Pathology Lab",
    description: "Follow how a disease develops, see which structures it affects and compare healthy with changed tissue.",
    today: "Sixteen conditions with sourced explanations, five simplified mechanism simulations, guided tours, an investigation mode and challenges. The 3D body shows normal anatomy; no disease-specific scans or models are included.",
    status: "available",
    accent: "#e79a94",
    entry: { label: "Enter the lab", href: "/diseases" },
    preview: { highlight: ["liver", "lung_left", "lung_right", "stomach"] },
    routes: ["/diseases"],
  },
  {
    id: "intelligence",
    index: "05",
    title: "HUMANX Intelligence",
    description: "Ask questions, take tours and quizzes, and keep your own notes and progress.",
    today: "Answers at three levels, guided 3D tours, quizzes, notes and progress. Runs in a labelled demo mode until an AI key is configured.",
    status: "available",
    accent: "#9386d8",
    entry: { label: "Start learning", href: "/intelligence" },
    secondary: { label: "Medical library", href: "/library" },
    preview: { highlight: ["brain", "spinal_cord"] },
    routes: ["/intelligence", "/library"],
  },
  {
    id: "challenge-arena",
    index: "06",
    title: "Challenge Arena",
    description: "Find structures on the 3D body, work through teaching cases and master one system at a time.",
    today: "Six challenge modes with sourced questions on eleven body systems, three levels, XP and achievements, plus practice rounds on one structure opened from any world. Answers count towards My learning. No leaderboard.",
    status: "available",
    accent: "#e0b46c",
    entry: { label: "Enter the arena", href: "/arena" },
    preview: { system: "skeletal" },
    routes: ["/arena"],
  },
  {
    id: "immersive",
    index: "07",
    title: "Immersive Mode",
    description: "Explore gesture-based interaction, AR and spatial experiences.",
    today: "A full-screen spatial body to travel through with mouse, touch, keyboard or optional hand gestures: guided journeys inside the body, side-by-side comparison and spatial checks. AR is offered only on devices that support it.",
    status: "available",
    accent: "#7fd6c0",
    entry: { label: "Enter immersive mode", href: "/immersive" },
    preview: { layer: "skin" },
    routes: ["/immersive"],
  },
  {
    id: "research-lab",
    index: "08",
    title: "Research Lab",
    description: "Search published biomedical research, read it beside the 3D body and question the evidence.",
    today: "Live search of Europe PMC, PubMed and NCBI Bookshelf, an evidence panel, open-access full text, comparison and a personal library. The AI assistant needs an AI key on the server.",
    status: "available",
    accent: "#8fb8e8",
    entry: { label: "Enter the Research Lab", href: "/research" },
    preview: { highlight: ["heart", "brain"] },
    routes: ["/research"],
  },
  {
    id: "classroom",
    index: "09",
    title: "Virtual Classroom",
    description: "Learn anatomy together: one presenter guides the shared 3D body while everyone follows and answers live checks.",
    today: supabaseConfigured
      ? "Rooms with a join code, a shared 3D view, live Arena checks and a recap. Needs every participant to be signed in."
      : "Built, but it needs accounts, which are not set up on this HUMANX server yet.",
    status: accounts(),
    accent: "#9fd08a",
    entry: { label: "Open the classroom", href: "/classroom" },
    preview: { highlight: ["skull", "brain"] },
    routes: ["/classroom"],
  },
  {
    id: "courses",
    index: "10",
    title: "Courses & Faculty Studio",
    description: "Courses built by educators from HUMANX's own worlds, with knowledge checks, reading lists and assignments.",
    today: supabaseConfigured
      ? "Faculty build and publish courses in the studio; students enrol and follow them. Progress is stored in their account."
      : "Built, but it needs accounts, which are not set up on this HUMANX server yet.",
    status: accounts(),
    accent: "#e6a3c6",
    entry: { label: "Browse courses", href: "/courses" },
    secondary: { label: "Faculty Studio", href: "/studio" },
    preview: { highlight: ["heart", "lung_left", "lung_right"] },
    routes: ["/courses", "/studio"],
  },
];

/** The world a page belongs to, if any. */
export function worldOfRoute(pathname: string): World | null {
  return WORLDS.find((w) => w.routes.some((r) => pathname === r || pathname.startsWith(`${r}/`))) ?? null;
}

export const STATUS_LABEL: Record<WorldStatus, string> = {
  available: "Available",
  setup: "Needs accounts",
  partial: "In development",
  planned: "Planned",
};
