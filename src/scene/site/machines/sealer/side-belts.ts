/** The two belts on edge that pull a carton through a sealer, each with its plates and its motor. The bed is at z = 0. */
import * as THREE from 'three';
import { BELTS } from '../../../../core/site/machines/sealer/size';
import { ROLLER, running } from '../../belts/belt';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { fused } from '../cnc/fused';
import { rounded, sheet, slab } from '../cnc/plates';
import { SLOTS, at } from './body';

/** The unit on one side, with the inner side of its belt on y = 0 and the rest of it beyond. */
const unit = (side: 1 | -1): THREE.Mesh => fused(`sealer side ${side}`, (g) => {
  const { from, to, thick, high, low } = BELTS, y = (a: number, b: number): [number, number] => [Math.min(side * a, side * b), Math.max(side * a, side * b)];
  const plate = (z: number, h: number, m: THREE.Material) => sheet(g, 'z', rounded(new THREE.Shape(), [at(from) + 0.004, at(to) - 0.004], y(0.004, thick), 0.036), [z, z + h], m, 0.002);
  plate(low - 0.007, 0.005, PAINT.alu());
  plate(low + high + 0.002, 0.016, PAINT.panel());
  // What the belt slides along on its way, so that one doesn't see through.
  slab(g, [at(from) + ROLLER, at(to) - ROLLER], y(0.006, thick - 0.006), [low, low + high], PAINT.trim(), 0);
  const mid = side * (thick / 2), top = low + high + 0.018;
  for (const s of [from + ROLLER, to - ROLLER]) bar(g, 0.008, PAINT.steel(), [at(s), mid, top], [at(s), mid, top + 0.004], 6);
  slab(g, [at(to) - 0.14, at(to) - 0.05], y(0.012, 0.078), [top, top + 0.028], PAINT.trim(), 0.003, 0.012);
  drum(g, 0.03, 0.05, PAINT.frame(), at(to) - 0.095, mid, top + 0.028);
  for (let i = 0; i < 4; i++) drum(g, 0.0325, 0.004, PAINT.frame(), at(to) - 0.095, mid, top + 0.036 + i * 0.009);
  drum(g, 0.031, 0.012, PAINT.plastic(), at(to) - 0.095, mid, top + 0.076, 0.026);
  for (const s of SLOTS) slab(g, [at(s) - 0.014, at(s) + 0.014], y(0.03, 0.06), [-0.012, low - 0.006], PAINT.steel(), 0.001);
});

/** `pose` puts them `apart`, their belts having run `ran`. */
export function sideBelts(parent: THREE.Object3D): (apart: number, ran: number) => void {
  const { from, to, high, low } = BELTS, both = ([1, -1] as const).map((side) => {
    const g = new THREE.Group(), belt = running(to - from - 2 * ROLLER, high);
    belt.mesh.position.set(at((from + to) / 2), 0, low + high / 2);
    belt.mesh.rotation.x = (side * Math.PI) / 2;
    g.add(unit(side), belt.mesh);
    parent.add(g);
    return { side, g, belt };
  });
  return (apart, ran) => both.forEach(({ side, g, belt }) => {
    g.position.y = (side * apart) / 2;
    belt.ran(ran);
  });
}
