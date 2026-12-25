/** Glue dispenser: a cartridge stands beside a small screw pump, which presses the glue out of a nozzle at the speed the arm moves. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullBox, hullCylinder, hullPin } from '../../../common/hull';
import { type Profile, hollowCylinder, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block, pin } from '../../shapes/blocks';
import { lobes } from '../../shapes/casing';
import { circle, coil, creased, hexNut, plate, thickAlongY, turned } from '../../shapes/mechanical';
import { lightUp, statusLight } from '../lights';
import { adapterPlate, extension, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to nozzle tip, how far behind the pump the cartridge stands, its radius, and the bead. */
const LONG = 5.6, APART = 1.55, CAN = 0.6, BEAD = 0.13;
/** Turns of the pump a second, as it is drawn. */
const SPEED = 1.2;
const WHITE = [0.9, 0.9, 0.88, 1], AMBER = [0.76, 0.42, 0.08, 1];

/** A slab round the pump and the cartridge, with a hole for each. */
function slab(s: number, [a, b]: [number, number], [boreA, boreB]: [number, number], y0: number, y1: number): THREE.BufferGeometry {
  const c = lobes(a * s, b * s, APART * s);
  c.holes.push(circle(boreA * s));
  if (boreB) c.holes.push(circle(boreB * s, 0, APART * s));
  return thickAlongY(plate(c, y1 - y0, 0.03 * s, 28)).translate(0, (y0 + y1) / 2, 0);
}

export const glueDispenser: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o;
  const at = opening(s), down = reach / s - LONG, y = (v: number) => (v + down) * s;
  const spans = (list: [number, number][]) => list.map(([a, b]): [number, number] => [a + down, b + down]);
  const turn = (p: Profile, segments?: number) => turned(p.map(([r, v]) => [r * s, y(v)]), segments);
  const [bracketOpen, motorOpen, gearOpen, couplingOpen, screwOpen, baseOpen, seatOpen, nozzleOpen] = stackOpen(
    spans([[0.14, 0.32], [0.32, 1.55], [1.55, 2.2], [2.2, 2.75], [2.7, 3.7], [2.9, 3.8], [3.8, 4.1], [3.95, LONG]]), extension(g, mats, s, down),
  );
  const [capOpen, plungerOpen, canOpen] = stackOpen(spans([[0.32, 0.72], [0.8, 1.05], [0.5, 3.2]]), bracketOpen + 0.32 + down);
  // The cartridge and what is in it open further back, clear of the pump.
  const back = (open: number) => at(open, 0, -1.1), behind = (geometry: THREE.BufferGeometry) => geometry.translate(0, 0, -APART * s);
  const white = mats.finish('plastic', WHITE), painted = (mesh: THREE.Mesh, finish: THREE.Material) => Object.assign(mesh, { material: finish });
  const turns = [
    part(mergeGeometries([turn(hollowCylinder(0.24, 0.1, 2.2, 2.42, 0.02)), turn(hollowCylinder(0.24, 0.1, 2.53, 2.75, 0.02)), creased(coil(0.17 * s, 0.045 * s, y(2.38), y(2.57), 3))]), mats, 'alu', { label: 'Coupling', layer: 'drive', explode: at(couplingOpen) }),
    part(mergeGeometries([turn(solidCylinder(0.1, 2.7, 3.7), 24), creased(coil(0.12 * s, 0.05 * s, y(3.66), y(3), 4))]), mats, 'steel', { label: 'Pump screw', layer: 'drive', explode: at(screwOpen) }),
  ];
  const plunger = new THREE.Group();
  plunger.add(part(behind(turn([[0, 0.8], [0.3, 0.8], [0.34, 0.95], [0.55, 0.95], [0.55, 1.05], [0, 1.05]])), mats, 'cap', { label: 'Plunger', layer: 'drive', explode: back(plungerOpen) }));
  const lamp = statusLight(mats, s, new THREE.Vector3(0, 0.6 + down, 0.51), 0.26, at(motorOpen));
  g.add(
    ...turns,
    plunger,
    lamp,
    part(slab(s, [0.7, 0.72], [0.1, 0], y(0.14), y(0.32)), mats, 'alu', { label: 'Bracket', layer: 'structure', explode: at(bracketOpen) }),
    part(block(1.02 * s, 1.23 * s, 1.02 * s, 0.12 * s).translate(0, y(0.935), 0), mats, 'cap', { label: 'Pump motor', layer: 'drive', explode: at(motorOpen) }),
    part(pin(0.1 * s, 0.24 * s, 'x').translate(0.6 * s, y(0.95), 0), mats, 'brass', { label: 'Connector', layer: 'cable', explode: at(motorOpen, 0.4) }),
    part(turn(solidCylinder(0.44, 1.55, 2.2, 0.03)), mats, 'alu', { label: 'Gearbox', layer: 'drive', explode: at(gearOpen) }),
    part(mergeGeometries([slab(s, [0.54, 0.74], [0.2, CAN], y(2.9), y(3.25)), slab(s, [0.54, 0.74], [0.2, 0], y(3.25), y(3.8))]), mats, 'alu', { label: 'Pump housing', layer: 'housing', explode: at(baseOpen) }),
    part(mergeGeometries([turn(hollowCylinder(0.22, 0.08, 3.9, 4.1, 0.02)), hexNut(0.62 * s, 0.14 * s, 0.09 * s, y(3.87))]), mats, 'brass', { label: 'Nozzle seat', layer: 'structure', explode: at(seatOpen) }),
    painted(part(turn([[0.1, 3.95], [0.27, 3.95], [0.27, 4.2], [0.2, 4.24], [0.055, LONG], [0.03, LONG], [0.14, 4.24], [0.1, 3.95]], 36), mats, 'shell', { label: 'Nozzle', layer: 'housing', explode: at(nozzleOpen) }), white),
    part(behind(turn([[0, 0.32], [0.6, 0.32], [0.7, 0.38], [0.7, 0.68], [0.66, 0.72], [0, 0.72]])), mats, 'cap', { label: 'Cartridge cap', layer: 'housing', explode: back(capOpen) }),
    painted(part(behind(turn([[0.56, 0.5], [CAN, 0.5], [CAN, 3.1], [0.5, 3.2], [0, 3.2], [0, 3.14], [0.48, 3.14], [0.56, 3.06], [0.56, 0.5]])), mats, 'shell', { label: 'Cartridge', layer: 'housing', explode: back(canOpen) }), white),
    painted(part(behind(turn(hollowCylinder(CAN + 0.012, CAN, 1.05, 2.65))), mats, 'shell', { label: 'Label', layer: 'housing', explode: back(canOpen) }), mats.finish('plastic', AMBER)),
    hullBox(1.02 * s, 2.1 * s, 1.02 * s, new THREE.Vector3(0, y(1.2), 0)),
    hullPin(0.72 * s, 3.7 * s, 'y', new THREE.Vector3(0, y(1.99), -APART * s)),
    hullBox(1.1 * s, 0.9 * s, (APART + 0.5) * s, new THREE.Vector3(0, y(3.35), (-(APART - 0.5) / 2) * s)),
    hullCylinder(0.3 * s, y(3.8), reach),
  );
  adapterPlate(g, mats, s);
  // The glue between the nozzle and the surface.
  const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.05 * s, 1, 16).translate(0, 0.5, 0), new THREE.MeshPhysicalMaterial({ color: '#df8f23', roughness: 0.22, clearcoat: 1 }));
  const within = 0.6 * s;
  const set = (power: number, t: number, room: number) => {
    for (const p of turns) p.rotation.y = 2 * Math.PI * SPEED * t;
    // A cartridge lasts minutes; the plunger ends short of its floor.
    plunger.position.y = 1.9 * (1 - Math.exp(-t / 90)) * s;
    strand.visible = power > 0.5 && room <= within;
    if (strand.visible) strand.scale.y = room;
    lightUp(lamp, power > 0);
  };
  set(0, 0, Infinity);
  return { group: g, grip: null, run: { label: 'Glue', lays: { look: 'glue', wide: BEAD * s, within }, glow: strand, set }, reach, payload: null };
};
