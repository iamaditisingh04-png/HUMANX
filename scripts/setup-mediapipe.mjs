// Self-hosts MediaPipe Hand Landmarker assets under public/mediapipe (no CDN at runtime).
// - WASM runtime: copied from the installed @mediapipe/tasks-vision package (Apache-2.0).
// - Model: official hand_landmarker.task (float16) from Google's MediaPipe model storage (Apache-2.0).
import { copyFile, mkdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

const OUT = "public/mediapipe";
const WASM_SRC = "node_modules/@mediapipe/tasks-vision/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

await mkdir(join(OUT, "wasm"), { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  await copyFile(join(WASM_SRC, f), join(OUT, "wasm", f));
  console.log("copied", f);
}

const modelPath = join(OUT, "hand_landmarker.task");
const exists = await stat(modelPath).then((s) => s.size > 1_000_000, () => false);
if (exists) {
  console.log("model present", modelPath);
} else {
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`model download failed: ${res.status}`);
  await writeFile(modelPath, Buffer.from(await res.arrayBuffer()));
  console.log("downloaded", modelPath);
}
