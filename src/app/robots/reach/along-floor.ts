/** How far an arm that stays in its place reaches along the floor from its base: tried out in some hundred poses, once for each robot. */
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { rng, uniform } from '../../../core/math/random/rng';
import type { RobotSession } from '../session';

const TRIES = 400;

const known = new WeakMap<RobotSession, number>();

/** Nothing for a robot that goes about. */
export function armReach(s: RobotSession): number | undefined {
  if (s.base !== 'fixed' || s.category !== 'arm') return undefined;
  const next = rng(1), there = known.get(s) ?? Math.max(0, ...s.limbs.flatMap(({ chain }) => Array.from({ length: TRIES }, () => {
    const [x, y] = chainFrames(chain, chain.joints.map((j) => uniform(next, j.limits[0], j.limits[1]))).tip.p;
    return Math.hypot(x, y);
  })));
  known.set(s, there);
  return there;
}
