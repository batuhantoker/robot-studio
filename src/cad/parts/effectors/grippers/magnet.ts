/** Magnetic gripper: a motor turns a disc of magnets over four steel poles, which then pull a steel part up; a sprung plate between them pushes it off again. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { copiesAt } from '../../../common/fasteners';
import { hullCylinder } from '../../../common/hull';
import { solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { pin } from '../../shapes/blocks';
import { circle, coil, plate, thickAlongY, turned } from '../../shapes/mechanical';
import { lightUp, statusRing } from '../lights';
import { adapterPlate, extension, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to poles, the housing's radius, the poles' and the circle they stand on, and how far the push-off plate is drawn in. */
const DEEP = 2, BODY = 0.86, POLE = 0.22, ROUND = 0.53, DRAWN = 0.16;

/** A disc from y0 to y1 with a hole of `bore` for each pole. */
function drilled(s: number, r: number, bore: number, y0: number, y1: number): THREE.BufferGeometry {
  const disc = new THREE.Shape().absarc(0, 0, r * s, 0, Math.PI * 2, false);
  for (const [x, z] of quarters(Math.PI / 4)) disc.holes.push(circle(bore * s, x * s, z * s));
  return thickAlongY(plate(disc, (y1 - y0) * s, 0.03 * s, 32)).translate(0, ((y0 + y1) / 2) * s, 0);
}

/** Four places on the poles' circle, the first at `from`. */
const quarters = (from: number) => [0, 1, 2, 3].map((i): [number, number] => [ROUND * Math.cos(from + (i * Math.PI) / 2), ROUND * Math.sin(from + (i * Math.PI) / 2)]);

export const magneticGripper: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, DEEP);
  const { mats } = o;
  const at = opening(s), R = reach / s, down = R - DEEP, y = (v: number) => (v + down) * s;
  const [boardOpen, motorOpen, gearOpen, discOpen, housingOpen, plateOpen, poleOpen, springOpen, pushOpen] = stackOpen(
    [[0.2, 0.25], [0.28, 0.6], [0.6, 0.78], [0.84, 1.08], [0.14, 1.18], [1.18, 1.5], [1.1, DEEP], [1.5, 1.88], [1.88, DEEP]].map(([a, b]) => [a + down, b + down]),
    extension(g, mats, s, down),
  );
  const points = (from: number, h: number) => quarters(from).map(([x, z]) => new THREE.Vector3(x * s, h, z * s));
  const disc = new THREE.Group(), push = new THREE.Group(), springs = new THREE.Group();
  disc.add(
    part(drilled(s, 0.78, 0.2, 0.84 + down, 1.08 + down), mats, 'alu', { label: 'Turning disc', layer: 'drive', explode: at(discOpen) }),
    copiesAt(pin(0.2 * s, 0.24 * s, 'y'), mats, 'magnet', points(Math.PI / 4, y(0.96)), { label: 'Magnet', layer: 'drive', explode: at(discOpen) }),
  );
  push.add(part(drilled(s, 0.82, POLE + 0.03, 1.88 + down, R), mats, 'cap', { label: 'Push-off plate', layer: 'structure', explode: at(pushOpen) }));
  springs.position.y = y(1.5);
  const wound = quarters(0).map(([x, z]) => coil(0.08 * s, 0.018 * s, 0, 0.38 * s, 4).translate(x * s, 0, z * s));
  springs.add(part(mergeGeometries(wound), mats, 'steel', { label: 'Push-off springs', layer: 'drive', explode: at(springOpen) }));
  const lamp = statusRing(mats, s, BODY, 0.98 + down, at(housingOpen));
  g.add(
    part(turned(solidCylinder(0.62 * s, y(0.2), y(0.25)), 40), mats, 'pcb', { label: 'Driver board', layer: 'sensor', explode: at(boardOpen) }),
    part(turned(solidCylinder(0.34 * s, y(0.28), y(0.6), 0.03 * s)), mats, 'magnet', { label: 'Motor', layer: 'drive', explode: at(motorOpen) }),
    part(turned(solidCylinder(0.28 * s, y(0.6), y(0.78), 0.02 * s)), mats, 'alu', { label: 'Gearhead', layer: 'drive', explode: at(gearOpen) }),
    disc,
    part(turned(solidCylinder(BODY * s, y(0.14), y(1.18), 0.07 * s)), mats, 'shell', { label: 'Housing', layer: 'housing', explode: at(housingOpen) }),
    lamp,
    part(pin(0.1 * s, 0.2 * s, 'x').translate(-0.94 * s, y(0.5), 0), mats, 'cap', { label: 'Connector', layer: 'cable', explode: at(housingOpen, -0.4) }),
    part(drilled(s, 0.84, POLE, 1.18 + down, 1.5 + down), mats, 'cap', { label: 'Pole holder', layer: 'structure', explode: at(plateOpen) }),
    copiesAt(turned(solidCylinder(POLE * s, y(1.1), reach, 0.03 * s), 36), mats, 'steel', points(Math.PI / 4, 0), { label: 'Pole', layer: 'structure', explode: at(poleOpen) }),
    springs,
    push,
    hullCylinder(BODY * s, y(0.14), y(1.5)),
    hullCylinder(0.82 * s, y(1.5), reach),
  );
  adapterPlate(g, mats, s);
  const set = (gap: number) => {
    const on = 1 - Math.min(gap / s, 1);
    // Off, the magnets stand between the poles.
    disc.rotation.y = ((1 - on) * Math.PI) / 4;
    push.position.y = -DRAWN * on * s;
    springs.scale.y = 1 - (DRAWN * on) / 0.38;
    lightUp(lamp, on >= 1);
  };
  const grip = { min: 0, max: s, rest: s, takes: 'top' as const, cups: quarters(Math.PI / 4).map(([x, z]): [number, number, number] => [x * s, z * s, (BODY - ROUND) * s]), set };
  set(grip.rest);
  return { group: g, grip, reach, payload: null };
};
