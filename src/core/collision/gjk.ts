/** Whether two convex shapes meet, after Gilbert, Johnson and Keerthi: a simplex inside the difference of the two closes in on the origin. */
import { type Vec3, cross, dot, scale, sub } from '../math/linear/vec';

/** The point of a shape that lies furthest along a direction. */
export type Support = (d: Vec3) => Vec3;

/** Two that still haven't been told apart after this many steps only just touch. */
const STEPS = 32;

const minus = (v: Vec3): Vec3 => scale(v, -1);
/** Square to `along`, on the side of `to`. */
const aside = (along: Vec3, to: Vec3): Vec3 => cross(cross(along, to), along);

/** What is left of a simplex, the newest point first, and the way from it to the origin; null once the origin is inside. */
type Next = [simplex: Vec3[], way: Vec3] | null;

function line([a, b]: Vec3[]): Next {
  const ab = sub(b, a), ao = minus(a);
  return dot(ab, ao) > 0 ? [[a, b], aside(ab, ao)] : [[a], ao];
}

function triangle([a, b, c]: Vec3[]): Next {
  const ab = sub(b, a), ac = sub(c, a), ao = minus(a), up = cross(ab, ac);
  if (dot(cross(up, ac), ao) > 0) return dot(ac, ao) > 0 ? [[a, c], aside(ac, ao)] : line([a, b]);
  if (dot(cross(ab, up), ao) > 0) return line([a, b]);
  return dot(up, ao) > 0 ? [[a, b, c], up] : [[a, c, b], minus(up)];
}

function tetrahedron([a, b, c, d]: Vec3[]): Next {
  const ao = minus(a), over = (p: Vec3, q: Vec3) => dot(cross(sub(p, a), sub(q, a)), ao) > 0;
  if (over(b, c)) return triangle([a, b, c]);
  if (over(c, d)) return triangle([a, c, d]);
  if (over(d, b)) return triangle([a, d, b]);
  return null;
}

/** `way` is where to look first: from the one to the other is quickest. */
export function meet(a: Support, b: Support, way: Vec3): boolean {
  let simplex: Vec3[] = [], d = way;
  for (let i = 0; i < STEPS; i++) {
    const p = sub(a(d), b(minus(d)));
    if (dot(p, d) < 0) return false;
    simplex = [p, ...simplex];
    const next = simplex.length === 1 ? ([simplex, minus(p)] as const) : [line, triangle, tetrahedron][simplex.length - 2](simplex);
    if (!next) return true;
    [simplex, d] = [[...next[0]], next[1]];
    // The origin is on the simplex itself.
    if (dot(d, d) < 1e-18) return true;
  }
  return false;
}
