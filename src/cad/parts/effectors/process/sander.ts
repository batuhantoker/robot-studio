/** Orbital sander: a flat motor turns a crank with a counterweight, so that the pad under it runs in small circles while it slowly turns; a skirt draws the dust off. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullBox, hullCylinder } from '../../../common/hull';
import { type Profile, hollowCylinder, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block, pin, torusAbout } from '../../shapes/blocks';
import { circle, plate, thickAlongY, turned } from '../../shapes/mechanical';
import { lightUp, statusRing } from '../lights';
import { adapterPlate, extension, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to abrasive, the pad's radius, the circle it runs in, and how far back the dust port reaches. */
const LONG = 2.1, PAD = 1.49, ORBIT = 0.08, PORT = 2.7;
/** Orbits a second as they are drawn, and turns of the pad in one of them. */
const SPEED = 3, DRIFT = 0.07;
const GRIT = [0.44, 0.25, 0.16, 1];

const HOUSING: Profile = [
  [0, 0.14], [0.96, 0.14], [1.05, 0.2], [1.08, 0.3], [1.08, 0.36], [1.03, 0.39], [1.03, 0.43], [1.08, 0.46], [1.08, 0.54], [1.03, 0.57], [1.03, 0.61], [1.08, 0.64],
  [1.08, 1.18], [1.05, 1.22], [0.97, 1.22], [0.97, 0.26], [0, 0.26],
];
const SKIRT: Profile = [[1.0, 1.22], [1.1, 1.22], [1.13, 1.32], [1.28, 1.42], [1.33, 1.5], [1.33, 1.7], [1.27, 1.7], [1.27, 1.52], [1.08, 1.38], [1.0, 1.34], [1.0, 1.22]];
const BACKING: Profile = [[0, 1.6], [0.42, 1.6], [0.5, 1.72], [1.3, 1.76], [PAD, 1.94], [PAD, 2.03], [0, 2.03]];

/** Half a disc against the pull of the pad, which the crank carries on the other side. */
function counterweight(s: number): THREE.BufferGeometry {
  const c = new THREE.Shape().absarc(0, 0, 0.68 * s, Math.PI / 2, 1.5 * Math.PI, false);
  c.lineTo(0, -0.24 * s);
  c.absarc(0, 0, 0.24 * s, -Math.PI / 2, Math.PI / 2, false);
  c.closePath();
  c.holes.push(circle(0.1 * s));
  return thickAlongY(plate(c, 0.2 * s, 0.02 * s, 24));
}

/** The abrasive, with the holes the dust goes up through. */
function abrasive(s: number): THREE.BufferGeometry {
  const c = new THREE.Shape().absarc(0, 0, PAD * s, 0, Math.PI * 2, false);
  c.holes.push(circle(0.13 * s));
  for (let i = 0; i < 8; i++) c.holes.push(circle(0.1 * s, 0.95 * s * Math.cos((i * Math.PI) / 4), 0.95 * s * Math.sin((i * Math.PI) / 4)));
  return thickAlongY(plate(c, 0.07 * s, 0.01 * s, 40));
}

export const orbitalSander: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o;
  const at = opening(s), down = reach / s - LONG, y = (v: number) => (v + down) * s, turn = (p: Profile) => turned(p.map(([r, v]) => [r * s, y(v)]), 64);
  const [rotorOpen, statorOpen, housingOpen, plateOpen, bearingOpen, crankOpen, weightOpen, skirtOpen, seatOpen, padOpen, gritOpen] = stackOpen(
    [[0.36, 0.86], [0.44, 0.84], [0.14, 1.22], [0.92, 1.02], [0.92, 1.02], [0.5, 1.6], [1.1, 1.3], [1.22, 1.7], [1.48, 1.58], [1.6, 2.03], [2.03, LONG]].map(([a, b]) => [a + down, b + down]),
    extension(g, mats, s, down),
  );
  const crank = new THREE.Group(), pad = new THREE.Group();
  crank.add(
    part(turned(hollowCylinder(0.74 * s, 0.62 * s, y(0.36), y(0.86), 0.04 * s), 64), mats, 'magnet', { label: 'Rotor', layer: 'drive', explode: at(rotorOpen) }),
    part(mergeGeometries([turned(solidCylinder(0.1 * s, y(0.5), y(1.32)), 24), turned(solidCylinder(0.1 * s, y(1.3), y(1.6)), 24).translate(ORBIT * s, 0, 0)]), mats, 'steel', { label: 'Crank', layer: 'drive', explode: at(crankOpen) }),
    part(counterweight(s).translate(0, y(1.2), 0), mats, 'brass', { label: 'Counterweight', layer: 'drive', explode: at(weightOpen) }),
  );
  const paper = part(abrasive(s).translate(0, y(2.065), 0), mats, 'rubber', { label: 'Sanding disc', layer: 'structure', explode: at(gritOpen) });
  paper.material = mats.finish('rubber', GRIT);
  pad.add(
    part(torusAbout('y', 0.17 * s, 0.05 * s).translate(0, y(1.53), 0), mats, 'steel', { label: 'Pad bearing', layer: 'bearing', explode: at(seatOpen) }),
    part(turn(BACKING), mats, 'rubber', { label: 'Backing pad', layer: 'structure', explode: at(padOpen) }),
    paper,
  );
  const port: Profile = [[0.17, 1.12], [0.23, 1.12], [0.23, 2.05], [0.3, 2.2], [0.3, PORT], [0.24, PORT], [0.24, 2.26], [0.17, 2.1], [0.17, 1.12]];
  const lamp = statusRing(mats, s, 1.08, 0.98 + down, at(housingOpen));
  g.add(
    crank,
    pad,
    lamp,
    part(turned(hollowCylinder(0.58 * s, 0.24 * s, y(0.44), y(0.84), 0.05 * s)), mats, 'copper', { label: 'Stator windings', layer: 'drive', explode: at(statorOpen) }),
    part(turn(HOUSING), mats, 'shell', { label: 'Motor housing', layer: 'housing', explode: at(housingOpen) }),
    part(block(1.1 * s, 0.78 * s, 0.8 * s, 0.14 * s).translate(0, y(0.7), -1.36 * s), mats, 'shell', { label: 'Driver housing', layer: 'housing', explode: at(housingOpen, 0, -0.9) }),
    part(pin(0.1 * s, 0.2 * s, 'z').translate(0.3 * s, y(0.7), -1.82 * s), mats, 'brass', { label: 'Connector', layer: 'cable', explode: at(housingOpen, 0, -1.2) }),
    part(turned(hollowCylinder(0.95 * s, 0.2 * s, y(0.92), y(1.02), 0.02 * s), 64), mats, 'alu', { label: 'Motor plate', layer: 'structure', explode: at(plateOpen) }),
    part(torusAbout('y', 0.15 * s, 0.05 * s).translate(0, y(0.97), 0), mats, 'steel', { label: 'Motor bearing', layer: 'bearing', explode: at(bearingOpen) }),
    part(turn(SKIRT), mats, 'cap', { label: 'Dust skirt', layer: 'housing', explode: at(skirtOpen) }),
    part(turned(port.map(([r, v]) => [r * s, v * s])).rotateX(-Math.PI / 2).translate(0, y(1.46), 0), mats, 'cap', { label: 'Dust port', layer: 'housing', explode: at(skirtOpen, 0, -0.7) }),
    hullCylinder(1.1 * s, y(0.14), y(1.22)),
    hullCylinder(1.33 * s, y(1.22), y(1.7)),
    hullCylinder((PAD + ORBIT) * s, y(1.7), reach),
    hullBox(1.1 * s, 0.78 * s, 0.86 * s, new THREE.Vector3(0, y(0.7), -1.39 * s)),
    hullBox(0.6 * s, 0.6 * s, (PORT - 1.2) * s, new THREE.Vector3(0, y(1.46), (-(PORT + 1.2) / 2) * s)),
  );
  adapterPlate(g, mats, s);
  const set = (power: number, t: number) => {
    const a = 2 * Math.PI * SPEED * t;
    crank.rotation.y = a;
    pad.position.set(ORBIT * s * Math.cos(a), 0, -ORBIT * s * Math.sin(a));
    pad.rotation.y = DRIFT * a;
    lightUp(lamp, power > 0);
  };
  set(0, 0);
  return { group: g, grip: null, run: { label: 'Sand', foot: (PAD + ORBIT) * s, set }, reach, payload: null };
};
