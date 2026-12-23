export type SystemId =
  | "skeletal"
  | "muscular"
  | "nervous"
  | "cardiovascular"
  | "respiratory"
  | "digestive"
  | "urinary"
  | "reproductive"
  | "endocrine"
  | "lymphatic"
  | "integumentary";

export interface AnatomicalSystem {
  id: SystemId;
  name: string;
  /** UI accent colour for chips / list markers. */
  color: string;
  summary: string;
  keyStructures: string[];
}

export interface OrganInfo {
  /** Must equal the mesh/node name inside the GLB model. */
  id: string;
  name: string;
  system: SystemId;
  location: string;
  functions: string[];
  description: string;
  /** Anatomical classification, e.g. "Long bone", "Solid organ". */
  kind: StructureKind;
  region: BodyRegion;
  /** Ids of anatomically or functionally related structures. */
  related: string[];
}

export type StructureKind =
  | "Bone"
  | "Bone group"
  | "Skeletal muscle"
  | "Solid organ"
  | "Hollow organ"
  | "Gland"
  | "Blood vessel"
  | "Airway"
  | "Nervous tissue"
  | "Dental structures"
  | "Integument"
  | "Gonad"
  | "Duct"
  | "Muscular canal"
  | "Supporting structures"
  | "Accessory organ"
  | "External organ"
  | "Organ part";

export type BodyRegion = "Head" | "Neck" | "Thorax" | "Abdomen" | "Pelvis" | "Upper limb" | "Lower limb" | "Trunk" | "Whole body";

/** Educational disease summary linked to affected structures (not diagnostic advice). */
export interface DiseaseInfo {
  id: string;
  name: string;
  affectedOrganIds: string[];
  category: "Cardiovascular" | "Respiratory" | "Neurological" | "Endocrine" | "Digestive" | "Renal & urinary" | "Musculoskeletal" | "Dermatological" | "Haematological" | "Dental" | "Oncological";
  summary: string;
}

export type CameraCommand =
  | { type: "reset" }
  | { type: "zoom"; factor: number }
  | { type: "view"; view: "front" | "back" | "left" | "right" }
  | { type: "focus"; organId: string }
  /** Orbit around the current target by an azimuth / elevation step (radians). */
  | { type: "orbit"; azimuth: number; elevation?: number }
  /** Frame several structures together; `direction` = camera offset from their centre (default: current). */
  | { type: "frame"; organIds: string[]; direction?: [number, number, number]; zoom?: number; lift?: number };

/** Viewing layers: full skin, translucent skin, skin removed, bones only. */
export type LayerMode = "skin" | "translucent" | "dissected" | "skeletal";

/** Anatomical variant of a body model. */
export type AnatomyVariant = "male" | "female";

/** What a model file contains, measured from the file itself. Boxes are in metres, soles at y = 0. */
export interface ModelManifest {
  model: string;
  bytes: number;
  sha256: string;
  /** Structures no other body has. */
  only: string[];
  structures: Record<string, { system: SystemId; source: string; vertices: number; triangles: number; min: number[]; max: number[]; explode: number[] }>;
}
