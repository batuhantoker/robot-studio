/** Panel gripper: six vacuum cups on a light frame of square tubes, each on a spring, so that they follow the curve of a unit's door or roof. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { copiesAt, screwsAt } from '../../../common/fasteners';
import { hullBox, hullPin } from '../../../common/hull';
import { type Profile, solidCylinder } from '../../../common/lathe';
import { part } from '../../../common/part';
import { block, pin } from '../../shapes/blocks';
import { coil, creased, hexNut, plate, roundRect, thickAlongY, turned } from '../../shapes/mechanical';
import { lightUp, statusLight } from '../lights';
import { adapterPlate, extension, opening, stackOpen, toolFrame } from '../mount';
import type { EffectorBuilder } from '../types';

/** Tool sizes: flange to lips, where the cups are and how large, the tubes, and how far a cup stands out with nothing on it and gives way at the most. */
const LONG = 3.1, ALONG = 2.7, ACROSS = 1, CUP = 0.4, TUBE = 0.28, SLACK = 0.1, GIVES = 0.35;
/** Where the frame's cross tubes, its rails and what holds the cups begin, and where a cup's spring does and its neck. */
const TIES = 0.36, RAILS = TIES + TUBE, HOLDERS = RAILS + TUBE, SPRING = 1.2, NECK = 2.42;
const TIE = [-2.05, -0.7, 0.7, 2.05], END = ACROSS + TUBE / 2, BOX = 1.375;
const BLUE = [0.12, 0.36, 0.6, 1];

/** A bell with one fold, from its neck at y = 0 to its lip. */
const BELL: Profile = [[0.12, 0], [0.17, 0.05], [0.31, 0.16], [0.31, 0.21], [0.19, 0.3], [0.21, 0.36], [0.36, 0.6], [CUP, 0.655], [CUP, 0.68], [0.35, 0.68], [0.16, 0.38], [0.1, 0.3], [0.1, 0], [0.12, 0]];

export const panelGripper: EffectorBuilder = (o) => {
  const { g, s, reach } = toolFrame(o, LONG);
  const { mats } = o, at = opening(s), down = reach / s - LONG, y = (v: number) => (v + down) * s;
  const v3 = (x: number, v: number, z: number) => new THREE.Vector3(x * s, y(v), z * s);
  const turn = (p: Profile, segments = 24) => turned(p.map(([r, v]) => [r * s, v * s]), segments);
  const [plateOpen, tieOpen, railOpen, holderOpen, cupOpen] = stackOpen(
    [[0.14, TIES], [TIES, RAILS], [RAILS, HOLDERS], [HOLDERS, SPRING], [SPRING, LONG]].map(([a, b]) => [a + down, b + down]), extension(g, mats, s, down),
  );
  const spots = [-1, 1].flatMap((j) => [-1, 0, 1].map((i): [number, number] => [i * ALONG, j * ACROSS]));
  const base = roundRect(new THREE.Shape(), 1.9 * s, 1.9 * s, 0.2 * s);
  for (const x of [-0.72, 0.72]) base.holes.push(roundRect(new THREE.Path(), 0.2 * s, 0.9 * s, 0.09 * s, x * s, 0));
  // Ends of the frame are where its tubes cross: a plate outside holds each to the other.
  const ends = TIE.flatMap((x) => [-1, 1].map((k): [number, number] => [x, k]));
  const hose = (x: number, k: number) => {
    const from = Math.sign(x || 1) * BOX, near = Math.sign(x - from) * 0.3;
    const line = [[from, 0.42, 0.52 * k], [from, 0.62, 0.62 * k], [from + near, 0.98, 0.66 * k], [x - near, 1.04, 0.66 * k], [x - near / 4, 1.06, 0.8 * k], [x, 1.06, (ACROSS - 0.2) * k]];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map(([u, v, w]) => v3(u, v, w)), false, 'centripetal'), 28, 0.055 * s, 8);
  };
  const lamp = statusLight(mats, s, new THREE.Vector3(BOX, 0.42 + down, 0.61), 0.36, at(tieOpen));
  g.add(
    part(thickAlongY(plate(base, (TIES - 0.14) * s, 0.03 * s)).translate(0, y((TIES + 0.14) / 2), 0), mats, 'alu', { label: 'Mounting plate', layer: 'structure', explode: at(plateOpen) }),
    copiesAt(block(TUBE * s, TUBE * s, 2 * END * s, 0.03 * s), mats, 'alu', TIE.map((x) => v3(x, TIES + TUBE / 2, 0)), { label: 'Cross tube', layer: 'structure', explode: at(tieOpen) }),
    copiesAt(block(6.1 * s, TUBE * s, TUBE * s, 0.03 * s), mats, 'alu', [-1, 1].map((k) => v3(0, RAILS + TUBE / 2, k * ACROSS)), { label: 'Rail', layer: 'structure', explode: at(railOpen) }),
    copiesAt(block(0.05 * s, (TUBE + 0.02) * s, (TUBE + 0.02) * s, 0.02 * s), mats, 'cap', [-1, 1].flatMap((i) => [-1, 1].map((k) => v3(i * 3.07, RAILS + TUBE / 2, k * ACROSS))), { label: 'End cap', layer: 'structure', explode: at(railOpen) }),
    copiesAt(block(0.5 * s, (2 * TUBE - 0.04) * s, 0.06 * s, 0.02 * s), mats, 'cap', ends.map(([x, k]) => v3(x, RAILS, k * (END + 0.03))), { label: 'Corner plate', layer: 'structure', explode: at(railOpen) }),
    ...([1, -1] as const).map((k) => screwsAt(mats, TIE.flatMap((x) => [[-0.09, -0.14], [0.09, -0.14], [-0.16, 0.14], [0.16, 0.14]].map(([u, v]) => v3(x + u, RAILS + v, k * (END + 0.06)))), 0.045 * s, 'z', k, { label: 'Corner screws', layer: 'fastener', explode: at(railOpen) })),
    part(block(0.86 * s, 0.4 * s, 1.16 * s, 0.05 * s).translate(BOX * s, y(0.42), 0), mats, 'shell', { label: 'Valve block', layer: 'drive', explode: at(tieOpen) }),
    part(mergeGeometries([block(0.7 * s, 0.34 * s, 0.9 * s, 0.05 * s).translate(-BOX * s, y(0.44), 0.1 * s), pin(0.12 * s, 0.34 * s, 'z').translate(-BOX * s, y(0.44), -0.5 * s).toNonIndexed()]), mats, 'magnet', { label: 'Vacuum pump', layer: 'drive', explode: at(tieOpen) }),
    copiesAt(block(0.42 * s, (SPRING - HOLDERS) * s, 0.4 * s, 0.04 * s), mats, 'cap', spots.map(([x, z]) => v3(x, (SPRING + HOLDERS) / 2, z)), { label: 'Cup holder', layer: 'structure', explode: at(holderOpen) }),
    part(creased(mergeGeometries(spots.map(([x, z]) => hose(x, Math.sign(z))))), mats, 'rubber', { label: 'Vacuum hoses', layer: 'cable', explode: at(holderOpen) }),
    lamp,
  );
  const rod = mergeGeometries([turn(solidCylinder(0.08, 0.5 - NECK, 0.02, 0.01)), hexNut(0.24 * s, 0.1 * s, 0.075 * s, (0.56 - NECK) * s), turn([[0, -0.16], [0.17, -0.16], [0.19, -0.14], [0.19, -0.02], [0.17, 0.02], [0, 0.02]])].map((shape) => shape.deleteAttribute('uv')));
  const bell = turn(BELL, 40), wire = creased(coil(0.15 * s, 0.026 * s, 0, (NECK - 0.18 - SPRING) * s, 7)), blue = mats.finish('rubber', BLUE);
  const feet = spots.map(([x, z]) => {
    const cup = new THREE.Group(), spring = new THREE.Group(), lip = part(bell, mats, 'rubber', { label: 'Suction cup', layer: 'structure', explode: at(cupOpen) });
    lip.material = blue;
    cup.userData.moves = true;
    cup.position.set(x * s, y(NECK), z * s);
    cup.add(part(rod, mats, 'steel', { label: 'Plunger', layer: 'structure', explode: at(cupOpen) }), lip);
    spring.position.set(x * s, y(SPRING), z * s);
    // Stretched as far as it goes, it doesn't open further than the cup below it.
    spring.add(part(wire, mats, 'steel', { label: 'Spring', layer: 'structure', explode: at(cupOpen / (1 + SLACK)) }));
    g.add(cup, spring, hullPin(0.21 * s, (NECK - HOLDERS) * s, 'y', v3(x, (NECK + HOLDERS) / 2, z)), hullPin(CUP * s, (LONG - NECK) * s, 'y', v3(x, (LONG + NECK) / 2, z)));
    return { cup, spring };
  });
  g.add(
    hullBox(1.9 * s, (TIES - 0.14) * s, 1.9 * s, v3(0, (TIES + 0.14) / 2, 0)),
    ...TIE.map((x) => hullBox(TUBE * s, TUBE * s, 2 * END * s, v3(x, TIES + TUBE / 2, 0))),
    ...[-1, 1].flatMap((k) => [hullBox(6.2 * s, TUBE * s, (TUBE + 0.14) * s, v3(0, RAILS + TUBE / 2, k * ACROSS)), hullBox(0.86 * s, 0.42 * s, 1.24 * s, v3(k * BOX, 0.42, 0))]),
  );
  adapterPlate(g, mats, s);
  let deep: readonly number[] | undefined;
  const set = (gap: number) => {
    feet.forEach(({ cup, spring }, i) => {
      const out = deep ? Math.min(Math.max(deep[i] / s, -GIVES), SLACK) : Math.min(gap / s, 1) * SLACK;
      cup.position.y = y(NECK + out);
      spring.scale.y = 1 + out / (NECK - 0.18 - SPRING);
    });
    lightUp(lamp, gap <= 0);
  };
  const grip = {
    min: 0, max: s, rest: s, takes: 'top' as const, cups: spots.map(([x, z]): [number, number, number] => [x * s, z * s, CUP * s]), gives: (SLACK + GIVES) * s, set,
    follows: (to?: readonly number[]) => void (deep = to),
  };
  set(grip.rest);
  return { group: g, grip, reach, payload: null };
};
