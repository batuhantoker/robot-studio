/** Vacuum pad: two pumps on a flat frame that shares their vacuum out over fifteen bellows cups, one of them in the middle for small parts. */
import * as THREE from 'three';
import { copiesAt, screwsAt } from '../../../common/fasteners';
import { hullBox } from '../../../common/hull';
import type { Profile } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block, pin } from '../../shapes/blocks';
import { hexNut, plate, roundRect, thickAlongY, turned } from '../../shapes/mechanical';
import { lightUp, statusLight } from '../lights';
import { adapterPlate, extension, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to lips, the frame's outline, the cups' radius and spacing, and how far their bellows stand out before they are pulled in. */
const DEEP = 2.4, LONG = 6.4, WIDE = 4.45, CUP = 0.484, ALONG = 1.356, ACROSS = 1.743, SLACK = 0.1;
const SILICONE = [0.1, 0.44, 0.68, 1];

/** A cup on two and a half bellows from its neck at y = 0 to its lip at `deep`. */
function bellowsCup(s: number, deep: number): Profile {
  const outer: Profile = [[0.2, 0], [0.24, 0.1], [0.42, 0.22], [0.42, 0.26], [0.27, 0.36], [0.42, 0.47], [0.42, 0.51], [0.27, 0.61], [0.3, 0.68], [CUP, 0.95], [CUP, 1]];
  const inner: Profile = [[CUP - 0.05, 1], [0.24, 0.72], [0.12, 0.64], [0.12, 0], [0.2, 0]];
  return [...outer, ...inner].map(([r, y]) => [r * s, y * deep]);
}

export const vacuumPad: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, DEEP);
  const { mats } = o;
  const at = opening(s), R = reach / s, down = R - DEEP;
  const [frame, neck] = [1 + down, 1.42 + down];
  const [boardOpen, pumpOpen, hoodOpen, frameOpen, screwOpen, fittingOpen, cupOpen] = stackOpen(
    [[0.2, 0.28], [0.3, 0.88], [0.14, 1.16], [1, 1.26], [1.26, 1.32], [1.22, 1.48], [1.42, DEEP + SLACK]].map(([a, b]) => [a + down, b + down]),
    extension(g, mats, s, down),
  );
  const spots = [-1, 0, 1].flatMap((j) => [-2, -1, 0, 1, 2].map((i) => new THREE.Vector3(i * ALONG * s, 0, j * ACROSS * s)));
  const base = roundRect(new THREE.Shape(), LONG * s, WIDE * s, 0.45 * s);
  for (const i of [-1.5, 1.5]) for (const j of [-0.5, 0.5]) base.holes.push(roundRect(new THREE.Path(), 0.78 * s, 1.12 * s, 0.16 * s, i * ALONG * s, j * ACROSS * s));
  const hood = roundRect(new THREE.Shape(), 3.2 * s, 2.9 * s, 0.5 * s);
  const cups = copiesAt(turned(bellowsCup(s, (DEEP - 1.42) * s), 40), mats, 'rubber', spots, { label: 'Bellows cup', layer: 'structure', explode: at(cupOpen) });
  cups.material = mats.finish('rubber', SILICONE);
  const tips = new THREE.Group();
  // Cups beside what it holds come to rest on its neighbours.
  tips.userData.gives = true;
  tips.position.y = neck * s;
  tips.add(cups);
  const lamp = statusLight(mats, s, new THREE.Vector3(0.8, 0.62 + down, 1.45), 0.5, at(hoodOpen));
  g.add(
    part(thickAlongY(plate(hood, 1.02 * s, 0.16 * s)).translate(0, (0.65 + down) * s, 0), mats, 'shell', { label: 'Pump housing', layer: 'housing', explode: at(hoodOpen) }),
    part(block(2.6 * s, 0.05 * s, 2 * s).translate(0, (0.24 + down) * s, 0), mats, 'pcb', { label: 'Driver board', layer: 'sensor', explode: at(boardOpen) }),
    ...[-0.8, 0.8].flatMap((x) => [
      part(pin(0.27 * s, 1.3 * s, 'z').translate(x * s, (0.59 + down) * s, -0.35 * s), mats, 'magnet', { label: 'Pump motor', layer: 'drive', explode: at(pumpOpen) }),
      part(block(0.62 * s, 0.56 * s, 0.6 * s).translate(x * s, (0.59 + down) * s, 0.6 * s), mats, 'alu', { label: 'Pump head', layer: 'drive', explode: at(pumpOpen) }),
    ]),
    part(block(0.5 * s, 0.34 * s, 1.2 * s).translate(0, (0.7 + down) * s, 0), mats, 'cap', { label: 'Valve block', layer: 'drive', explode: at(pumpOpen) }),
    part(thickAlongY(plate(base, 0.26 * s, 0.05 * s)).translate(0, (frame + 0.13) * s, 0), mats, 'alu', { label: 'Manifold frame', layer: 'structure', explode: at(frameOpen) }),
    screwsAt(mats, [-1.5, -0.5, 0.5, 1.5].flatMap((i) => [-1, 1].map((k) => new THREE.Vector3(i * ALONG * s, (frame + 0.26) * s, k * 2.02 * s))), 0.07 * s, 'y', 1, { label: 'Frame screws', layer: 'fastener', explode: at(screwOpen) }),
    copiesAt(hexNut(0.46 * s, 0.26 * s, 0.1 * s, (frame + 0.35) * s), mats, 'brass', spots, { label: 'Cup fitting', layer: 'structure', explode: at(fittingOpen) }),
    tips,
    lamp,
    part(pin(0.1 * s, 0.22 * s, 'x').translate(-1.68 * s, (0.6 + down) * s, 0), mats, 'cap', { label: 'Connector', layer: 'cable', explode: at(hoodOpen, -0.4) }),
    hullBox(3.25 * s, 0.9 * s, 2.92 * s, new THREE.Vector3(0, (0.59 + down) * s, 0)),
    hullBox(LONG * s, (DEEP - 1) * s, WIDE * s, new THREE.Vector3(0, ((frame + R) / 2) * s, 0)),
  );
  adapterPlate(g, mats, s);
  const set = (gap: number) => {
    tips.scale.y = 1 + (SLACK * Math.min(gap / s, 1)) / (DEEP - 1.42);
    lightUp(lamp, gap <= 0);
  };
  const grip = { min: 0, max: s, rest: s, takes: 'top' as const, cups: spots.map((p): [number, number, number] => [p.x, p.z, CUP * s]), set };
  set(grip.rest);
  return { group: g, grip, reach, payload: null };
};
