/** Wheel gripper: three jaws go round a unit's wheel from the front and hold it by its tire, and five nut runners between them turn all its nuts at once. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { copiesAt, screwsAt } from '../../../common/fasteners';
import { hullBox, hullCylinder } from '../../../common/hull';
import { type Profile, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block, pin, torusAbout } from '../../shapes/blocks';
import { circle, coil, creased, plate, spider, thickAlongY, turned } from '../../shapes/mechanical';
import { lensLight, lightUp, statusRing } from '../lights';
import { adapterPlate, extension, hoseStub, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to the tips of the jaws, how far these are past the wheel's outer face, half as wide as the wheel is, how far open jaws stand off it, and how far its nuts are from the middle. */
const LONG = 3.72, DEEP = 0.84, WHEEL = 2.48, OPENS = 0.064, NUTS = 0.36;
const FACE = LONG - DEEP;
/** Where the mounting plate ends, the base plate begins and ends, its rails end and the sleds on them; and how far the sockets reach into the wheel. */
const TOP = 0.34, BASE = 1.88, RAILS = 2.08, SLEDS = 2.17, FEET = 2.42, IN = 0.225;
/** A jaw goes so far round the tire to either side (rad), and this is how thick it is with its pad. */
const HALF = 0.18, THICK = 0.192, PAD = 0.064;
const THIRD = (2 * Math.PI) / 3;

/** A piece of a ring about the middle, `half` to either side of +x. */
function sector(inner: number, outer: number, half: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, -half, half, false);
  shape.absarc(0, 0, inner, half, -half, true);
  shape.closePath();
  return shape;
}

export const wheelGripper: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o, at = opening(s), down = reach / s - LONG, y = (v: number) => (v + down) * s;
  const v3 = (x: number, v: number, z: number) => new THREE.Vector3(x * s, y(v), z * s);
  const turn = (p: Profile, segments = 28) => turned(p.map(([r, v]) => [r * s, y(v)]), segments);
  const flat = (shape: THREE.Shape, from: number, to: number, curve = 24) => thickAlongY(plate(shape, (to - from) * s, 0.02 * s, curve)).translate(0, y((from + to) / 2), 0);
  const round = (n: number, r: number, first = 0) => Array.from({ length: n }, (_, k) => { const a = first + (2 * Math.PI * k) / n; return new THREE.Vector3(r * s * Math.cos(a), 0, -r * s * Math.sin(a)); });
  const after = extension(g, mats, s, down);
  const [topOpen, cageOpen, baseOpen, railOpen, sledOpen, jawOpen] = stackOpen([[0.14, TOP], [TOP, BASE], [BASE, RAILS], [RAILS, SLEDS], [SLEDS, FEET], [FEET, LONG]].map(([a, b]) => [a + down, b + down]), after);
  const [shaftOpen, socketOpen] = stackOpen([[RAILS, 2.74], [2.74, FACE + IN]].map(([a, b]) => [a + down, b + down]), RAILS + down + baseOpen);
  const base = spider(1.2 * s, 2.95 * s, 0.94 * s, 0.09 * s);
  base.holes.push(...round(5, NUTS).map((p) => circle(0.09 * s, p.x, -p.z)), ...round(3, 1.62).flatMap((p) => [circle(0.22 * s, p.x, -p.z)]));
  const cage: Profile = [[0, TOP], [0.12, TOP], [0.12, BASE], [0, BASE]];
  const motor: Profile = [[0, 0.5], [0.13, 0.5], [0.18, 0.55], [0.18, 1.32], [0, 1.32]], sensor: Profile = [[0, 1.32], [0.165, 1.32], [0.165, 1.4], [0.13, 1.42], [0.13, 1.7], [0.17, 1.72], [0.17, BASE], [0, BASE]];
  const socket: Profile = [[0, 2.74], [0.075, 2.74], [0.105, 2.79], [0.105, FACE + IN], [0.07, FACE + IN], [0.07, 2.98], [0, 2.98]];
  const ring = statusRing(mats, s, 1.26, (0.14 + TOP) / 2 + down, at(topOpen)), eye = v3(0.5, 0, -0.86).setY(0);
  g.add(
    part(turn([[0, 0.14], [1.22, 0.14], [1.25, 0.17], [1.25, TOP - 0.03], [1.22, TOP], [0, TOP]], 48), mats, 'alu', { label: 'Mounting plate', layer: 'structure', explode: at(topOpen) }),
    ring,
    copiesAt(turn(cage), mats, 'alu', round(3, 1.02, Math.PI / 3), { label: 'Post', layer: 'structure', explode: at(cageOpen) }),
    copiesAt(turn(motor), mats, 'magnet', round(5, NUTS), { label: 'Nut runner motor', layer: 'drive', explode: at(cageOpen) }),
    copiesAt(turn(sensor), mats, 'steel', round(5, NUTS), { label: 'Gearbox with torque sensor', layer: 'drive', explode: at(cageOpen) }),
    part(flat(base, BASE, RAILS), mats, 'alu', { label: 'Base plate', layer: 'structure', explode: at(baseOpen) }),
    copiesAt(mergeGeometries([turn(solidCylinder(0.06, RAILS, 2.76)), creased(coil(0.085 * s, 0.016 * s, y(RAILS + 0.02), y(2.72), 9))]), mats, 'steel', round(5, NUTS), { label: 'Spindle with spring', layer: 'drive', explode: at(shaftOpen) }),
    copiesAt(turn(socket), mats, 'cap', round(5, NUTS), { label: 'Socket', layer: 'drive', explode: at(socketOpen) }),
    part(block(0.42 * s, 0.4 * s, 0.42 * s, 0.05 * s).translate(eye.x, y(RAILS + 0.2), eye.z), mats, 'shell', { label: 'Camera', layer: 'sensor', explode: at(railOpen) }),
    part(turn([[0, RAILS + 0.4], [0.13, RAILS + 0.4], [0.13, RAILS + 0.5], [0.1, RAILS + 0.5], [0.08, RAILS + 0.46], [0, RAILS + 0.46]]).translate(eye.x, 0, eye.z), mats, 'cap', { label: 'Lens', layer: 'sensor', explode: at(railOpen) }),
    lensLight(mats, torusAbout('y', 0.17 * s, 0.022 * s).translate(eye.x, y(RAILS + 0.41), eye.z), at(railOpen)),
    part(block(0.7 * s, 1.1 * s, 0.9 * s, 0.06 * s).translate(-1.32 * s, y(1.1), 0), mats, 'shell', { label: 'Junction box', layer: 'housing', explode: at(cageOpen, -0.6) }),
    ...hoseStub(mats, v3(-1.67, 0.85, 0), s, ['Cable gland', 'Cable'], cageOpen, -1),
    hullCylinder(1.26 * s, y(0.14), y(BASE)), hullCylinder(1.22 * s, y(BASE), y(FEET)), hullCylinder((NUTS + 0.11) * s, y(FEET), y(FACE + IN)), hullBox(0.9 * s, 1.1 * s, 0.9 * s, v3(-1.42, 1.1, 0)),
  );
  const pads = [0.3, 0.12].map((v) => flat(sector((WHEEL + 0.012) * s, (WHEEL + PAD) * s, HALF), LONG - 0.04 - v, LONG - 0.04 - v + 0.14)), back = flat(sector((WHEEL + 0.03) * s, (WHEEL + PAD) * s, HALF), LONG - 0.62, LONG - 0.03);
  const blade = flat(sector((WHEEL + PAD) * s, (WHEEL + THICK) * s, HALF), FEET, LONG), foot = block(0.76 * s, 0.2 * s, 0.86 * s, 0.03 * s).translate(2.26 * s, y(FEET + 0.1), 0);
  const jaws = [0, 1, 2].map((k) => {
    const arm = new THREE.Group(), jaw = new THREE.Group(), open = (v: number, x = 0) => at(v, x);
    arm.rotation.y = k * THIRD;
    jaw.userData.moves = true;
    jaw.add(
      part(block(0.84 * s, (FEET - SLEDS) * s, 0.84 * s, 0.03 * s).translate(2.3 * s, y((SLEDS + FEET) / 2), 0), mats, 'cap', { label: 'Sled', layer: 'drive', explode: open(sledOpen, 0.5) }),
      part(mergeGeometries([blade.clone(), foot.clone()].map((b) => (b.index ? b.toNonIndexed() : b).deleteAttribute('uv'))), mats, 'alu', { label: 'Jaw', layer: 'structure', explode: open(jawOpen, 0.9) }),
      part(mergeGeometries([...pads, back].map((b) => b.clone())), mats, 'rubber', { label: 'Jaw pad', layer: 'structure', explode: open(jawOpen, 0.4) }),
      copiesAt(pin(0.09 * s, (FACE - FEET - 0.2) * s, 'y'), mats, 'rubber', [-0.24, 0.24].map((z) => v3(2.2, (FACE + FEET + 0.2) / 2, z)), { label: 'Stop', layer: 'structure', explode: open(jawOpen, 0.9) }),
      screwsAt(mats, [[2.02, -0.3], [2.02, 0.3], [2.42, 0]].map(([x, z]) => v3(x, FEET + 0.2, z)), 0.05 * s, 'y', 1, { label: 'Jaw screws', layer: 'fastener', explode: open(jawOpen, 0.9) }),
      hullBox(0.84 * s, (FEET - SLEDS + 0.2) * s, 0.86 * s, v3(2.3, (SLEDS + FEET + 0.2) / 2, 0)), hullBox(0.24 * s, (LONG - FEET) * s, 0.96 * s, v3(WHEEL + 0.08, (LONG + FEET) / 2, 0)),
    );
    arm.add(
      jaw,
      copiesAt(block(1.55 * s, (SLEDS - RAILS) * s, 0.13 * s, 0.02 * s), mats, 'steel', [-0.28, 0.28].map((z) => v3(2.12, (RAILS + SLEDS) / 2, z)), { label: 'Rail', layer: 'bearing', explode: open(railOpen) }),
      part(pin(0.17 * s, 1.1 * s, 'x').translate(2.05 * s, y(1.66), 0), mats, 'alu', { label: 'Jaw cylinder', layer: 'drive', explode: open(cageOpen, 0.7) }),
      copiesAt(block(0.16 * s, 0.38 * s, 0.42 * s, 0.03 * s), mats, 'cap', [1.42, 2.68].map((x) => v3(x, 1.68, 0)), { label: 'Cylinder end', layer: 'drive', explode: open(cageOpen, 0.7) }),
      hullBox(1.8 * s, (SLEDS - 1.46) * s, 0.94 * s, v3(2.08, (SLEDS + 1.46) / 2, 0)),
    );
    g.add(arm);
    return jaw;
  });
  adapterPlate(g, mats, s);
  const grip = {
    min: 2 * WHEEL * s, max: 2 * (WHEEL + OPENS) * s, rest: 2 * (WHEEL + OPENS) * s, takes: 'three' as const, deep: DEEP * s, bolts: true as const,
    set(gap: number) {
      for (const jaw of jaws) jaw.position.x = gap / 2 - WHEEL * s;
      lightUp(ring, gap <= 2 * (WHEEL + OPENS / 2) * s);
    },
  };
  grip.set(grip.rest);
  return { group: g, grip, reach, payload: null };
};
