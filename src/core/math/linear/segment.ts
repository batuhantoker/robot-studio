/** How near two straight pieces come to each other. */
import type { Vec3 } from './vec';

const share = (v: number): number => Math.min(Math.max(v, 0), 1);

/** The least distance from what is between `a` and `b` to what is between `c` and `d`; either may be a point. Written out number by number, as it is asked for all bars of two arms along all of their ways. */
export function between(a: Vec3, b: Vec3, c: Vec3, d: Vec3): number {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2], wx = a[0] - c[0], wy = a[1] - c[1], wz = a[2] - c[2];
  const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz, uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz, det = uu * vv - uv * uv;
  // Where the lines through them are nearest to each other, then what is nearest to that on each piece in turn.
  const first = det > 1e-12 * uu * vv ? share((uv * vw - vv * uw) / det) : 0, t = vv > 0 ? share((uv * first + vw) / vv) : 0, s = uu > 0 ? share((uv * t - uw) / uu) : 0;
  const x = wx + (ux * s - vx * t), y = wy + (uy * s - vy * t), z = wz + (uz * s - vz * t);
  return Math.sqrt(x * x + y * y + z * z);
}
