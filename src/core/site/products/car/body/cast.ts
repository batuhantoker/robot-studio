/** Points on the car's outside: looked for along a line, or the nearest one; and the way out of the sheet there. */
import { type Vec3, add, normalize, scale } from '../../../../math/linear/vec';
import { outside } from './surface';

/** So far apart the surface is felt to tell its slope (m). */
const FEEL = 4e-4;

const slope = (p: Vec3): Vec3 => [0, 1, 2].map((k) => {
  const a: Vec3 = [...p], b: Vec3 = [...p];
  a[k] += FEEL;
  b[k] -= FEEL;
  return (outside(a) - outside(b)) / (2 * FEEL);
}) as Vec3;

/** Square to the sheet, out of the car. */
export const outOf = (p: Vec3): Vec3 => normalize(slope(p));

/** The point of the outside that is nearest, for one not far from it. */
export function onto(p: Vec3): Vec3 {
  for (let i = 0; i < 6; i++) {
    const far = outside(p);
    if (Math.abs(far) < 1e-5) break;
    const g = slope(p), k = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
    p = add(p, scale(g, -far / Math.max(k, 0.2)));
  }
  return p;
}

/** Where a line from inside the car comes out of it. */
export function through(from: Vec3, way: Vec3): Vec3 {
  let near = 0, far = 0.05, at = outside(from);
  while (outside(add(from, scale(way, far))) < 0 && far < 4) [near, far] = [far, far + 0.05];
  at = outside(add(from, scale(way, near)));
  let end = outside(add(from, scale(way, far)));
  for (let i = 0; i < 30 && far - near > 1e-6; i++) {
    const cut = Math.min(0.95, Math.max(0.05, at / (at - end))), t = near + (far - near) * cut, v = outside(add(from, scale(way, t)));
    if (Math.abs(v) < 1e-7) return add(from, scale(way, t));
    if (v < 0) [near, at] = [t, v];
    else [far, end] = [t, v];
  }
  return add(from, scale(way, (near + far) / 2));
}
