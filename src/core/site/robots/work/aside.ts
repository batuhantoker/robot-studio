/** Where an arm can be while it does nothing: bent over its work, or out of another's way, with its tool over every side, as far out as it works or folded up. */
import { chainFrames } from '../../../chain/kinematics/frames';
import type { Arm, Stop } from '../arm/types';
import { endOf, pointed } from '../arm/upright';

/** So much higher than where it works (m), and pulled in by such a share of how far out that is: the first that it can do. */
const BENT = [[0.2, 0], [0, 0]], FOLDED = [[0.4, 0.6], [0.6, 0.6], [0.2, 0.6], [0.4, 0.45], [0.4, 0.3]];
const SIDES = 12, WHOLE = 2 * Math.PI;
/** So much higher than it is bent over its work (m), and turned round so far (in eighths). */
const LIFTS = [0, 0.2, 0.4, 0.6, 0.8], EIGHTHS = [0, 1, -1, 2, -2, 3, -3, 4];

export interface Asides {
  stops: Stop[];
  /** Its joints when it is folded up, if it can be. */
  folded?: readonly number[];
}

export function asides(arm: Arm): Asides {
  const { ready, chain, chain: { joints: [first] } } = arm, { axes: [axis], origins: [at] } = chainFrames(chain, ready), [x, y, z] = endOf(arm, ready).p;
  const turns = first.type === 'hinge' && Math.abs(axis[2]) > 0.99, [cx, cy] = turns ? at : [0, 0], sides = turns ? Array.from({ length: 3 * SIDES }, (_, i) => ((i - SIDES) * WHOLE) / SIDES) : [0];
  const [high, folded] = [BENT, FOLDED].map((kind) => kind.map(([lift, pull]) => pointed(arm, [x + pull * (cx - x), y + pull * (cy - y), z + lift], null, ready)).find((q) => q && !arm.touches(q, [], arm.grip.max)));
  const isFree = (v: number) => first.continuous || (v >= first.limits[0] && v <= first.limits[1]), stops = [high, folded].flatMap((q) => (q ? sides.map((by) => q[0] + by).filter(isFree).map((v) => ({ out: [[v, ...q.slice(1)]], lean: 0 })) : []));
  return { stops, folded: folded ?? undefined };
}

/** Bent over its work, the nearest to that first. */
export function* bent(arm: Arm): Generator<number[]> {
  const { ready, chain: { joints: [first] } } = arm;
  for (const lift of LIFTS) for (const eighth of EIGHTHS) {
    const q0 = ready[0] + (eighth * WHOLE) / 8, from = [q0, ...ready.slice(1)];
    if (eighth && (first.type !== 'hinge' || (!first.continuous && (q0 < first.limits[0] || q0 > first.limits[1])))) continue;
    const [x, y, z] = endOf(arm, from).p, q = lift ? pointed(arm, [x, y, z + lift], null, from) : from;
    if (q) yield q;
  }
}
