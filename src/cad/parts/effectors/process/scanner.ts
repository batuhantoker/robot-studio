/** Laser scanner: a projector lays lines of light across a part and two cameras beside it see how they bend. A tracker follows the dots on its frame, so that it knows where each picture was taken. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullBox, hullCylinder } from '../../../common/hull';
import { type Profile, solidCylinder } from '../../../common/lathe';
import { yTo } from '../../../common/orient';
import { part } from '../../../common/part';
import { block, pin, torusAbout } from '../../shapes/blocks';
import { turned } from '../../shapes/mechanical';
import { rays } from '../laser';
import { lensLight, lightUp, statusLight } from '../lights';
import { adapterPlate, extension, hoseStub, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to projector, how far to its side each camera is and how far back, and how it is turned in to see what the light falls on (rad). */
const LONG = 6.4, SIDE = 2.2, EYE = 4.8, TURNED = 0.24;
/** What it sees at once from so far off, along and across the line of its cameras, and how far off it still sees sharply (m). */
const SEES = { wide: 0.31, long: 0.35, off: 0.3, far: 0.425 };
/** The corners of its frame: four at the back, eight round the front, so far out and so far along. */
const REAR = { r: 2, y: 2 }, FRONT = { r: 3.3, y: 5.3 };
const TUBE = 0.1, HUB = 0.4;
const GLASS = [0.05, 0.08, 0.2, 1], BLUE = [0.1, 0.32, 0.75, 1], WHITE = [0.97, 0.98, 1, 1];

const CAMERA: Profile = [[0, -1.05], [0.5, -1.05], [0.62, -0.95], [0.7, -0.8], [0.7, 0.86], [0.63, 0.95], [0.5, 0.95], [0.44, 0.7], [0, 0.7]];
const LENS: Profile = [[0, 0.88], [0.18, 0.86], [0.33, 0.8], [0.44, 0.7], [0, 0.7]];
const PROJECTOR: Profile = [[0, 4.6], [0.68, 4.6], [0.68, 5.55], [0.56, 5.75], [0.56, 6.32], [0.48, LONG], [0.34, LONG], [0.3, 6.22], [0, 6.22]];

const corner = ({ r, y }: { r: number; y: number }, turn: number) => new THREE.Vector3(r * Math.cos(turn), y, r * Math.sin(turn));
const onto = (g: THREE.BufferGeometry, at: THREE.Vector3, axis: THREE.Vector3) => g.applyQuaternion(yTo(axis)).translate(at.x, at.y, at.z);

/** Tubes from corner to corner with a disc on each, and the dots on those; in tool sizes. */
function frame(): { tubes: THREE.BufferGeometry; dots: THREE.BufferGeometry } {
  const rear = [1, 3, 5, 7].map((k) => corner(REAR, (k * Math.PI) / 4)), front = Array.from({ length: 8 }, (_, k) => corner(FRONT, ((k + 0.5) * Math.PI) / 4));
  const lines = [
    ...rear.flatMap((p, k) => [[p, rear[(k + 1) % 4]], [p, front[2 * k]], [p, front[2 * k + 1]], [p, new THREE.Vector3(0.6 * p.x, p.y, 0.6 * p.z)]]),
    ...front.map((p, k) => [p, front[(k + 1) % 8]]),
  ];
  const out = (p: THREE.Vector3) => new THREE.Vector3(p.x, 0, p.z).normalize(), all = [...rear, ...front];
  return {
    tubes: mergeGeometries([
      ...lines.map(([a, b]) => onto(pin(TUBE, a.distanceTo(b), 'y', 14), a.clone().lerp(b, 0.5), b.clone().sub(a))),
      ...all.map((p) => onto(turned(solidCylinder(HUB, -0.12, 0.12, 0.05), 32).deleteAttribute('uv'), p, out(p))),
    ].map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute('uv'))),
    dots: mergeGeometries(all.map((p) => onto(pin(0.2, 0.02, 'y'), p.clone().addScaledVector(out(p), 0.125), out(p)))),
  };
}

export const laserScanner: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o;
  const at = opening(s), down = reach / s - LONG, y = (v: number) => (v + down) * s, turn = (p: Profile, segments = 40) => turned(p.map(([r, v]) => [r * s, y(v)]), segments);
  const spans = (list: [number, number][]) => list.map(([a, b]): [number, number] => [a + down, b + down]);
  const [mountOpen, boardOpen, bodyOpen, barOpen, laserOpen, projectorOpen, windowOpen] = stackOpen(spans([[0.14, 1.1], [1.4, 4.2], [1.1, 4.6], [4.55, 5.1], [4.7, 6], [4.6, LONG], [6.22, 6.3]]), extension(g, mats, s, down));
  const { tubes, dots } = frame(), placed = (made: THREE.BufferGeometry) => made.translate(0, down, 0).scale(s, s, s);
  const targets = part(placed(dots), mats, 'shell', { label: 'Reflective dots', layer: 'sensor', explode: at(mountOpen) });
  targets.material = mats.finish('plastic', WHITE);
  const window = part(turn([[0, 6.22], [0.3, 6.22], [0.3, 6.3], [0, 6.3]]), mats, 'cap', { label: 'Projector window', layer: 'sensor', explode: at(windowOpen), material: 'glass' });
  window.material = mats.finish('paint', BLUE);
  const lamp = statusLight(mats, s, new THREE.Vector3(0, 3.3 + down, 1.2), 0.9, at(bodyOpen)), rings: THREE.Mesh[] = [];
  for (const side of [1, -1]) {
    /** From along a camera's own axis, `v` tool sizes from its middle. */
    const eye = (made: THREE.BufferGeometry) => made.rotateZ(side * TURNED).translate(side * SIDE * s, y(EYE), 0), eyes = (p: Profile) => eye(turned(p.map(([r, v]) => [r * s, v * s]), 40)), off = (more: number) => at(barOpen + more, 0.9 * side);
    const lens = part(eyes(LENS), mats, 'cap', { label: 'Lens', layer: 'sensor', explode: off(1.6), material: 'glass' }), ring = lensLight(mats, eye(torusAbout('y', 0.57 * s, 0.045 * s).translate(0, 0.95 * s, 0)), off(2));
    lens.material = mats.finish('paint', GLASS);
    rings.push(ring);
    g.add(
      part(eyes(CAMERA), mats, 'cap', { label: 'Camera', layer: 'housing', explode: off(1) }),
      part(eye(block(0.62 * s, 0.1 * s, 0.62 * s).translate(0, -0.4 * s, 0)), mats, 'pcb', { label: 'Image sensor', layer: 'sensor', explode: off(0.4) }),
      lens,
      ring,
    );
  }
  g.add(
    part(placed(tubes), mats, 'cap', { label: 'Frame', layer: 'structure', explode: at(mountOpen) }),
    targets,
    part(turn([[0, 0.14], [0.86, 0.14], [0.86, 0.3], [0.6, 0.5], [0.6, 0.86], [0.88, 1.02], [0.88, 1.1], [0, 1.1]]), mats, 'alu', { label: 'Mount', layer: 'structure', explode: at(mountOpen) }),
    part(block(1.5 * s, 2.8 * s, 0.1 * s).translate(0, y(2.8), 0.3 * s), mats, 'pcb', { label: 'Processor board', layer: 'sensor', explode: at(boardOpen) }),
    part(block(2 * s, 3.5 * s, 2.4 * s, 0.28 * s).translate(0, y(2.85), 0), mats, 'shell', { label: 'Scanner housing', layer: 'housing', explode: at(bodyOpen) }),
    part(mergeGeometries(Array.from({ length: 8 }, (_, i) => block(1.5 * s, 0.1 * s, 0.3 * s).translate(0, y(1.7 + 0.32 * i), -1.25 * s))), mats, 'alu', { label: 'Cooling fins', layer: 'structure', explode: at(bodyOpen, 0, -0.6) }),
    part(block(4.4 * s, 0.55 * s, 1.05 * s, 0.12 * s).translate(0, y(4.825), 0), mats, 'magnet', { label: 'Camera bar', layer: 'structure', explode: at(barOpen) }),
    part(turn(solidCylinder(0.34, 4.7, 6, 0.06)), mats, 'brass', { label: 'Laser', layer: 'drive', explode: at(laserOpen) }),
    part(turn(PROJECTOR), mats, 'cap', { label: 'Projector', layer: 'housing', explode: at(projectorOpen) }),
    window,
    lamp,
    ...hoseStub(mats, new THREE.Vector3(s, y(1.55), 0), s, ['Connector', 'Cable'], bodyOpen),
    hullCylinder(0.9 * s, y(0.14), y(1.1)),
    hullBox(2 * s, 3.5 * s, 2.62 * s, new THREE.Vector3(0, y(2.85), -0.1 * s)),
    hullCylinder(2.55 * s, y(1.6), y(3)),
    hullCylinder(3.05 * s, y(3), y(4.3)),
    hullCylinder(3.45 * s, y(4.3), y(5.7)),
    hullBox(5.9 * s, (LONG - 4.2) * s, 1.4 * s, new THREE.Vector3(0, y((4.2 + LONG) / 2), 0)),
  );
  adapterPlate(g, mats, s);
  const light = rays(SEES);
  const set = (power: number, t: number, room: number) => {
    for (const l of [lamp, ...rings]) lightUp(l, power > 0);
    light.set(power, t, room);
  };
  set(0, 0, Infinity);
  return { group: g, grip: null, run: { label: 'Scan', sees: SEES, glow: light.glow, set }, reach, payload: null };
};
