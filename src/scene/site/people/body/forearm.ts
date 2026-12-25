/** The skin of an arm below a short sleeve, down to the wrist. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { loft, reach } from '../mesh/field';
import type { Sheet } from '../mesh/sheet';
import type { Follows } from './follow';
import { PALM_ROUND } from './hand';
import { ARM, type Body, arm, armLength, jointsOf, sizeOf } from './measures';

/** Rows for `hand` to go on from; `from` is where they start, in parts of the arm's length. */
export function forearm<P extends string>(sheet: Sheet<P>, b: Body, follows: Follows, from: number): number[][] {
  const { rings, frame } = arm(b), f = loft(rings, frame), long = armLength(b), { shoulder } = jointsOf(b), s = sizeOf(b), end = 0.925, rows = Math.round((end - from) * 14);
  return Array.from({ length: rows + 1 }, (_, r) => {
    const t = (from + ((end - from) * r) / rows) * long, ahead = (0.012 * (t / long) - 0.022 * Math.sin((Math.PI * t) / long)) * s;
    const o: Vec3 = [shoulder[0] + ahead, shoulder[1] + ARM.along[1] * t, shoulder[2] + ARM.along[2] * t];
    return Array.from({ length: PALM_ROUND }, (_, c) => {
      const a = (2 * Math.PI * c) / PALM_ROUND, k = -Math.sin(a), d: Vec3 = [Math.cos(a), k * ARM.left[1], k * ARM.left[2]], q = reach(f, o, d, 0.04) - (r ? 0 : 0.005);
      return sheet.point([o[0] + q * d[0], o[1] + q * d[1], o[2] + q * d[2]], follows.arm(t), r ? 1 : 0.6);
    });
  });
}
