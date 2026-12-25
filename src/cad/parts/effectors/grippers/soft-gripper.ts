/** Soft gripper: a spindle draws a plunger into a silicone crown, and the four ribbed fingers that grow from it curl round what is between them. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullCylinder } from '../../../common/hull';
import { type Profile, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { coil, turned } from '../../shapes/mechanical';
import { type FingerPlan, softFingers, tipDepth } from '../../shapes/soft-finger';
import { lightUp, statusRing } from '../lights';
import { adapterPlate, extension, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to fingertips, the widest and narrowest opening, and how open the fingers hang. */
const DEEP = 3.755, WIDEST = 2.858, NARROWEST = 0.581, REST = 2.2;
/** How far the plunger is drawn in for the tightest grip (tool sizes). */
const DRAWN = 0.3;
const SILICONE = [0.1, 0.44, 0.68, 1];

const dome = (s: number, y: (v: number) => number): Profile =>
  [[0, 0.14], [0.8, 0.14], [0.86, 0.2], [0.98, 0.46], [1.07, 0.78], [1.13, 1.14], [1.15, 1.46], [1.15, 1.58], [1.12, 1.62], [0, 1.62]].map(([r, v]) => [r * s, y(v)]);

export const softGripper: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, DEEP);
  const { mats } = o, silicone = mats.finish('rubber', SILICONE);
  const at = opening(s), down = reach / s - DEEP, y = (v: number) => (v + down) * s;
  const shape = { root: 0.825 * s, long: 1.81 * s, lean: 0.34 };
  const [boardOpen, motorOpen, screwOpen, domeOpen, ringOpen, plungerOpen, crownOpen, fingersOpen] = stackOpen(
    [[0.2, 0.25], [0.28, 0.68], [0.68, 1.55], [0.14, 1.62], [1.62, 1.88], [1.26, 1.82], [1.82, 2.16], [1.88, DEEP]].map(([a, b]) => [a + down, b + down]),
    extension(g, mats, s, down),
  );
  const lamp = statusRing(mats, s, 1.15, 1.36 + down, at(domeOpen));
  const plunger = new THREE.Group();
  plunger.add(part(turned([[0.07 * s, y(1.26)], [0.2 * s, y(1.26)], [0.2 * s, y(1.56)], [0.5 * s, y(1.74)], [0.5 * s, y(1.82)], [0.07 * s, y(1.82)]]), mats, 'alu', { label: 'Plunger', layer: 'drive', explode: at(plungerOpen) }));
  // Fingers end on the tool point as they hang.
  const plan: FingerPlan = { ...shape, from: reach - tipDepth(shape, REST * s), s };
  const crown = turned([[0, y(1.82)], [1.12 * s, y(1.82)], [1.26 * s, y(1.87)], [1.32 * s, y(1.97)], [1.27 * s, y(2.1)], [0.9 * s, y(2.16)], [0.5 * s, y(2)], [0, y(1.95)]]);
  const fingers = softFingers(silicone, plan, { label: 'Silicone finger', layer: 'structure', explode: at(fingersOpen) });
  const crownPart = part(crown, mats, 'rubber', { label: 'Silicone crown', layer: 'structure', explode: at(crownOpen) });
  crownPart.material = silicone;
  g.add(
    part(turned(solidCylinder(0.62 * s, y(0.2), y(0.25)), 40), mats, 'pcb', { label: 'Driver board', layer: 'sensor', explode: at(boardOpen) }),
    part(turned(solidCylinder(0.42 * s, y(0.28), y(0.68), 0.03 * s)), mats, 'magnet', { label: 'Motor', layer: 'drive', explode: at(motorOpen) }),
    part(mergeGeometries([turned(solidCylinder(0.055 * s, y(0.68), y(1.55)), 20), coil(0.06 * s, 0.012 * s, y(0.76), y(1.5), 12).toNonIndexed()]), mats, 'steel', { label: 'Spindle', layer: 'drive', explode: at(screwOpen) }),
    part(turned(dome(s, y)), mats, 'shell', { label: 'Housing', layer: 'housing', explode: at(domeOpen) }),
    lamp,
    part(turned([[0.92 * s, y(1.62)], [1.19 * s, y(1.62)], [1.22 * s, y(1.65)], [1.22 * s, y(1.85)], [1.19 * s, y(1.88)], [0.92 * s, y(1.88)], [0.92 * s, y(1.62)]]), mats, 'alu', { label: 'Lock ring', layer: 'structure', explode: at(ringOpen) }),
    plunger,
    crownPart,
    fingers.mesh,
    hullCylinder(1.2 * s, y(0.14), y(1.88)),
    hullCylinder(1.3 * s, y(1.88), reach),
  );
  adapterPlate(g, mats, s);
  const [min, max] = [NARROWEST * s, WIDEST * s];
  const set = (gap: number, across = gap) => {
    fingers.set(gap, across);
    plunger.position.y = -DRAWN * s * (1 - (gap - min) / (max - min));
    lightUp(lamp, gap < REST * s - 1e-6);
  };
  const grip = { min, max, rest: REST * s, takes: 'around' as const, deep: reach - y(2.2), set };
  set(grip.rest);
  return { group: g, grip, reach, payload: null };
};
