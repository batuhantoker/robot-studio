/** Joints with which a tool points a given way at a given place, as one that goes over a surface does: it may be turned any way about itself. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { jacobianAt } from '../../../chain/kinematics/jacobian';
import { matVec } from '../../../math/linear/mat3';
import { type Vec3, add, cross, dot, norm, normalize, perpendicular, scale, sub } from '../../../math/linear/vec';
import { NEAR, RADIAN, moved, square, step } from './damped';
import type { Arm } from './types';

const STEPS = 25;
/** Joints that are left over go this share of the way back to where the arm works best, with every step. */
const PULL = 0.1;

/** The working end, and which way it points; in the arm's own frame. */
export function pointsAt({ chain, tool }: Pick<Arm, 'chain' | 'tool'>, q: readonly number[]): { p: Vec3; way: Vec3 } {
  const { tip } = chainFrames(chain, q), way = normalize(matVec(tip.R, tool.approach));
  return { p: add(tip.p, scale(way, tool.beyond)), way };
}

/** With its working end `off` before `p`, pointing along `way`; null where it can't. `from` is near, and `rest` where it works best. */
export function aimed(arm: Pick<Arm, 'chain' | 'tool'>, p: Vec3, way: Vec3, off: number, from: readonly number[], rest: readonly number[]): number[] | null {
  const { chain, tool } = arm;
  let q = [...from];
  for (let i = 0; ; i++) {
    const f = chainFrames(chain, q), is = normalize(matVec(f.tip.R, tool.approach)), end = add(f.tip.p, scale(is, tool.beyond + off)), turn = cross(is, way), far = norm(turn);
    // Turning it about itself changes nothing: only the two ways square to it count.
    const by = scale(turn, far > 1e-9 ? Math.atan2(far, dot(is, way)) / far : 0), a = perpendicular(is), b = cross(is, a), e = [...sub(p, end), dot(by, a) * RADIAN, dot(by, b) * RADIAN];
    if (Math.sqrt(square(e)) < NEAR && dot(is, way) > 0) return q;
    if (i === STEPS) return null;
    const { Jv, Jw } = jacobianAt(chain, f, end), about = (u: Vec3) => q.map((_, k) => (Jw[0][k] * u[0] + Jw[1][k] * u[1] + Jw[2][k] * u[2]) * RADIAN);
    q = moved(arm, q, step(arm, q, [...Jv, about(a), about(b)], e, q.map((v, k) => PULL * (rest[k] - v))));
  }
}
