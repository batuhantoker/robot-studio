/** Joints with which a tool points a given way at a given place, as one that goes over a surface does: it may be turned any way about itself. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { jacobianAt } from '../../../chain/kinematics/jacobian';
import { matVec } from '../../../math/linear/mat3';
import { type Vec3, add, cross, dot, norm, normalize, perpendicular, scale, sub } from '../../../math/linear/vec';
import { isBeyond } from './bounds';
import { NEAR, RADIAN, moved, square, step } from './damped';
import type { Arm } from './types';

const STEPS = 25;
/** Joints that are left over go this share of the way back to where the arm works best, with every step. */
const PULL = 0.1;
/** Where a joint turns further than this from one pose to the next, the tool isn't on the line between them any more (rad); and where one still does over so little of the way it jumps. */
const BENDS = 0.08, SHORTEST = 1 / 64;

/** The working end, which way it points, and which way its side is; in the arm's own frame. */
export function pointsAt({ chain, tool }: Pick<Arm, 'chain' | 'tool'>, q: readonly number[]): { p: Vec3; way: Vec3; side: Vec3 } {
  const { tip } = chainFrames(chain, q), way = normalize(matVec(tip.R, tool.approach));
  return { p: add(tip.p, scale(way, tool.beyond)), way, side: matVec(tip.R, tool.side) };
}

/** With its working end `off` before `p`, pointing along `way`; null where it can't. `from` is near, and `rest` where it works best. */
export function aimed(arm: Pick<Arm, 'chain' | 'tool'>, p: Vec3, way: Vec3, off: number, from: readonly number[], rest: readonly number[]): number[] | null {
  const { chain, tool } = arm;
  if (isBeyond(chain, p, way, tool.beyond + off)) return null;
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

/** The poses between two with the tool led along by `at`, which says where it is so much of the way on and what is out of the part there. The way is cut in halves `least` so many times, and further where the joints turn far. Null where it can't follow. */
export function led(arm: Pick<Arm, 'chain' | 'tool'>, at: (on: number) => { p: Vec3; n: Vec3 }, off: number, a: readonly number[], b: readonly number[], least = 0, from = 0, to = 1): number[][] | null {
  if (least <= 0 && a.every((v, k) => Math.abs(b[k] - v) <= BENDS)) return [];
  const on = (from + to) / 2, { p, n } = at(on), so = a.map((v, k) => (v + b[k]) / 2), q = to - from > SHORTEST ? aimed(arm, p, scale(n, -1), off, so, so) : null;
  const first = q && led(arm, at, off, a, q, least - 1, from, on), rest = first && led(arm, at, off, q, b, least - 1, on, to);
  return rest && [...first, q, ...rest];
}
