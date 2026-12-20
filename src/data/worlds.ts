import type { LayerMode, SystemId } from "@/types/anatomy";

/**
 * The seven HUMANX worlds. Status is honest:
 * - "available":   the world's core experience exists and opens from the hub.
 * - "partial":     an early part exists (reached through the Body Explorer); the full world is in development.
 * - "planned":     nothing is built yet; the hub describes it but offers no entry.
 */
export type WorldStatus = "available" | "partial" | "planned";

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
}

export const WORLDS: World[] = [
  {
    id: "body-explorer",
    index: "01",
    title: "Body Explorer",
    description: "Explore the human body, organs and anatomical systems.",
    today: "Interactive 3D atlas: systems, layers, structure inspector, guided tour and live NIH references.",
    status: "available",
    accent: "#65d6e8",
    entry: { label: "Enter the explorer", href: "/explorer" },
    secondary: { label: "Guided journey", href: "/tour" },
    preview: {},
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
  },
  {
    id: "dissection-lab",
    index: "03",
    title: "Dissection Lab",
    description: "Take the body apart layer by layer, pull it into an exploded view, cut true cross-sections and follow guided dissections.",
    today: "Works with the 45 structures in the model: skin, biceps and quadriceps, skeleton, brain, heart, aorta and the main organs. Five guided dissections and a quiz. Fascia, nerves and most muscles are not modelled.",
    status: "available",
    accent: "#d9c9a8",
    entry: { label: "Enter the Dissection Lab", href: "/dissection" },
    secondary: { label: "Layer view in the explorer", href: "/explorer?layer=dissected" },
    preview: { layer: "dissected" },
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
  },
  {
    id: "intelligence",
    index: "05",
    title: "HUMANX Intelligence",
    description: "Access the AI Anatomy Tutor and guided learning experiences.",
    today: "Tutor with beginner and advanced answers. Runs in a labelled demo mode until an AI key is configured.",
    status: "available",
    accent: "#9386d8",
    entry: { label: "Open the tutor", href: "/explorer?tutor=1" },
    secondary: { label: "Medical library", href: "/library" },
    preview: { highlight: ["brain", "spinal_cord"] },
  },
  {
    id: "challenge-arena",
    index: "06",
    title: "Challenge Arena",
    description: "Practice anatomical identification, quizzes and educational challenges.",
    today: "Planned as its own world. Quizzes already run inside the Dissection Lab and the Pathology Lab.",
    status: "planned",
    accent: "#e0b46c",
    preview: { system: "skeletal" },
  },
  {
    id: "immersive",
    index: "07",
    title: "Immersive Mode",
    description: "Explore gesture-based interaction, AR and spatial experiences.",
    today: "Webcam hand-gesture control works today in the explorer. AR and spatial modes are planned.",
    status: "partial",
    accent: "#7fd6c0",
    entry: { label: "Try hand gestures", href: "/explorer?gestures=1" },
    preview: { layer: "skin" },
  },
];

export const STATUS_LABEL: Record<WorldStatus, string> = {
  available: "Available",
  partial: "In development",
  planned: "Planned",
};
