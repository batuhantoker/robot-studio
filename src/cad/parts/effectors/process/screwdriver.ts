/** Screwdriver: a motor turns the bit through a gearbox and a torque sensor; all of it rides on a feed screw, which brings the bit down as the screw goes in. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { screwsAt } from '../../../common/fasteners';
import { hullBox, hullCylinder } from '../../../common/hull';
import { type Profile, hollowCylinder, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { pin, torusAbout } from '../../shapes/blocks';
import { casingHalf, casingSlab } from '../../shapes/casing';
import { circle, coil, creased, hexNut, plate, thickAlongY, turned } from '../../shapes/mechanical';
import { lightUp, statusLight } from '../lights';
import { adapterPlate, extension, hoseStub, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to the screw's point, how far the feed brings that down, the screw below its head, and where the feed screw stands. */
const LONG = 5.4, STROKE = 0.9, THREAD = 0.3, FEED = -0.78;
/** Turns a second as it is drawn, and how long a screw takes to go in (s). */
const SPEED = 3, DRIVES = 1.5;

const smooth = (v: number) => { const x = Math.min(Math.max(v, 0), 1); return x * x * (3 - 2 * x); };

/** A ring round the gearbox with a nut for the feed screw behind it. */
function carriage(s: number): THREE.BufferGeometry {
  const a = Math.atan2(0.45, 0.3), c = new THREE.Shape();
  c.moveTo(0.3 * s, 1.02 * s);
  c.lineTo(-0.3 * s, 1.02 * s);
  c.absarc(0, 0, 0.54 * s, Math.PI - a, 2 * Math.PI + a, false);
  c.closePath();
  c.holes.push(circle(0.42 * s), circle(0.09 * s, 0, -FEED * s));
  return thickAlongY(plate(c, 0.32 * s, 0.02 * s, 20));
}

export const screwdriver: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o;
  const at = opening(s), R = reach / s, down = R - LONG, y = (v: number) => (v + down) * s;
  const body = { wide: 1.44 * s, deep: 1.9 * s, round: 0.3 * s, wall: 0.09 * s, back: -0.2 * s };
  const [capOpen, motorOpen, gearOpen, ringOpen, sensorOpen, shaftOpen, frontOpen, bearingOpen, noseOpen, holderOpen, bitOpen, screwOpen] = stackOpen(
    [[0.14, 0.4], [0.5, 1.35], [1.35, 1.8], [1.42, 1.74], [1.8, 2.12], [2.12, 4.3], [3.3, 3.5], [3.36, 3.46], [3.5, 4.35], [4.2, 4.72], [4.6, 5.06], [5, LONG]].map(([a, b]) => [a + down, b + down]),
    extension(g, mats, s, down),
  );
  const sensor: Profile = [[0, 1.8], [0.4, 1.8], [0.4, 1.88], [0.2, 1.9], [0.2, 2.02], [0.4, 2.04], [0.4, 2.12], [0, 2.12]].map(([r, h]) => [r * s, y(h)]);
  const screw: Profile = [[0, 5], [0.15, 5], [0.15, 5.1], [0.055, 5.1], [0.055, 5.32], [0, LONG]].map(([r, h]) => [r * s, y(h)]);
  const turns = [
    part(turned(solidCylinder(0.1 * s, y(2.12), y(4.3), 0.02 * s), 24), mats, 'steel', { label: 'Shaft', layer: 'drive', explode: at(shaftOpen) }),
    part(mergeGeometries([turned(solidCylinder(0.2 * s, y(4.2), y(4.5), 0.03 * s), 32), hexNut(0.36 * s, 0.24 * s, 0.05 * s, y(4.6))]), mats, 'alu', { label: 'Bit holder', layer: 'drive', explode: at(holderOpen) }),
    part(creased(new THREE.CylinderGeometry(0.085 * s, 0.085 * s, 0.46 * s, 6).translate(0, y(4.83), 0)), mats, 'steel', { label: 'Bit', layer: 'drive', explode: at(bitOpen) }),
    part(mergeGeometries([turned(screw, 24), creased(coil(0.06 * s, 0.018 * s, y(5.34), y(5.1), 6))]), mats, 'brass', { label: 'Screw', layer: 'fastener', explode: at(screwOpen) }),
  ];
  // All that the feed brings down.
  const drive = new THREE.Group();
  drive.add(
    ...turns,
    part(turned(solidCylinder(0.42 * s, y(0.5), y(1.35), 0.04 * s)), mats, 'magnet', { label: 'Motor', layer: 'drive', explode: at(motorOpen) }),
    part(turned(solidCylinder(0.42 * s, y(1.35), y(1.8), 0.02 * s)), mats, 'alu', { label: 'Gearbox', layer: 'drive', explode: at(gearOpen) }),
    part(carriage(s).translate(0, y(1.58), 0), mats, 'cap', { label: 'Feed carriage', layer: 'structure', explode: at(ringOpen) }),
    part(turned(sensor), mats, 'steel', { label: 'Torque sensor', layer: 'sensor', explode: at(sensorOpen) }),
  );
  const lamp = statusLight(mats, s, new THREE.Vector3(0.36, 0.78 + down, 0.75), 0.24, at(capOpen, 1.1));
  const feed = mergeGeometries([pin(0.06 * s, 2.25 * s, 'y'), coil(0.065 * s, 0.02 * s, -1.1 * s, 1.1 * s, 20)]);
  const halves = ([1, -1] as const).map((side) =>
    part(casingHalf(body, y(0.4), y(3.3), side), mats, 'shell', { label: side > 0 ? 'Right housing' : 'Left housing', layer: 'housing', explode: at(capOpen, side * 1.1) }));
  g.add(
    drive,
    ...halves,
    lamp,
    part(casingSlab(body, y(0.14), y(0.4)), mats, 'cap', { label: 'Rear cap', layer: 'housing', explode: at(capOpen) }),
    part(pin(0.2 * s, 0.45 * s, 'y').translate(0, y(0.7), FEED * s), mats, 'magnet', { label: 'Feed motor', layer: 'drive', explode: at(capOpen, 0, -1) }),
    part(feed.translate(0, y(2.05), FEED * s), mats, 'steel', { label: 'Feed screw', layer: 'drive', explode: at(capOpen, 0, -1) }),
    screwsAt(mats, [0.75, 1.85, 2.95].map((h) => new THREE.Vector3(0.72 * s, y(h), -0.75 * s)), 0.06 * s, 'x', 1, { label: 'Housing screws', layer: 'fastener', explode: at(capOpen, 1.6) }),
    part(casingSlab(body, y(3.3), y(3.5), 0.24 * s), mats, 'cap', { label: 'Front plate', layer: 'housing', explode: at(frontOpen) }),
    part(torusAbout('y', 0.16 * s, 0.05 * s).translate(0, y(3.41), 0), mats, 'steel', { label: 'Bearing', layer: 'bearing', explode: at(bearingOpen) }),
    part(turned(hollowCylinder(0.43 * s, 0.32 * s, y(3.5), y(4.35), 0.05 * s)), mats, 'cap', { label: 'Nose', layer: 'housing', explode: at(noseOpen) }),
    ...hoseStub(mats, new THREE.Vector3(0.71 * s, y(0.27), body.back), s, ['Connector', 'Cable'], capOpen),
    hullBox(body.wide, 3.36 * s, body.deep, new THREE.Vector3(0, y(1.82), body.back)),
    hullCylinder(0.43 * s, y(3.5), y(4.35)),
    hullCylinder(0.2 * s, y(4.35), reach),
  );
  adapterPlate(g, mats, s);
  const set = (power: number, t: number, room: number) => {
    // Down to the surface and in by the thread; with no surface in reach the bit only turns.
    const way = Math.min(room / s + THREAD, STROKE), near = smooth((STROKE - way) / 0.12);
    drive.position.y = way * near * smooth(t / DRIVES) * smooth(power) * s;
    for (const p of turns) p.rotation.y = 2 * Math.PI * SPEED * t;
    lightUp(lamp, power > 0);
  };
  set(0, 0, Infinity);
  return { group: g, grip: null, run: { label: 'Fasten', lays: { look: 'screw', wide: 0.3 * s, within: (STROKE - THREAD - 0.12) * s, after: DRIVES }, set }, reach, payload: null };
};
