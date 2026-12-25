/** What colours a face: brows, lips, a shadow where the eyes are, a beard. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Field, reach } from '../mesh/field';
import type { Follow, Sheet } from '../mesh/sheet';
import { ease } from './follow';

/** A line over the face, left half: turn from ahead in degrees, height (m), and how wide it is there (m). */
const BROW: readonly (readonly [number, number, number])[] = [[8.5, 0.0316, 0.0034], [12, 0.0323, 0.0062], [17, 0.0337, 0.0062], [23, 0.0347, 0.0052], [28.5, 0.0333, 0.0037], [33, 0.0302, 0.0014]];
const EYE: readonly (readonly [number, number, number])[] = [[11, 0.0064, 0.0006], [14.5, 0.0075, 0.0058], [18, 0.0081, 0.0079], [22, 0.0084, 0.0078], [26, 0.0086, 0.0056], [29.5, 0.0085, 0.0006]];
const IRIS: readonly (readonly [number, number, number])[] = [[16.4, 0.0082, 0.0046], [18.1, 0.0082, 0.0077], [21.7, 0.0085, 0.0077], [23.4, 0.0087, 0.0046]];
const LASH: readonly (readonly [number, number, number])[] = [[11, 0.0067, 0.0004], [14.5, 0.0106, 0.0011], [18, 0.0123, 0.0015], [22, 0.0126, 0.0016], [26, 0.0118, 0.0016], [30.5, 0.0089, 0.0006]];

/** A thin strip on the skin. */
function line<P extends string>(sheet: Sheet<P>, f: Field, along: typeof BROW, thick: number, lifted: number, place: (p: Vec3) => Vec3, follow: Follow, paint: P): void {
  const row = (side: number) => along.map(([deg, z, wide]) => {
    const t = (deg * Math.PI) / 180, h = z + (side * wide * thick) / 2, d: Vec3 = [Math.cos(t), Math.sin(t), 0], r = reach(f, [0, 0, h], d, 0.09) + lifted;
    return sheet.point(place([r * d[0], r * d[1], h]), follow);
  });
  sheet.weave([row(-1), row(1)], () => paint);
}

export function features<P extends string>(sheet: Sheet<P>, f: Field, brows: number, place: (p: Vec3) => Vec3, follow: Follow, paints: { brow: P; eye: P; lash: P }): void {
  line(sheet, f, BROW, brows, 0.0007, place, follow, paints.brow);
  line(sheet, f, EYE, 1, 0.0005, place, follow, paints.eye);
  line(sheet, f, IRIS, 1, 0.0008, place, follow, paints.lash);
  line(sheet, f, LASH, 1, 0.0011, place, follow, paints.lash);
}

const inside = (x: number, edge: number, soft: number) => ease((edge - x) / soft + 0.5);

/** How red the lips are at a place of the face, 0 to 1. */
export const lips = ([, y, z]: Vec3): number => inside(Math.hypot(y / 0.0245, (z + 0.0565) / 0.0095), 1, 0.7);

/** How thick a beard is at a place of the head, 0 to 1: down from the ear, round the mouth, not on the lips. */
export function beard(p: Vec3): number {
  const [x, y, z] = p, turn = (Math.atan2(Math.abs(y), x) * 180) / Math.PI, line = turn < 17 ? -0.036 : turn < 34 ? -0.036 - (0.016 * (turn - 17)) / 17 : -0.052 + (0.056 * Math.max(turn - 40, 0)) / 36;
  return inside(z, line, 0.012) * inside(turn, 84, 12) * inside(-z, 0.112 - 0.035 * ease((turn - 20) / 50), 0.02) * (1 - lips(p));
}
