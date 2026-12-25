/** A pocket with a flap on the outer side of the left thigh. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { Follows } from '../body/follow';
import { type Body, sizeOf } from '../body/measures';
import { reach } from '../mesh/field';
import type { Sheet } from '../mesh/sheet';
import type { LegsField } from './trousers';

/** Rows by how high they are over its lower edge and how far they stand off the leg (m). */
const ROWS: readonly (readonly [number, number])[] = [[-0.003, -0.004], [0.001, 0.0055], [0.055, 0.0085], [0.112, 0.0085], [0.1125, 0.0125], [0.165, 0.0085], [0.169, -0.004]];
/** Across it: turn from the outer side; its sides go in to the leg. */
const ACROSS = [-41, -38, -19, 0, 19, 38, 41];

export function pocket<P extends string>(sheet: Sheet<P>, b: Body, { field, axis }: LegsField, follows: Follows, paint: P, flap: P): void {
  const s = sizeOf(b), low = 0.345 * b.tall;
  const rows = ROWS.map(([up, off]) => ACROSS.map((deg) => {
    const z = low + up * s, [x, y] = axis(z), a = ((deg + 96) * Math.PI) / 180, d: Vec3 = [Math.cos(a), Math.sin(a), 0], r = reach(field, [x, y, z], d, 0.08 * s) + (Math.abs(deg) > 40 ? -0.004 : off) * s, p: Vec3 = [x + r * d[0], y + r * d[1], z];
    return sheet.point(p, follows.leg(p));
  }));
  sheet.weave(rows, (r) => (r > 2 ? flap : paint));
}
