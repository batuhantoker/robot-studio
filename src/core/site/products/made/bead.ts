/** The line of glue on a part that is glued on: once round on its inner face, with round corners. */
import { type Vec3, cross, normalize, scale } from '../../../math/linear/vec';
import { BEAD } from '../bead';
import type { Dab } from '../product';
import { boxed } from './body';
import type { PartData, Side } from './data';
import { OUT, axisOf, middleOf } from './faces';

/** How round its corners are, and from one place to the next (m). */
const ROUND = 0.05, STEP = 0.03;

/** Where a place is that is so far round a rectangle with round corners, from the middle of its lower side on; and which way it goes on there. */
function round(l: number, w: number, r: number, s: number): { at: [number, number]; way: [number, number] } {
  const [a, b, arc] = [l / 2 - r, w / 2 - r, (Math.PI / 2) * r], legs: [long: number, at: (t: number) => { at: [number, number]; way: [number, number] }][] = [
    [a, (t) => ({ at: [t, -w / 2], way: [1, 0] })],
    ...([[a, -b, -1, 2 * b], [a, b, 0, 2 * a], [-a, b, 1, 2 * b], [-a, -b, 2, a]] as const).flatMap(([x, y, k, on]): [number, (t: number) => { at: [number, number]; way: [number, number] }][] => {
      const turn = (t: number) => (k + t / arc) * (Math.PI / 2), end = turn(arc), [c, d] = [Math.cos(end), Math.sin(end)];
      return [
        [arc, (t) => ({ at: [x + r * Math.cos(turn(t)), y + r * Math.sin(turn(t))], way: [-Math.sin(turn(t)), Math.cos(turn(t))] })],
        [on, (t) => ({ at: [x + r * c - d * t, y + r * d + c * t], way: [-d, c] })],
      ];
    }),
  ];
  for (const [long, at] of legs) {
    if (s <= long) return at(s);
    s -= long;
  }
  return { at: [0, -w / 2], way: [1, 0] };
}

export function beadOf({ size, at }: PartData, side: Side): Dab[] {
  const box = boxed(at, size), k = axisOf(side), n = scale(OUT[side], -1), middle = middleOf(box), inner = OUT[side][k] > 0 ? box.lo[k] : box.hi[k];
  // What stands has its lower edge below, and what lies has it at the back.
  const up: Vec3 = k === 2 ? [1, 0, 0] : [0, 0, 1], along = normalize(cross(up, n)), sizeOn = (v: Vec3) => Math.abs(v[0] * size[0] + v[1] * size[1] + v[2] * size[2]);
  const [l, w] = [sizeOn(along) - 2 * BEAD.in, sizeOn(up) - 2 * BEAD.in], r = Math.min(ROUND, l / 2, w / 2), long = 2 * (l + w) - (8 - 2 * Math.PI) * r, many = Math.max(8, Math.round(long / STEP));
  return Array.from({ length: many }, (_, i) => {
    const { at: [a, b], way: [c, d] } = round(l, w, r, (long * i) / many), p = middle.map((v, j) => (j === k ? inner : v + a * along[j] + b * up[j])) as Vec3;
    return { p, n, way: [0, 1, 2].map((j) => c * along[j] + d * up[j]) as Vec3 };
  });
}
