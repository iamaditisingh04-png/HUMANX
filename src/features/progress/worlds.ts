import type { World } from "./events";

const BY_PATH: Record<string, World> = {
  "/": "hub",
  "/explorer": "explorer",
  "/tour": "journey",
  "/living": "living",
  "/dissection": "dissection",
  "/diseases": "pathology",
  "/arena": "arena",
  "/intelligence": "intelligence",
  "/immersive": "immersive",
  "/learning": "learning",
  "/library": "library",
};
/** The world a page belongs to, for recording where something was done. */
export const worldOfPath = (path: string): World =>
  BY_PATH[path] ?? (path.startsWith("/courses") || path.startsWith("/studio") ? "course" : path === "/research" || path.startsWith("/research/") ? "research" : "explorer");
