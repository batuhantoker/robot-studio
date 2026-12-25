/** How near two straight pieces come to each other. */
import { type Vec3, add, dot, norm, scale, sub } from './vec';

const share = (v: number): number => Math.min(Math.max(v, 0), 1);

/** The least distance from what is between `a` and `b` to what is between `c` and `d`; either may be a point. */
export function between(a: Vec3, b: Vec3, c: Vec3, d: Vec3): number {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), uu = dot(u, u), vv = dot(v, v), uv = dot(u, v), uw = dot(u, w), vw = dot(v, w), det = uu * vv - uv * uv;
  // Where the lines through them are nearest to each other, then what is nearest to that on each piece in turn.
  const first = det > 1e-12 * uu * vv ? share((uv * vw - vv * uw) / det) : 0, t = vv > 0 ? share((uv * first + vw) / vv) : 0, s = uu > 0 ? share((uv * t - uw) / uu) : 0;
  return norm(add(w, sub(scale(u, s), scale(v, t))));
}
