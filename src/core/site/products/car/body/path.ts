/** Lines on the car's outside: smooth stretches between corners, of which each goes from 0 to 1. The left side; the right one is its mirror. */
import { type Vec3, add, cross, norm, normalize, scale, sub } from '../../../../math/linear/vec';
import { onto, outOf, through } from './cast';

export type Stretch = (t: number) => Vec3;
/** One behind the other, each beginning where the last one ends. */
export type Path = readonly Stretch[];

/** Points of the outside: on the flank at `x`, `z`; seen from above at `x`, `y`; from behind at `y`, `z`; and round nose and tail, so many degrees from straight ahead or straight back. */
export const flank = (x: number, z: number): Vec3 => through([x, 0.3, z], [0, 1, 0]);
export const above = (x: number, y: number): Vec3 => through([x, y, 0.7], [0, 0, 1]);
export const behind = (y: number, z: number): Vec3 => through([-1, y, z], [-1, 0, 0]);
const turned = (from: number, way: number) => (degrees: number, z: number): Vec3 => {
  const a = (degrees * Math.PI) / 180;
  return through([from, 0, z], [way * Math.cos(a), Math.sin(a), 0]);
};
export const nose = turned(1.1, 1), tail = turned(-1.2, -1);

/** Through all of these points of the outside, and on it all the way. */
export function stretch(...knots: readonly Vec3[]): Stretch {
  const n = knots.length - 1, far = [0];
  for (let i = 1; i <= n; i++) far.push(far[i - 1] + norm(sub(knots[i], knots[i - 1])));
  const slope = (i: number): Vec3 => {
    const [a, b] = [Math.max(0, i - 1), Math.min(n, i + 1)];
    if (n < 2) return scale(sub(knots[b], knots[a]), 1 / (far[b] - far[a]));
    if (i > 0 && i < n) {
      const l = far[i] - far[i - 1], r = far[i + 1] - far[i];
      return add(scale(sub(knots[i], knots[i - 1]), r / (l * (l + r))), scale(sub(knots[i + 1], knots[i]), l / (r * (l + r))));
    }
    const next = slope(i ? n - 1 : 1), chord = scale(sub(knots[b], knots[a]), 1 / (far[b] - far[a]));
    return sub(scale(chord, 1.5), scale(next, 0.5));
  };
  const slopes = knots.map((_, i) => slope(i));
  return (t) => {
    const s = Math.min(1, Math.max(0, t)) * far[n];
    let i = 1;
    while (i < n && s > far[i]) i++;
    const h = far[i] - far[i - 1], u = (s - far[i - 1]) / h, v = 1 - u;
    if (u < 1e-9) return knots[i - 1];
    if (v < 1e-9) return knots[i];
    const p = add(add(scale(knots[i - 1], v * v * (1 + 2 * u)), scale(knots[i], u * u * (1 + 2 * v))), scale(add(scale(slopes[i - 1], v), scale(slopes[i], -u)), u * v * h));
    return onto(p);
  };
}

/** A part of one, also backwards. */
export const piece = (of: Stretch, from: number, to: number): Stretch => (t) => of(from + (to - from) * t);

/** At a place on a line on the outside: out of the sheet, and to the left of the way it goes when looked at from outside. */
export function sides(of: Stretch, t: number): { p: Vec3; out: Vec3; left: Vec3 } {
  const p = of(t), out = outOf(p);
  return { p, out, left: normalize(cross(out, sub(of(Math.min(1, t + 1e-3)), of(Math.max(0, t - 1e-3))))) };
}

/** Beside a line on the outside, square to the sheet there: so far to its left, and so far in. */
export const off = (of: Stretch, left: number, deep: number): Stretch => (t) => {
  const at = sides(of, t);
  return add(at.p, add(scale(at.left, left), scale(at.out, -deep)));
};
