/** What an arm can't get to however its joints stand, known from its lengths alone: looking for a pose there would only take long. */
import type { Chain } from '../../../chain/model/types';
import { matVec } from '../../../math/linear/mat3';
import { applyTransform } from '../../../math/linear/transform';
import { type Vec3, add, cross, norm, normalize, scale, sub } from '../../../math/linear/vec';

/** Poses are only so exact (m). */
const SLACK = 1e-3, DUST = 1e-9;

interface Reach {
  /** Where its first joint is, and how far from there its last frame gets at the most (m). */
  from: Vec3;
  far: number;
}

const known = new WeakMap<Chain, Reach>();

function reachOf(chain: Chain): Reach {
  const there = known.get(chain);
  if (there) return there;
  const { base, joints, tip } = chain;
  let far = 0, link = tip.p;
  for (let k = joints.length - 1; k >= 0; k--) {
    const { type, axis, limits: [lo, hi], q0, fixed: { R, p } } = joints[k];
    // What lies along the axis of a hinge stays where it is when that turns: it is one link with the one before.
    if (k && type === 'hinge' && norm(cross(axis, link)) < DUST) link = add(p, matVec(R, link));
    else [far, link] = [far + norm(link) + (type === 'slide' ? Math.max(Math.abs(lo - q0), Math.abs(hi - q0)) : 0), p];
  }
  const reach = { from: applyTransform(base, joints[0].fixed.p), far };
  known.set(chain, reach);
  return reach;
}

/** Whether a tool can't be at `p` pointing along `way` when it reaches `beyond` the arm's last frame, which may be `about` so far off that (m); all in the arm's own frame. */
export function isBeyond(chain: Chain, p: Vec3, way: Vec3, beyond: number, about = 0): boolean {
  const { from, far } = reachOf(chain);
  return norm(sub(sub(p, scale(normalize(way), beyond)), from)) > far + about + SLACK;
}
