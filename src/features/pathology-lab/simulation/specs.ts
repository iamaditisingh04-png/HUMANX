import type { SimulationId } from "@/data/pathology";
import { veinOffset } from "./models";

/** A labelled point in a mechanism scene. `at` is in the scene's own coordinates. */
export interface Annotation {
  id: string;
  label: string;
  at: [number, number, number];
  /** For a part that moves as the condition develops: its offset from `at`. */
  drift?: (stage: number) => [number, number];
  /** The part only exists from this stage on. */
  from?: number;
  healthy: string;
  affected: string;
}

export interface SimulationSpec {
  title: string;
  /** What the drawing represents, read out to screen readers and shown under the view. */
  describes: string;
  /** Width and height of one drawing, for camera framing, and how two are placed side by side. */
  size: [number, number];
  compare: "row" | "column";
  simplified: string;
  annotations: Annotation[];
}

export const SPECS: Record<SimulationId, SimulationSpec> = {
  artery: {
    title: "Inside an artery",
    describes: "An artery cut lengthwise, with blood cells moving from left to right.",
    size: [6.2, 2.9],
    compare: "column",
    simplified: "One short, straight segment. Real plaque is irregular and develops over many years.",
    annotations: [
      { id: "lumen", label: "Channel (lumen)", at: [-1.9, 0.1, 0.1], healthy: "Wide and smooth, so blood passes easily.", affected: "Narrower where plaque bulges in, so less blood gets through." },
      { id: "plaque", label: "Plaque", at: [0, -0.72, 0.1], from: 0.08, healthy: "No plaque in the healthy drawing.", affected: "A build-up of fat, cholesterol, calcium and cells inside the artery wall." },
      { id: "wall", label: "Artery wall", at: [1.9, 1.16, 0.1], healthy: "Elastic and muscular: it stretches with each heartbeat.", affected: "Plaque grows within the wall, which thickens and hardens." },
      { id: "clot", label: "Blood clot", at: [0.35, 0.62, 0.15], from: 0.94, healthy: "No clot in the healthy drawing.", affected: "When plaque breaks open, a clot can form on it and block the artery." },
    ],
  },
  airway: {
    title: "Inside an airway",
    describes: "A small airway cut lengthwise, with air moving in and out.",
    size: [6.2, 3.1],
    compare: "column",
    simplified: "One tube of even width. In asthma the narrowing varies between airways and over time.",
    annotations: [
      { id: "air", label: "Air passage", at: [-1.9, 0, 0.1], healthy: "Open, so air moves with little effort.", affected: "Narrow, so breathing out is harder and may cause a wheeze." },
      { id: "lining", label: "Airway lining", at: [0.1, -0.86, 0.1], healthy: "Thin and calm.", affected: "Inflamed and swollen, taking up space inside the tube." },
      { id: "muscle", label: "Smooth muscle", at: [1.8, 1.14, 0.1], healthy: "Relaxed around the airway.", affected: "Tightened, squeezing the airway (bronchoconstriction)." },
      { id: "mucus", label: "Mucus", at: [-0.5, -0.36, 0.1], from: 0.82, healthy: "Only a thin protective layer, not drawn.", affected: "Extra mucus collects in the narrow passage." },
    ],
  },
  alveoli: {
    title: "Air sacs and a capillary",
    describes: "Seven air sacs cut open, beside a small blood vessel. Dots are oxygen passing into the blood.",
    size: [4.2, 4.4],
    compare: "row",
    simplified: "Seven enlarged sacs and one capillary stand in for a lung region. Sacs really sit in a dense mesh of capillaries.",
    annotations: [
      { id: "sac", label: "Air sac (alveolus)", at: [0.95, 1.2, 0.4], healthy: "Filled with air.", affected: "Some sacs stay open and keep working." },
      { id: "fluid", label: "Fluid and pus", at: [-0.75, -0.25, 0.5], from: 0.4, healthy: "No fluid in the healthy drawing.", affected: "Fluid, germs and immune cells fill the sac, leaving no room for air." },
      { id: "wall", label: "Sac wall", at: [-1.3, 0.72, 0.3], healthy: "Very thin, so oxygen crosses easily.", affected: "Inflamed as the immune system responds to the infection." },
      { id: "capillary", label: "Capillary", at: [0.45, -1.35, 0.3], healthy: "Blood turns brighter as it picks up oxygen.", affected: "Blood passing filled sacs picks up less oxygen." },
    ],
  },
  lobule: {
    title: "Liver lobules",
    describes: "Seven liver lobules seen from above, with blood moving from their edges to the vein in the centre.",
    size: [5.6, 5.2],
    compare: "row",
    simplified: "Perfect hexagons are a textbook simplification. Nodules in cirrhosis vary widely in size.",
    annotations: [
      { id: "cells", label: "Liver cells", at: [-0.35, -0.4, 0.3], healthy: "Arranged in plates that fan out from the centre.", affected: "Surviving cells form rounded nodules and lose the regular pattern." },
      { id: "vein", label: "Central vein", at: [0, 0, 0.3], drift: (s) => veinOffset(0, s), healthy: "Drains blood that has passed through the lobule.", affected: "Often displaced inside a nodule, and harder for blood to reach." },
      { id: "scar", label: "Scar tissue", at: [0, 1.55, 0.2], from: 0.2, healthy: "Only thin boundaries between lobules.", affected: "Bands of fibrous tissue replace liver cells and obstruct blood flow." },
      { id: "portal", label: "Portal vessels", at: [0, -1, 0.25], healthy: "Bring blood to the corners of each lobule.", affected: "Pressure rises here when blood cannot pass easily (portal hypertension)." },
    ],
  },
  stone: {
    title: "Renal pelvis and ureter",
    describes: "The urine-collecting part of a kidney leading down into the ureter, cut lengthwise.",
    size: [4.2, 6.2],
    compare: "row",
    simplified: "The ureter is drawn short and straight, and the kidney's inner branches are left out.",
    // This scene is turned to run downwards: first value = distance down the tube.
    annotations: [
      { id: "pelvis", label: "Renal pelvis", at: [-1.75, 0.45, 0.1], healthy: "Collects urine from the kidney.", affected: "Stretches when urine cannot drain." },
      { id: "crystals", label: "Crystals", at: [-1.2, -0.35, 0.1], from: 0.08, healthy: "Minerals stay dissolved in the urine.", affected: "High mineral levels or too little urine let crystals form and grow." },
      { id: "stone", label: "Kidney stone", at: [1.2, 0.1, 0.2], from: 0.8, healthy: "No stone in the healthy drawing.", affected: "Lodged in the narrow ureter, holding urine back and causing pain." },
      { id: "ureter", label: "Ureter", at: [2.3, -0.3, 0.1], healthy: "A narrow tube that carries urine to the bladder.", affected: "Little urine passes below the blockage." },
    ],
  },
};
