/** Spot welding gun: a servo presses two copper electrodes on the sheets from either side, and a strong current melts a spot between them. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPOT } from '../../../../core/robot/effectors/spot';
import { screwsAt } from '../../../common/fasteners';
import { hullBox, hullCylinder } from '../../../common/hull';
import { type Profile, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block, pin } from '../../shapes/blocks';
import { circle, creased, outline, plate, turned } from '../../shapes/mechanical';
import { adapterPlate, extension, hoseStub, opening, stackOpen, toolFrame } from '../mount';
import { GONE, sparks } from '../sparks';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to the spot, how far the electrodes stand open, and where the arm round the sheet's edge begins and ends. */
export const LONG = 4.5, OPEN = 0.6;
const BACK = [2.95, 3.6], FOOT = [5.52, 6.2];
/** The electrodes are on the sheet before the current comes (s). */
export const SHUT = SPOT.shuts;

const CRADLE: [number, number][] = [[-0.62, 0.5], [1.5, 0.5], [3.3, 0.86], [3.66, 1.24], [3.66, 3.3], [2.7, 3.3], [2.2, 2.72], [0.72, 2.72], [0.5, 3.05], [-0.5, 3.05], [-0.62, 2.9]];
const ARM: [number, number][] = [[BACK[0], 2.75], [BACK[1], 2.75], [BACK[1], 5.75], [3.15, FOOT[1]], [0.86, 6.06], [0.86, 5.66], [2.6, FOOT[0]], [BACK[0], 5.2]];
/** Both arms are full of holes, as they have to be light. */
const HOLES = { cradle: [[0.95, 1.1, 0.2], [0.95, 1.9, 0.26], [1.75, 2.35, 0.2], [2.45, 1.65, 0.42], [3.25, 2.55, 0.18]], arm: [[3.28, 3.6, 0.16], [3.28, 4.1, 0.16], [3.28, 4.6, 0.16], [3.26, 5.1, 0.16], [2.45, 5.85, 0.14], [1.95, 5.85, 0.13], [1.45, 5.85, 0.12]] } as const;

export const weldGun: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o;
  const at = opening(s), down = reach / s - LONG, y = (v: number) => (v + down) * s;
  const turn = (p: Profile, segments = 32) => turned(p.map(([r, v]) => [r * s, y(v)]), segments);
  const cut = (pts: [number, number][], holes: readonly (readonly [number, number, number])[], thick: number) => {
    const shape = outline(pts.map(([x, v]) => [x * s, y(v)]));
    shape.holes.push(...holes.map(([x, v, r]) => circle(r * s, x * s, y(v))));
    return plate(shape, thick * s, 0.03 * s, 14);
  };
  const [bracketOpen, servoOpen, ramOpen, upperOpen, lowerOpen] = stackOpen(
    [[0.14, 0.5], [0.5, 2.9], [2.7, 3.4], [3.1, LONG], [LONG, FOOT[1]]].map(([a, b]) => [a + down, b + down]), extension(g, mats, s, down),
  );
  // What the servo moves.
  const moves = new THREE.Group();
  moves.add(
    part(turn(solidCylinder(0.2, 2.7, 3.4, 0.03)), mats, 'steel', { label: 'Ram', layer: 'drive', explode: at(ramOpen) }),
    part(turn([[0, 3.1], [0.3, 3.1], [0.32, 3.14], [0.32, 3.5], [0.2, 3.62], [0.17, 4.16], [0.15, 4.2], [0.15, 4.36], [0.06, LONG], [0, LONG]]), mats, 'copper', { label: 'Upper electrode', layer: 'drive', explode: at(upperOpen) }),
  );
  const bend = new THREE.CatmullRomCurve3([[1.1, 5.86], [0.62, 5.84], [0.2, 5.7], [0.02, 5.36], [0, 4.98], [0, 4.7]].map(([x, v]) => new THREE.Vector3(x * s, y(v), 0)));
  const tip = turn([[0, 4.52], [0.06, 4.52], [0.15, 4.66], [0.15, 4.86], [0, 4.86]]);
  g.add(
    moves,
    part(block(2.1 * s, 0.36 * s, 1.36 * s, 0.05 * s).translate(0.36 * s, y(0.32), 0), mats, 'alu', { label: 'Gun bracket', layer: 'structure', explode: at(bracketOpen) }),
    part(mergeGeometries([block(0.86 * s, 1.9 * s, 0.86 * s, 0.09 * s).translate(0, y(1.5), 0), block(0.72 * s, 0.4 * s, 0.72 * s, 0.05 * s).translate(0, y(2.68), 0)]), mats, 'shell', { label: 'Servo cylinder', layer: 'drive', explode: at(servoOpen) }),
    part(block(1.9 * s, 1.95 * s, 1.02 * s, 0.08 * s).translate(2.35 * s, y(1.92), 0), mats, 'magnet', { label: 'Transformer', layer: 'drive', explode: at(servoOpen, 2.4) }),
    part(creased(mergeGeometries([-0.24, 0, 0.24].map((z) => block(1.2 * s, 0.09 * s, 0.16 * s, 0.02 * s).translate(0.8 * s, y(2.88), z * s)))), mats, 'copper', { label: 'Copper shunt', layer: 'cable', explode: at(servoOpen, 1.2) }),
    ...([1, -1] as const).flatMap((side) => [
      part(cut(CRADLE, HOLES.cradle, 0.12).translate(0, 0, side * 0.62 * s), mats, 'alu', { label: side > 0 ? 'Right cradle plate' : 'Left cradle plate', layer: 'structure', explode: at(servoOpen, 0, side * 1.5) }),
      screwsAt(mats, [[-0.36, 0.78], [-0.36, 2.6], [0.36, 0.78], [1.6, 1.12], [3.1, 1.12], [3.42, 1.6], [3.1, 3.02], [3.42, 3.02]].map(([x, v]) => new THREE.Vector3(x * s, y(v), side * 0.68 * s)), 0.075 * s, 'z', side, { label: 'Cradle screws', layer: 'fastener', explode: at(servoOpen, 0, side * 2) }),
    ]),
    part(cut(ARM, HOLES.arm, 0.5), mats, 'alu', { label: 'Lower arm', layer: 'structure', explode: at(lowerOpen, 1.4) }),
    part(mergeGeometries([creased(new THREE.TubeGeometry(bend, 28, 0.15 * s, 16)).deleteAttribute('uv'), tip.deleteAttribute('uv')]), mats, 'copper', { label: 'Lower electrode', layer: 'drive', explode: at(lowerOpen) }),
    part(pin(0.23 * s, 0.34 * s, 'x').translate(0.8 * s, y(5.86), 0), mats, 'brass', { label: 'Electrode clamp', layer: 'structure', explode: at(lowerOpen, 0.7) }),
    ...hoseStub(mats, new THREE.Vector3(3.6 * s, y(1.5), 0.3 * s), s, ['Power socket', 'Power cable'], servoOpen),
    ...hoseStub(mats, new THREE.Vector3(3.6 * s, y(2.1), -0.3 * s), s, ['Water fitting', 'Water hose'], servoOpen),
    hullBox(4.3 * s, 2.8 * s, 1.5 * s, new THREE.Vector3(1.52 * s, y(1.9), 0)),
    hullBox((BACK[1] - BACK[0]) * s, (FOOT[1] - 3.3) * s, 0.5 * s, new THREE.Vector3(((BACK[0] + BACK[1]) / 2) * s, y((FOOT[1] + 3.3) / 2), 0)),
    hullBox((BACK[0] + 0.1) * s, (FOOT[1] - FOOT[0]) * s, 0.5 * s, new THREE.Vector3(((BACK[0] - 0.1) / 2) * s, y((FOOT[0] + FOOT[1]) / 2), 0)),
    hullCylinder(0.32 * s, y(3.05), y(3.9)),
  );
  adapterPlate(g, mats, s);
  const fly = sparks();
  const set = (power: number, t: number) => {
    moves.position.y = -OPEN * s * (1 - power);
    fly.set(t - SHUT);
  };
  set(0, 0);
  return { group: g, grip: null, run: { label: 'Weld', lays: { look: 'weld', wide: 0.08 * s, within: OPEN * s, after: GONE }, behind: (FOOT[1] - LONG) * s, glow: fly.glow, set }, reach, payload: null };
};
