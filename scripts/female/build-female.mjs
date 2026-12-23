// Builds the adult female model from three CC BY 4.0 sources (see ASSETS.md).
//   node scripts/female/build-female.mjs <sources dir> <out.glb> [preview dir]
// 1. HRA united female v1.10 (Visible Human female): skin, breasts, reproductive and internal organs.
// 2. BoneHub Visible Human female: every bone, from the CT of the same woman.
// 3. BodyParts3D 4.0 (male-derived): stomach, oesophagus, biceps and quadriceps, fitted to this body.
// Bones keep their shape. The CT was taken lying down, so limbs are turned at their joints to match
// the standing skin surface. No structure is invented: whatever a source lacks is left out.
import fs from "node:fs";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, quantize } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import * as THREE from "three";
import { bestTurn, boxOf, breach, depthField, descend, merge, orient, preview, readObj, readStl, sample, shareInside, simplify, smoothNormals, tipsOf, transform, voxels, weld } from "./mesh.mjs";

const [src, outPath, previewDir] = process.argv.slice(2);
const V = (...a) => new THREE.Vector3(...a);
const M4 = () => new THREE.Matrix4();
const parts = {};
const meta = {};
const put = (id, system, source, mesh, triangles, error = 0.0008) => {
  parts[id] = simplify(id === "skin" || id === "brain" ? weld(mesh) : orient(weld(mesh)).mesh, Math.round(triangles * 0.6), error);
  meta[id] = { system, source };
};

// ---------------------------------------------------------------- HRA organs (metres, +x left, +y up, +z front)
const hraDoc = await new NodeIO().read(`${src}/hra/3d-vh-f-united.glb`);
const hraNodes = new Map(hraDoc.getRoot().listNodes().map((n) => [n.getName(), n]));
function hra(names, skip = /^$/) {
  const out = [];
  for (const name of [names].flat()) {
    const top = hraNodes.get(`VH_F_${name}`) ?? hraNodes.get(name);
    if (!top) throw new Error(`HRA: ${name} not found`);
    const walk = (n) => {
      if (skip.test(n.getName())) return;
      const m = M4().fromArray(n.getWorldMatrix());
      for (const p of n.getMesh()?.listPrimitives() ?? [])
        out.push(transform({ p: Float32Array.from(p.getAttribute("POSITION").getArray()), i: Uint32Array.from(p.getIndices().getArray()) }, m));
      n.listChildren().forEach(walk);
    };
    walk(top);
  }
  return merge(out);
}
const HRA = "HRA united female v1.10";
put("skin", "integumentary", HRA, hra("skin"), 90000);
put("uterus", "reproductive", HRA, hra("uterus", /cervix|cervical/), 24000);
put("cervix", "reproductive", HRA, hra("cervix"), 6000);
put("vagina", "reproductive", HRA, hra("vagina"), 9000);
put("ovary_left", "reproductive", HRA, hra("left_ovary"), 4000);
put("ovary_right", "reproductive", HRA, hra("right_ovary"), 4000);
put("uterine_tube_left", "reproductive", HRA, hra("fallopian_tube_L"), 12000);
put("uterine_tube_right", "reproductive", HRA, hra("fallopian_tube_R"), 12000);
put("uterine_ligaments", "reproductive", HRA, hra("ligaments_of_uterus_and_ovaries", /pouch/), 24000);
put("breast_left", "reproductive", HRA, hra("mammary_gland_L"), 60000, 0.0006);
put("breast_right", "reproductive", HRA, hra("mammary_gland_R"), 60000, 0.0006);
// The atlas brain comes from another person: it is scaled to 91 % about the top of the spinal cord to fit this skull.
const cordTop = V(-0.0105, 0.711, -0.07);
put("brain", "nervous", HRA, transform(hra("Allen_brain"), M4().makeTranslation(cordTop.clone().add(V(-0.003, 0, 0.001))).multiply(M4().makeScale(0.91, 0.91, 0.91)).multiply(M4().makeTranslation(cordTop.clone().negate()))), 160000);
put("spinal_cord", "nervous", HRA, hra("spinal_cord"), 14000);
put("heart", "cardiovascular", HRA, hra(["left_cardiac_atrium", "right_cardiac_atrium", "left_ventricle", "right_ventricle"]), 40000, 0.0005);
put("aorta", "cardiovascular", HRA, hra(["ascending_aorta", "aortic_arch", "descending_aorta_a", "descending_aorta_b"]), 22000, 0.0005);
put("trachea", "respiratory", HRA, hra(["trachea", "tracheal_cartilage", "carina"]), 16000, 0.0005);
put("lung_left", "respiratory", HRA, hra("left_lungs_L"), 24000);
put("lung_right", "respiratory", HRA, hra("lungs_R"), 28000);
put("liver", "digestive", HRA, hra("capsule_of_the_liver"), 26000);
put("pancreas", "digestive", HRA, hra("pancreas"), 24000, 0.0005);
put("small_intestine", "digestive", HRA, hra("small_intestine", /sphincter/), 40000, 0.0005);
put("large_intestine", "digestive", HRA, hra("colon", /valve/), 24000, 0.0005);
// No teeth: the jaws in this CT carry none, and the atlas teeth do not meet them.
put("spleen", "lymphatic", HRA, hra("spleen"), 9000);
put("kidney_left", "urinary", HRA, hra("left_kidney", /medulla|cortex|column|papilla|pyramid/), 14000);
put("kidney_right", "urinary", HRA, hra("right_kidney", /medulla|cortex|column|papilla|pyramid/), 14000);
put("urinary_bladder", "urinary", HRA, hra("urinary_bladder", /orifice|trigone/), 16000);

// ---------------------------------------------------------------- bones (CT millimetres → the HRA frame)
const BONE = "BoneHub Visible Human female (CT)";
// Same woman and same axes; the offset comes from matching the vertebrae of both sources.
const toBody = M4().set(0.001, 0, 0, -0.247, 0, 0, 0.001, -0.865, 0, -0.001, 0, 0.1662, 0, 0, 0, 1);
const bones = (dir, pick = () => true) =>
  fs.readdirSync(`${src}/bonehub/${dir}`).filter(pick).map((f) => ({ name: f.replace(".stl", ""), m: transform(simplify(weld(readStl(`${src}/bonehub/${dir}/${f}`), 0.01), 60000, 0.25), toBody) }));
const all = (list) => merge(list.map((b) => b.m));
put("skull", "skeletal", BONE, all(bones("SKULL")), 90000, 0.0006);
put("vertebral_column", "skeletal", BONE, all(bones("SPINAL_COLUMN", (f) => f.startsWith("VERTEBRA"))), 110000, 0.0006);
put("rib_cage", "skeletal", BONE, all(bones("THORAX")), 90000, 0.0006);

const centroid = (m, keep = () => true) => {
  const c = V();
  let n = 0;
  for (let k = 0; k < m.p.length; k += 3) {
    const v = V(m.p[k], m.p[k + 1], m.p[k + 2]);
    if (keep(v)) { c.add(v); n++; }
  }
  return c.divideScalar(n);
};
/** Rigid move that takes joint `a` to `a2` and turns the direction a→b towards a2→b2. */
const swing = (a, b, a2, b2) =>
  M4().makeTranslation(a2).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), b2.clone().sub(a2).normalize()))).multiply(M4().makeTranslation(a.clone().negate()));
const about = (c, axis, angle) => M4().makeTranslation(c).multiply(M4().makeRotationAxis(axis.clone().normalize(), angle)).multiply(M4().makeTranslation(c.clone().negate()));
const at = (m, v) => v.clone().applyMatrix4(m);
const basis = (f, u) => {
  const z = f.clone().normalize();
  const y = u.clone().addScaledVector(z, -u.dot(z)).normalize();
  return M4().makeBasis(y.clone().cross(z), y, z);
};

// Fitting to the skin: only joint angles change. Every bone keeps its shape and size, and each joint stays put.
const deg = (d) => (d * Math.PI) / 180;
const turnAt = (c, [x, y, z]) => M4().makeTranslation(c).multiply(M4().makeRotationFromEuler(new THREE.Euler(deg(x), deg(y), deg(z)))).multiply(M4().makeTranslation(c.clone().negate()));
const hips = [];
const muscleFrames = {};
for (const side of ["left", "right"]) {
  const U = side.toUpperCase();
  const s = side === "left" ? 1 : -1;
  // --- leg
  const leg = Object.fromEntries(bones(`LOWER_EXTREMITY_${U}`).map((b) => [b.name.split("_")[0], b.m]));
  hips.push(leg.HIP);
  const fb = boxOf(leg.FEMUR);
  const hip = centroid(leg.FEMUR, (v) => v.y > fb.max.y - 0.045 && (s > 0 ? v.x < fb.min.x + 0.045 : v.x > fb.max.x - 0.045));
  const knee = centroid(leg.FEMUR, (v) => v.y < fb.min.y + 0.035);
  const ankle = centroid(leg.TIBIA, (v) => v.y < boxOf(leg.TIBIA).min.y + 0.02);
  // Knee and ankle of the standing body: the HRA knee, and the middle of the skin at the ankle.
  const kneeTo = centroid(hra(`patella_${side[0].toUpperCase()}`)).add(V(0, 0, -0.045));
  const ankleTo = V(s > 0 ? 0.126 : -0.146, -0.72, -0.082);
  const mF = swing(hip, knee, hip, kneeTo);
  const mT = swing(knee, ankle, at(mF, knee), ankleTo);
  put(`femur_${side}`, "skeletal", BONE, transform(leg.FEMUR, mF), 26000, 0.0006);
  // The kneecap travels with the femur; it lies in front of its lower end.
  put(`patella_${side}`, "skeletal", BONE, transform(leg.PATELLA, mF), 6000, 0.0004);
  const footBones = bones(`FOOT_${U}`);
  const foot = all(footBones);
  const heel = centroid(footBones.find((b) => b.name.startsWith("CALCANEUS")).m);
  const talus = centroid(footBones.find((b) => b.name.startsWith("TALUS")).m);
  const toe = centroid(all(footBones.filter((b) => /PHALANGE_FOOT_[23]/.test(b.name))));
  const flat = V(s * 0.12, -0.1, 1);
  const turn = basis(flat, V(0, 1, 0)).multiply(basis(toe.clone().sub(heel), talus.clone().sub(heel)).invert());
  const talusTo = at(mT, ankle).add(V(0, -0.016, 0.004));
  const mFoot = M4().makeTranslation(talusTo).multiply(turn).multiply(M4().makeTranslation(talus.clone().negate()));
  const shank = merge([leg.TIBIA, leg.FIBULA]);
  const legDepth = depthField(parts.skin, new THREE.Box3(V(s > 0 ? 0 : -0.26, -0.82, -0.24), V(s > 0 ? 0.26 : 0, -0.3, 0.16)));
  const kneeAt = at(mF, knee);
  const [shankPts, footPts] = [sample(shank), sample(foot, 900)];
  const legPose = ([a, b, x, y, z, roll]) => {
    const t = turnAt(kneeAt, [a, roll, b]).multiply(mT);
    const ft = turnAt(at(t, ankle), [x, y, z]).multiply(turnAt(kneeAt, [a, 0, b])).multiply(mFoot);
    return [t, ft];
  };
  const legFit = descend((x) => { const [t, ft] = legPose(x); return breach(shankPts, t, legDepth) + breach(footPts, ft, legDepth) + 0.002 * x.reduce((n, v) => n + v * v, 0); }, [0, 0, 0, 0, 0, 0], [6, 6, 15, 20, 15, 15]);
  const [mShank, mFootFit] = legPose(legFit.x);
  put(`tibia_fibula_${side}`, "skeletal", BONE, transform(shank, mShank), 30000, 0.0006);
  put(`foot_bones_${side}`, "skeletal", BONE, transform(foot, mFootFit), 46000, 0.0005);
  console.log(side, "leg fit", legFit.x.map((v) => v.toFixed(1)).join(" "), "cost", legFit.cost.toFixed(2));

  // --- shoulder girdle and arm
  const arm = Object.fromEntries(bones(`UPPER_EXTREMITY_${U}`).map((b) => [b.name.split("_")[0], b.m]));
  const cb = boxOf(arm.CLAVICLE);
  const sc = centroid(arm.CLAVICLE, (v) => (s > 0 ? v.x < cb.min.x + 0.02 : v.x > cb.max.x - 0.02));
  const hb = boxOf(arm.HUMERUS);
  const shoulder = centroid(arm.HUMERUS, (v) => v.y > hb.max.y - 0.042);
  const shaft = centroid(arm.HUMERUS, (v) => v.y > hb.min.y + 0.06 && v.y < hb.min.y + 0.09);
  const down = shaft.clone().sub(shoulder).normalize();
  const elbow = shoulder.clone().addScaledVector(down, 0.27);
  const wristBones = bones(`HAND_${U}`);
  const hand = all(wristBones);
  const wrist = centroid(all(wristBones.filter((b) => /LUNATE|SCAPHOID/.test(b.name))));
  const shoulderTo = V(s > 0 ? 0.15 : -0.162, 0.562, -0.088);
  const wristTo = V(s > 0 ? 0.35 : -0.362, 0.115, -0.044);
  // The arms lay raised by the sides of the table: the girdle turns down about the sternal end of the clavicle.
  const mG = swing(sc, shoulder, sc, shoulderTo);
  const s2 = at(mG, shoulder);
  const upper = shoulder.distanceTo(elbow);
  const lower = elbow.distanceTo(wrist);
  // Elbow: the point both lengths reach, bent slightly backwards as in a relaxed arm.
  const span = s2.distanceTo(wristTo);
  const dir = wristTo.clone().sub(s2).normalize();
  const along = Math.min(span, (upper ** 2 - lower ** 2 + span ** 2) / (2 * span));
  const off = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const bend = V(-s * 0.35, -0.1, -0.9);
  bend.addScaledVector(dir, -bend.dot(dir)).normalize();
  const elbowTo = s2.clone().addScaledVector(dir, along).addScaledVector(bend, Math.min(off, 0.02));
  const mU = swing(shoulder, elbow, s2, elbowTo);
  const mL = swing(elbow, wrist, elbowTo, wristTo);
  // Palm forward: the radius, with the hand, turns about the line from the elbow to the head of the ulna.
  const ub = boxOf(arm.ULNA);
  const ulnaHead = at(mL, centroid(arm.ULNA, (v) => v.y < ub.min.y + 0.012));
  const axis = ulnaHead.clone().sub(elbowTo);
  const thumb = (m) => at(m, centroid(all(wristBones.filter((b) => /METACARPAL_1/.test(b.name))))).sub(at(m, centroid(all(wristBones.filter((b) => /METACARPAL_5/.test(b.name))))));
  let best = 0;
  let score = -Infinity;
  for (let a = -180; a < 180; a += 5) {
    const t = thumb(about(ulnaHead, axis, (a * Math.PI) / 180).multiply(mL.clone())).normalize();
    // Anatomical position: the thumb points away from the body, and slightly forward as in the skin.
    const q = t.dot(V(s * 0.72, 0.3, 0.6).normalize());
    if (q > score) [score, best] = [q, a];
  }
  const turnR = about(ulnaHead, axis, (best * Math.PI) / 180);
  // Turning the radius moves the wrist, so the whole forearm swings back onto the arm's axis.
  const back = swing(elbowTo, at(turnR.clone().multiply(mL), wrist), elbowTo, wristTo);
  const mR = back.clone().multiply(turnR).multiply(mL);
  const mUlna = back.clone().multiply(mL);
  const palm = at(mR, wrist);
  const handTurn = swing(palm, at(mR, centroid(all(wristBones.filter((b) => /PHALANGE_HAND_3/.test(b.name))))), palm, V(s > 0 ? 0.43 : -0.442, 0.0, -0.014)).multiply(mR);
  const armDepth = depthField(parts.skin, new THREE.Box3(V(s > 0 ? 0.0 : -0.52, -0.1, -0.24), V(s > 0 ? 0.52 : 0.0, 0.68, 0.12)));
  const fore = merge([transform(arm.ULNA, mUlna), transform(arm.RADIUS, mR)]);
  const digits = [1, 2, 3, 4, 5].map((k) => {
    const tip = wristBones.find((b) => b.name.startsWith(`PHALANGE_HAND_${k}_`)).m;
    const meta = wristBones.find((b) => b.name.startsWith(`METACARPAL_${k}_`)).m;
    // Knuckle: the end of the metacarpal nearest the finger.
    const c = centroid(tip);
    const far = Math.max(...sample(meta, 200).map((v) => v.distanceTo(wrist)));
    return { tip: transform(tip, handTurn), knuckle: at(handTurn, centroid(meta, (v) => v.distanceTo(wrist) > far - 0.01)), c };
  });
  const palmBones = transform(all(wristBones.filter((b) => !b.name.startsWith("PHALANGE_HAND"))), handTurn);
  const pts = { girdle: sample(transform(merge([arm.CLAVICLE, arm.SCAPULA]), mG)), humerus: sample(transform(arm.HUMERUS, mU)), fore: sample(fore), palm: sample(palmBones, 400), tips: digits.map((d) => sample(d.tip, 120)) };
  /**
   * Angles: shoulder girdle 3, upper arm 3, forearm 3, hand 3. Each segment turns about its own joint;
   * what lies beyond it is carried along without turning, so one joint can be fitted at a time.
   */
  const armPose = (x) => {
    const shift = (from, to) => M4().makeTranslation(to.clone().sub(from));
    const g = turnAt(sc, x.slice(0, 3));
    const u = shift(s2, at(g, s2)).multiply(turnAt(s2, x.slice(3, 6)));
    const l = shift(elbowTo, at(u, elbowTo)).multiply(turnAt(elbowTo, x.slice(6, 9)));
    const h = shift(palm, at(l, palm)).multiply(turnAt(palm, x.slice(9, 12)));
    return { g, u, l, h };
  };
  const calm = (x, w) => w * x.reduce((n, v) => n + v * v, 0);
  // Arm first, without the hand.
  const armOnly = (x) => { const y = [...x, 0, 0, 0]; const { g, u, l } = armPose(y); return breach(pts.girdle, g, armDepth) + breach(pts.humerus, u, armDepth, 0.015) + breach(pts.fore, l, armDepth, 0.008) + calm(x, 0.0015); };
  const armFit = descend(armOnly, Array(9).fill(0), [12, 12, 12, 30, 40, 30, 35, 60, 35]);
  const held = armPose([...armFit.x, 0, 0, 0]);
  const palmTo = at(held.h, palm);
  // Then the hand, from landmarks: the five fingertips of the skin. It lay rolled and curled on the CT table.
  const handSkin = [];
  for (let k = 0; k < parts.skin.p.length; k += 3) {
    const v = V(parts.skin.p[k], parts.skin.p[k + 1], parts.skin.p[k + 2]);
    if (v.x * s > 0.3 && v.distanceTo(palmTo) > 0.06 && v.distanceTo(palmTo) < 0.24 && v.y < palmTo.y + 0.03) handSkin.push(v);
  }
  let skinTips = tipsOf(handSkin, palmTo).slice(0, 5);
  if (skinTips.length !== 5) throw new Error(side + ": found " + skinTips.length + " fingertips");
  // Palm forward: from thumb to little finger they run from the outside of the body inwards.
  skinTips = skinTips.sort((a, b) => s * (b.x - a.x));
  const thumbAt = skinTips.reduce((m, p, k) => (p.y > skinTips[m].y ? k : m), 0);
  skinTips = [skinTips[thumbAt], ...skinTips.filter((_, k) => k !== thumbAt)];
  const toward = (p, o) => p.clone().sub(o).normalize();
  const q = bestTurn(digits.map((d) => toward(d.knuckle, palm)), skinTips.map((p) => toward(p, palmTo)), [0.6, 1, 1, 1, 1]);
  const toHand = M4().makeTranslation(palmTo).multiply(M4().makeRotationFromQuaternion(q)).multiply(M4().makeTranslation(palm.clone().negate()));
  const handFit = descend((x) => breach(pts.palm, turnAt(palmTo, x).multiply(toHand), armDepth, 0.005) + calm(x, 0.003), [0, 0, 0], [15, 15, 15]);
  const P = { ...held, h: turnAt(palmTo, handFit.x).multiply(toHand) };
  const backOfHand = at(P.h, digits[1].knuckle).sub(palmTo).cross(at(P.h, digits[4].knuckle).sub(palmTo)).normalize();
  if (backOfHand.z > 0) backOfHand.negate(); // the palms face forward
  // Each finger turns at its knuckle towards its own fingertip. Its bones are one piece in the source, so a curl inside it stays.
  const fingers = digits.map((d, k) => {
    const knuckle = at(P.h, d.knuckle);
    const tip = sample(d.tip, 400).map((v) => at(P.h, v)).reduce((m, v) => (v.distanceTo(knuckle) > m.distanceTo(knuckle) ? v : m), knuckle);
    const aim = swing(knuckle, tip, knuckle, skinTips[k]).multiply(P.h);
    // Fingers only curl towards the palm: the arch of the bones is rolled to face the back of the hand.
    const axis = skinTips[k].clone().sub(knuckle).normalize();
    const flat = (v) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize();
    const arch = flat(sample(d.tip, 400).reduce((n, v) => n.add(at(aim, v).sub(knuckle)), V()));
    const back = flat(backOfHand);
    const roll = k === 0 ? 0 : Math.atan2(axis.dot(arch.clone().cross(back)), arch.dot(back));
    const set = about(knuckle, axis, roll).multiply(aim);
    const fit = descend((x) => breach(pts.tips[k], turnAt(knuckle, x).multiply(set), armDepth, 0.004) + calm(x, 0.004), [0, 0, 0], [12, 12, 12]);
    return transform(d.tip, turnAt(knuckle, fit.x).multiply(set));
  });
  put(`clavicle_${side}`, "skeletal", BONE, transform(arm.CLAVICLE, P.g.clone().multiply(mG)), 9000, 0.0005);
  put(`scapula_${side}`, "skeletal", BONE, transform(arm.SCAPULA, P.g.clone().multiply(mG)), 22000, 0.0005);
  put(`humerus_${side}`, "skeletal", BONE, transform(arm.HUMERUS, P.u.clone().multiply(mU)), 20000, 0.0005);
  put(`forearm_bones_${side}`, "skeletal", BONE, transform(fore, P.l), 22000, 0.0005);
  put(`hand_bones_${side}`, "skeletal", BONE, merge([transform(palmBones, P.h), ...fingers]), 46000, 0.0004);
  console.log(side, "arm fit", armFit.x.map((v) => v.toFixed(0)).join(" "), "cost", armFit.cost.toFixed(2));
  const shoulderFit = at(P.g, s2);
  const elbowFit = at(P.u, elbowTo);
  muscleFrames[side] = { hip, knee: at(mF, knee), shoulder: shoulderFit, elbow: elbowFit };
}
const sacrum = bones("SPINAL_COLUMN", (f) => !f.startsWith("VERTEBRA"));
put("pelvis", "skeletal", BONE, merge([...hips, all(sacrum)]), 100000, 0.0006);

// ---------------------------------------------------------------- BodyParts3D: structures the other sources lack
const BP = "BodyParts3D 4.0 (male-derived, fitted)";
const bpToY = M4().set(0.001, 0, 0, 0, 0, 0, 0.001, 0, 0, -0.001, 0, 0, 0, 0, 0, 1);
const bp = (...ids) => merge(ids.map((id) => transform(readObj(fs.readFileSync(`${src}/bp3d/x/isa_BP3D_4.0_obj_99/${id}.obj`, "utf8")), bpToY)));
// Stomach: its opening is placed at the groove the oesophagus leaves in this woman's liver, then it is turned
// and scaled (never stretched) to the position that overlaps her other organs least.
const rawStomach = weld(bp("FJ2564"));
const rawGullet = weld(bp("FJ2563"));
const gb = boxOf(rawGullet);
const cardia = centroid(rawGullet, (v) => v.y < gb.min.y + 0.012);
const groove = centroid(hra("esophageal_impression_of_liver"));
const cardiaTo = groove.clone().add(V(0.012, 0.0, -0.006));
const busy = voxels([parts.liver, parts.spleen, parts.pancreas, parts.large_intestine, parts.kidney_left, parts.vertebral_column, parts.aorta, parts.small_intestine, parts.heart, parts.lung_left]);
let pose = M4();
let least = Infinity;
for (const k of [1, 0.92, 0.85, 0.78])
  for (let rx = -40; rx <= 40; rx += 10)
    for (let ry = -40; ry <= 40; ry += 10)
      for (let rz = -40; rz <= 40; rz += 10) {
        const m = M4().makeTranslation(cardiaTo).multiply(M4().makeRotationFromEuler(new THREE.Euler(...[rx, ry, rz].map((d) => (d * Math.PI) / 180)))).multiply(M4().makeScale(k, k, k)).multiply(M4().makeTranslation(cardia.clone().negate()));
        const cost = shareInside(rawStomach, busy, m, 23) + (1 - k) * 0.5 + (Math.abs(rx) + Math.abs(ry) + Math.abs(rz)) * 0.0004;
        if (cost < least) [least, pose] = [cost, m];
      }
const stomach = transform(rawStomach, pose);
put("stomach", "digestive", BP, stomach, 16000, 0.0005);
console.log("stomach overlap", shareInside(stomach, busy).toFixed(3), "scale", pose.getMaxScaleOnAxis().toFixed(2));
// Oesophagus: its ends go to the throat behind the trachea and to the stomach; between them it follows the front of this spine.
const top = centroid(rawGullet, (v) => v.y > gb.max.y - 0.01);
const topTo = V(-0.006, 0.612, -0.05);
const spine = parts.vertebral_column;
const front = (y) => { let z = -1; for (let k = 0; k < spine.p.length; k += 3) if (Math.abs(spine.p[k + 1] - y) < 0.006 && Math.abs(spine.p[k] + 0.008) < 0.008) z = Math.max(z, spine.p[k + 2]); return z; };
const rows = Array.from({ length: 13 }, (_, r) => {
  const t = r / 12;
  const y0 = gb.min.y + (gb.max.y - gb.min.y) * t;
  const near = centroid(rawGullet, (v) => Math.abs(v.y - y0) < 0.012);
  const y = cardiaTo.y + (topTo.y - cardiaTo.y) * t;
  return { t, near, z: r === 0 ? cardiaTo.z : r === 12 ? topTo.z : front(y) + 0.011, x: cardiaTo.x * (1 - t) ** 3 + 0.004 * 3 * t * (1 - t) + topTo.x * t };
});
const lerp = (a, b, t) => a + (b - a) * t;
const gullet = { p: rawGullet.p.slice(), i: rawGullet.i };
for (let k = 0; k < gullet.p.length; k += 3) {
  const t = (gullet.p[k + 1] - gb.min.y) / (gb.max.y - gb.min.y);
  const r = Math.min(11, Math.max(0, Math.floor(t * 12)));
  const f = t * 12 - r;
  const [a, b] = [rows[r], rows[r + 1]];
  gullet.p[k] += lerp(a.x - a.near.x, b.x - b.near.x, f);
  gullet.p[k + 1] = cardiaTo.y + (topTo.y - cardiaTo.y) * t;
  gullet.p[k + 2] += lerp(a.z - a.near.z, b.z - b.near.z, f);
}
put("esophagus", "digestive", BP, gullet, 12000, 0.0004);
console.log("oesophagus inside spine/aorta/trachea", ["vertebral_column", "aorta", "trachea"].map((id) => shareInside(gullet, voxels([parts[id]], 0.002)).toFixed(3)).join(" "), "from", top.y.toFixed(2));
for (const side of ["left", "right"]) {
  const x = side === "left" ? "M" : "";
  const s = side === "left" ? 1 : -1;
  const [femur, humerus] = side === "left" ? ["FJ3259", "FJ3262"] : ["FJ3365", "FJ3368"];
  const f = bp(femur);
  const fb = boxOf(f);
  const hip = centroid(f, (v) => v.y > fb.max.y - 0.048 && (s > 0 ? v.x < fb.min.x + 0.048 : v.x > fb.max.x - 0.048));
  const knee = centroid(f, (v) => v.y < fb.min.y + 0.038);
  const h = bp(humerus);
  const hb = boxOf(h);
  const shoulder = centroid(h, (v) => v.y > hb.max.y - 0.046);
  const elbow = centroid(h, (v) => v.y < hb.min.y + 0.02);
  const T = muscleFrames[side];
  const place = (a, b, a2, b2) => { const k = a2.distanceTo(b2) / a.distanceTo(b); return swing(a, b, a2, b2).multiply(M4().makeTranslation(a).multiply(M4().makeScale(k, k, k)).multiply(M4().makeTranslation(a.clone().negate()))); };
  put(`quadriceps_${side}`, "muscular", BP, transform(bp(`FJ1433${x}`, `FJ1442${x}`, `FJ1443${x}`, `FJ1441${x}`), place(hip, knee, T.hip, T.knee)), 34000, 0.0006);
  put(`biceps_brachii_${side}`, "muscular", BP, transform(bp(`FJ1512${x}`, `FJ1478${x}`), place(shoulder, elbow, T.shoulder, T.elbow)), 14000, 0.0005);
}

// ---------------------------------------------------------------- stand on the floor, centred, and write
const body = boxOf(parts.skin);
const settle = M4().makeTranslation(-(body.min.x + body.max.x) / 2, -body.min.y, -(body.min.z + body.max.z) / 2);
for (const id of Object.keys(parts)) parts[id] = transform(parts[id], settle);
const skinBox = boxOf(parts.skin);
for (const id of Object.keys(parts)) {
  const b = boxOf(parts[id]);
  const out = ["x", "y", "z"].flatMap((a) => [skinBox.min[a] - b.min[a], b.max[a] - skinBox.max[a]]).filter((d) => d > 0.002);
  if (out.length) console.log("outside the skin's box:", id, out.map((d) => d.toFixed(3)).join(" "));
}
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene("female");
const root = doc.createNode("humanx_female_root").setExtras({ source: "HRA united female v1.10, BoneHub Visible Human female, BodyParts3D 4.0 (all CC BY 4.0)" });
scene.addChild(root);
for (const [id, m] of Object.entries(parts)) {
  const prim = doc.createPrimitive()
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(m.p).setBuffer(buffer))
    .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(smoothNormals(m)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(m.i).setBuffer(buffer))
    .setMaterial(doc.createMaterial(id).setRoughnessFactor(0.55).setMetallicFactor(0));
  root.addChild(doc.createNode(id).setMesh(doc.createMesh(id).addPrimitive(prim)).setExtras(meta[id]));
}
await MeshoptEncoder.ready;
await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }).write(outPath, doc);
console.log(`${Object.keys(parts).length} structures, ${Object.values(parts).reduce((n, m) => n + m.p.length / 3, 0)} vertices, ${(fs.statSync(outPath).size / 1048576).toFixed(2)} MB, height ${skinBox.max.y.toFixed(3)} m`);

if (previewDir) {
  const COLOR = { skeletal: [222, 212, 190], muscular: [160, 70, 60], nervous: [225, 190, 90], cardiovascular: [210, 50, 50], respiratory: [110, 160, 210], digestive: [200, 150, 110], urinary: [150, 110, 200], reproductive: [235, 90, 165], lymphatic: [90, 180, 130] };
  const draw = (file, ids, opt) => preview(`${previewDir}/${file}.png`, ids.map((id) => ({ m: parts[id], color: { stomach: [240, 200, 60], spleen: [60, 200, 120], pancreas: [230, 120, 40], esophagus: [90, 220, 220] }[id] ?? COLOR[meta[id].system] ?? [120, 190, 255], ghost: id === "skin" })), opt);
  const ids = Object.keys(parts);
  const box = skinBox.clone().expandByScalar(0.03);
  const soft = ids.filter((id) => !/^breast/.test(id));
  draw("front", soft.filter((id) => !/quadri|biceps/.test(id)), { box });
  draw("front-muscle", soft, { box });
  draw("side", soft.filter((id) => !/quadri|biceps/.test(id)), { box, view: "side" });
  const trunk = new THREE.Box3(V(-0.22, 0.72, -0.2), V(0.22, 1.45, 0.2));
  const organs = ids.filter((id) => !["skeletal", "muscular", "integumentary"].includes(meta[id].system) && !/^breast/.test(id));
  draw("organs", organs, { box: trunk });
  const upper = ["heart", "aorta", "trachea", "esophagus", "stomach", "spleen", "pancreas", "vertebral_column"];
  draw("upper", upper, { box: trunk });
  draw("upper-side", upper, { box: trunk, view: "side" });
  const head = boxOf(parts.skull).expandByScalar(0.01);
  draw("head", ["skull", "brain"], { box: head, view: "side", size: 500 });
  draw("head-back", ["skull", "brain"], { box: head, view: "back", size: 500 });
  draw("organs-side", [...organs, "vertebral_column"], { box: trunk, view: "side" });
  const pelvis = boxOf(parts.pelvis).expandByScalar(0.02);
  draw("pelvis", ids.filter((id) => (meta[id].system === "reproductive" && !/^breast|ligaments/.test(id)) || id === "pelvis"), { box: pelvis });
  draw("pelvis-side", ["uterus", "cervix", "vagina", "ovary_left", "uterine_tube_left", "urinary_bladder", "large_intestine", "vertebral_column"], { box: pelvis, view: "side" });
}
