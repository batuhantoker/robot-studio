/** What of a hall is cut away for someone who looks into it from outside or above. */
import type { Vec3 } from '../../../math/linear/vec';
import { into } from '../../frames';
import { type HallSet, type Side, rise, wallsOf } from './shell';

export type Part = Side | 'roof';

/** Once it is gone, a wall comes back only when the eye is this far on its inner side (m), so that nothing flickers at its line. */
const BACK = 0.4;

/** Whether something is cut away for an eye that is so far past its face (m), given whether it was a moment ago. */
export const gone = (past: number, was: boolean): boolean => past > (was ? -BACK : 0);

/** The walls the eye is behind, and the roof when it is over it. `was` is what was cut a moment ago. */
export function cutFor(set: HallSet, [x, y, z]: Vec3, was: ReadonlySet<Part>): Set<Part> {
  const cut = new Set<Part>(wallsOf(set).filter(({ side, at }) => gone(into(at, { x, y, yaw: 0 }).x, was.has(side))).map((w) => w.side));
  // Under a high roof the eye may be above the walls and still inside.
  const roof = set.height + (cut.has('back') || cut.has('front') ? 0 : rise(set, y));
  return gone(z - roof, was.has('roof')) ? cut.add('roof') : cut;
}
