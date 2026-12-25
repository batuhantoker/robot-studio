/** Carton clamp: a motor drives a toothed belt that draws two wide plates together along a rail, one on each run of the belt. */
import * as THREE from 'three';
import { screwsAt } from '../../../common/fasteners';
import { hullBox } from '../../../common/hull';
import { solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block, pin } from '../../shapes/blocks';
import { beltLoop, groovedPad, outline, plate, roundRect, spurGear, turned } from '../../shapes/mechanical';
import { statusLight } from '../lights';
import { adapterPlate, opening, PLATE_FACE, payloadBall, SCREWS_OPEN, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: the opening's range, half the housing's length, the pulleys' places and radius, and where the plates begin. */
const MIN = 0.4, MAX = 4.56, HALF = 3.2, PULLEY = 2.85, PITCH_R = 0.3, TOP = 1.8;
/** Across the plates, and from a pad's face back to its plate, the bracket behind, the bracket's outside and the carriage's middle. */
const WIDE = 2.5, PLATE = 0.14, BRACKET = 0.27, OUTSIDE = 0.43, CARRIAGE = 0.4;

/** The plate behind the pads, in the YZ plane: rounded corners, and a window that leaves two legs. */
function clampPlate(s: number, R: number): THREE.BufferGeometry {
  const rim = roundRect(new THREE.Shape(), WIDE * s, (R - TOP) * s, 0.24 * s, 0, ((TOP + R) / 2) * s);
  const arch = new THREE.Path(), r = 0.3, foot = R - 0.36, crown = Math.min(TOP + 1.55, foot - r);
  arch.moveTo(-r * s, foot * s);
  arch.lineTo(r * s, foot * s);
  arch.lineTo(r * s, crown * s);
  arch.absarc(0, crown * s, r * s, 0, Math.PI, true);
  arch.lineTo(-r * s, foot * s);
  rim.holes.push(arch);
  return plate(rim, (BRACKET - PLATE) * s, 0.02 * s).rotateY(Math.PI / 2);
}

export const cartonClamp: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, 4.4);
  const { mats } = o;
  const at = opening(s), R = reach / s;
  const flat = (pts: [number, number][]) => outline(pts.map(([x, y]) => [x * s, y * s]));
  const [boardOpen, motorOpen, beltOpen, housingOpen, railOpen, carriageOpen, jawOpen] = stackOpen(
    [[0.28, 0.36], [0.5, 0.72], [0.76, 0.9], [0.14, 1.2], [1.2, 1.32], [1.23, 1.49], [1.49, R]],
    PLATE_FACE + 0.05 + SCREWS_OPEN,
  );
  const pulleys = [-1, 1].map((k) => {
    const wheel = part(spurGear(s * PITCH_R, 18, s * 0.16), mats, 'steel', { label: 'Pulley', layer: 'drive', explode: at(beltOpen) });
    wheel.position.set(k * PULLEY * s, 0.83 * s, 0);
    return wheel;
  });
  const shell = flat([[-1, 0.14], [1, 0.14], [3.02, 0.46], [HALF, 0.64], [HALF, 1.06], [-HALF, 1.06], [-HALF, 0.64], [-3.02, 0.46]]);
  g.add(
    part(plate(shell, 1.9 * s, 0.07 * s), mats, 'shell', { label: 'Housing', layer: 'housing', explode: at(housingOpen) }),
    part(block((2 * HALF + 0.05) * s, 0.16 * s, 1.93 * s, 0.03 * s).translate(0, 1.12 * s, 0), mats, 'cap', { label: 'Rail cover', layer: 'housing', explode: at(housingOpen) }),
    part(block(1.7 * s, 0.05 * s, 1.1 * s).translate(0, 0.32 * s, 0), mats, 'pcb', { label: 'Driver board', layer: 'sensor', explode: at(boardOpen) }),
    part(turned(solidCylinder(0.34 * s, 0.5 * s, 0.72 * s, 0.03 * s)).translate(-PULLEY * s, 0, 0), mats, 'magnet', { label: 'Motor', layer: 'drive', explode: at(motorOpen) }),
    ...pulleys,
    part(beltLoop(2 * PULLEY * s, PITCH_R * s, 0.035 * s, 0.14 * s).translate(0, 0.83 * s, 0), mats, 'rubber', { label: 'Toothed belt', layer: 'drive', explode: at(beltOpen) }),
    part(block(6.1 * s, 0.14 * s, 0.36 * s).translate(0, 1.25 * s, 0), mats, 'steel', { label: 'Linear rail', layer: 'bearing', explode: at(railOpen) }),
    statusLight(mats, s, new THREE.Vector3(2.1, 0.82, 0.96), 0.5, at(housingOpen)),
    part(pin(s * 0.09, s * 0.2, 'z').translate(1.4 * s, 0.72 * s, -1.02 * s), mats, 'cap', { label: 'Connector', layer: 'cable', explode: at(housingOpen, 0, -0.4) }),
    hullBox((2 * HALF + 0.05) * s, 1.35 * s, 1.93 * s, new THREE.Vector3(0, 0.815 * s, 0)),
  );
  const jaws = ([-1, 1] as const).map((k) => {
    const jaw = new THREE.Group(), out = (x: number) => k * x * s;
    jaw.userData.moves = true;
    const arm: [number, number][] = [[0.04, 1.49], [0.76, 1.49], [0.76, 1.65], [OUTSIDE, 2.2], [OUTSIDE, 2.85], [BRACKET, 2.85], [BRACKET, 1.65], [0.04, 1.65]];
    const [padTop, padEnd] = [TOP + 0.16, R - 0.06];
    jaw.add(
      part(block(0.3 * s, 0.38 * s, 0.09 * s).translate(out(CARRIAGE), 1.07 * s, k * PITCH_R * s), mats, 'steel', { label: 'Belt clamp', layer: 'drive', explode: at(carriageOpen, k * 0.9) }),
      part(block(0.68 * s, 0.26 * s, 0.84 * s).translate(out(CARRIAGE), 1.36 * s, 0), mats, 'alu', { label: 'Carriage', layer: 'bearing', explode: at(carriageOpen, k * 0.9) }),
      part(plate(flat(arm.map(([x, y]) => [k * x, y])), 1.1 * s, 0.03 * s), mats, 'cap', { label: 'Bracket', layer: 'structure', explode: at(jawOpen, k * 1.4) }),
      part(clampPlate(s, R).translate(out((PLATE + BRACKET) / 2), 0, 0), mats, 'alu', { label: 'Clamp plate', layer: 'structure', explode: at(jawOpen, k * 0.9) }),
      screwsAt(mats, [2.38, 2.7].flatMap((y) => [-0.32, 0.32].map((z) => new THREE.Vector3(out(OUTSIDE), y * s, z * s))), 0.06 * s, 'x', k, { label: 'Plate screws', layer: 'fastener', explode: at(jawOpen, k * 1.9) }),
      ...[-0.8, 0.8].map((z) => {
        const pad = groovedPad(padTop * s, padEnd * s, 0.76 * s, PLATE * s, 0.17 * s);
        return part((k < 0 ? pad.rotateY(Math.PI) : pad).translate(0, 0, z * s), mats, 'rubber', { label: 'Grip pad', layer: 'structure', explode: at(jawOpen, k * 0.45) });
      }),
    );
    g.add(jaw, hullBox((MAX - MIN) / 2 * s + OUTSIDE * s, (R - 1.49) * s, WIDE * s, new THREE.Vector3(k * ((MAX + MIN) / 4 + OUTSIDE / 2) * s, (R + 1.49) / 2 * s, 0)));
    return { jaw, k };
  });
  adapterPlate(g, mats, s);
  const set = (gap: number) => {
    for (const { jaw, k } of jaws) jaw.position.x = (k * gap) / 2;
    for (const wheel of pulleys) wheel.rotation.y = gap / 2 / (PITCH_R * s);
  };
  const grip = { min: MIN * s, max: MAX * s, rest: 3.6 * s, takes: 'sides' as const, deep: (R - 1.7) * s, set };
  set(grip.rest);
  return { group: g, grip, reach, payload: payloadBall(g, mats, s, o.payload, (R - 1.2) * s, at(jawOpen)) };
};
