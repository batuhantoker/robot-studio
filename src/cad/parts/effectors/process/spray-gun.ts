/** Paint spray gun: air lifts a piston that draws a needle out of the nozzle, and more air from the horns of the cap shapes the mist. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { screwsAt } from '../../../common/fasteners';
import { hullBox, hullCylinder } from '../../../common/hull';
import { type Profile, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block } from '../../shapes/blocks';
import { coil, creased, outline, plate, spurGear, turned } from '../../shapes/mechanical';
import { mist } from '../glow';
import { adapterPlate, extension, hoseStub, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to the horns' tips and to the nozzle between them, and how far the needle draws back. */
const LONG = 4.42, NOZZLE = 4.12, DRAWN = 0.1;
/** Half as wide as it is far off, and the farthest it still paints (tool sizes). */
const SPREAD = 0.3, FAR = 8;
const BLUE = [0.09, 0.38, 0.6, 1];

/** The air cap's two horns, which lean over the nozzle from either side along x. */
const horns = (s: number, y: (v: number) => number) => [1, -1].map((side) =>
  plate(outline([[0.2, 3.98], [0.47, 3.92], [0.47, 4.2], [0.36, LONG], [0.24, LONG], [0.3, 4.2]].map(([x, v]): [number, number] => [side * x * s, y(v)])), 0.2 * s, 0.02 * s));

export const sprayGun: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o;
  const at = opening(s), down = reach / s - LONG, y = (v: number) => (v + down) * s;
  const spans = (list: [number, number][]) => list.map(([a, b]): [number, number] => [a + down, b + down]);
  const turn = (p: Profile, segments?: number) => turned(p.map(([r, v]) => [r * s, y(v)]), segments);
  const [bracketOpen, knobOpen, springOpen, pistonOpen, cylinderOpen, bodyOpen, needleOpen, nozzleOpen, ringOpen, capOpen] = stackOpen(
    spans([[0.14, 0.32], [0.5, 1.02], [1.1, 1.65], [1.65, 1.9], [1.02, 2.15], [2.15, 3.57], [1.2, 4.1], [3.45, NOZZLE], [3.6, 3.87], [3.8, LONG]]), extension(g, mats, s, down),
  );
  const [baseOpen] = stackOpen(spans([[2.2, 3.62]]), 3.62 + down + bracketOpen);
  const needle = new THREE.Group();
  needle.add(
    part(turn([[0, 1.2], [0.06, 1.2], [0.06, 3.7], [0.04, 3.75], [0.04, 4], [0, 4.1]], 20), mats, 'steel', { label: 'Needle', layer: 'drive', explode: at(needleOpen) }),
    part(turn([[0.06, 1.65], [0.32, 1.65], [0.37, 1.7], [0.37, 1.74], [0.34, 1.76], [0.34, 1.8], [0.37, 1.82], [0.37, 1.9], [0.06, 1.9], [0.06, 1.65]]), mats, 'alu', { label: 'Air piston', layer: 'drive', explode: at(pistonOpen) }),
  );
  const body = part(block(1.08 * s, 1.42 * s, 0.945 * s, 0.1 * s).translate(0, y(2.86), 0), mats, 'alu', { label: 'Gun body', layer: 'housing', explode: at(bodyOpen) });
  body.material = mats.finish('anodized', BLUE);
  const bracket: [number, number][] = [[0.6, 0.14], [-1.36, 0.14], [-1.36, 3.62], [-1.16, 3.62], [-1.16, 0.72], [-0.76, 0.32], [0.6, 0.32]];
  g.add(
    needle,
    body,
    part(plate(outline(bracket.map(([z, v]): [number, number] => [-z * s, y(v)])), 0.9 * s, 0.03 * s).rotateY(Math.PI / 2), mats, 'alu', { label: 'Bracket', layer: 'structure', explode: at(bracketOpen) }),
    part(mergeGeometries([spurGear(0.36 * s, 30, 0.42 * s, 0).translate(0, y(0.8), 0), turn(solidCylinder(0.27, 0.5, 0.62, 0.04))]), mats, 'cap', { label: 'Flow knob', layer: 'housing', explode: at(knobOpen) }),
    part(creased(coil(0.24 * s, 0.03 * s, y(1.12), y(1.63), 5)), mats, 'steel', { label: 'Needle spring', layer: 'drive', explode: at(springOpen) }),
    part(turn([[0.38, 1.02], [0.45, 1.02], [0.48, 1.06], [0.48, 1.6], [0.45, 1.62], [0.45, 1.67], [0.48, 1.69], [0.48, 2.12], [0.45, 2.15], [0.38, 2.15], [0.38, 1.02]]), mats, 'alu', { label: 'Air cylinder', layer: 'housing', explode: at(cylinderOpen) }),
    part(turn([[0.07, 3.45], [0.26, 3.45], [0.26, 3.75], [0.2, 3.8], [0.09, NOZZLE], [0.045, NOZZLE], [0.07, 3.8], [0.07, 3.45]], 32), mats, 'steel', { label: 'Paint nozzle', layer: 'structure', explode: at(nozzleOpen) }),
    part(spurGear(0.52 * s, 48, 0.27 * s, 0.4 * s).translate(0, y(3.735), 0), mats, 'cap', { label: 'Locking ring', layer: 'structure', explode: at(ringOpen) }),
    part(turn([[0.12, 3.9], [0.36, 3.8], [0.47, 3.82], [0.47, 3.94], [0.42, 4.02], [0.14, 4.06], [0.12, 3.9]], 48), mats, 'steel', { label: 'Air cap', layer: 'housing', explode: at(capOpen) }),
    part(mergeGeometries(horns(s, y)), mats, 'brass', { label: 'Air horns', layer: 'housing', explode: at(capOpen) }),
    screwsAt(mats, [[-0.4, 2.36], [0.4, 2.36], [-0.4, 3.36], [0.4, 3.36]].map(([x, v]) => new THREE.Vector3(x * s, y(v), 0.4725 * s)), 0.07 * s, 'z', 1, { label: 'Body screws', layer: 'fastener', explode: at(bodyOpen, 0, 0.5) }),
    part(block(1.08 * s, 1.42 * s, 0.6875 * s, 0.05 * s).translate(0, y(2.91), -0.816 * s), mats, 'alu', { label: 'Connection block', layer: 'structure', explode: at(baseOpen) }),
    ...hoseStub(mats, new THREE.Vector3(0.53 * s, y(3.2), -0.82 * s), s, ['Paint fitting', 'Paint hose'], baseOpen),
    ...hoseStub(mats, new THREE.Vector3(-0.53 * s, y(2.6), -0.82 * s), s, ['Air fitting', 'Air hose'], baseOpen, -1),
    hullBox(0.9 * s, 3.48 * s, 0.2 * s, new THREE.Vector3(0, y(1.88), -1.26 * s)),
    hullBox(0.9 * s, 0.18 * s, 1.96 * s, new THREE.Vector3(0, y(0.23), -0.38 * s)),
    hullBox(1.08 * s, 1.47 * s, 1.63 * s, new THREE.Vector3(0, y(2.885), -0.343 * s)),
    hullCylinder(0.5 * s, y(0.5), reach),
  );
  adapterPlate(g, mats, s);
  const cloud = mist(s, NOZZLE - LONG, SPREAD, FAR);
  const set = (power: number, t: number, room: number) => {
    needle.position.y = -DRAWN * s * power;
    cloud.set(power, t, room);
  };
  set(0, 0, Infinity);
  return { group: g, grip: null, run: { label: 'Spray', lays: { look: 'paint', wide: 2 * SPREAD * (LONG - NOZZLE) * s, spread: 2 * SPREAD, within: FAR * s }, glow: cloud.glow, tint: cloud.tint, set }, reach, payload: null };
};
