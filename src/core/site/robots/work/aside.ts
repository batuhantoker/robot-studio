/** Where an arm can go to make room for another: its tool over every side, as far out as it works or folded up. */
import { chainFrames } from '../../../chain/kinematics/frames';
import type { Arm, Stop } from '../arm/types';
import { endOf, pointed } from '../arm/upright';

/** So much higher than where it works (m), and pulled in by such a share of how far out that is: the first that it can do. */
const BENT = [[0.2, 0], [0, 0]], FOLDED = [[0.4, 0.6], [0.6, 0.6], [0.2, 0.6], [0.4, 0.45], [0.4, 0.3]];
const SIDES = 12, WHOLE = 2 * Math.PI;

export interface Asides {
  stops: Stop[];
  /** Its joints when it is folded up, if it can be. */
  folded?: readonly number[];
}

export function asides(arm: Arm): Asides {
  const { ready, chain, chain: { joints: [first] } } = arm, { axes: [axis], origins: [at] } = chainFrames(chain, ready), [x, y, z] = endOf(arm, ready).p;
  const turns = first.type === 'hinge' && Math.abs(axis[2]) > 0.99, [cx, cy] = turns ? at : [0, 0], sides = turns ? Array.from({ length: 3 * SIDES }, (_, i) => ((i - SIDES) * WHOLE) / SIDES) : [0];
  const [bent, folded] = [BENT, FOLDED].map((kind) => kind.map(([lift, pull]) => pointed(arm, [x + pull * (cx - x), y + pull * (cy - y), z + lift], null, ready)).find((q) => q && !arm.touches(q, [], arm.grip.max)));
  const isFree = (v: number) => first.continuous || (v >= first.limits[0] && v <= first.limits[1]), stops = [bent, folded].flatMap((q) => (q ? sides.map((by) => q[0] + by).filter(isFree).map((v) => ({ out: [[v, ...q.slice(1)]], lean: 0 })) : []));
  return { stops, folded: folded ?? undefined };
}
