/** The inner sheet of a door or the tailgate. */
import { type Vec3, add, dot, norm, scale, sub } from '../../../../../core/math/linear/vec';
import { ease } from '../../../../../core/site/car/body/curve';
import { DEEP } from './hems';

/** How far a point is from a line of corners. */
const beside = (q: Vec3, line: readonly Vec3[]): number => Math.min(...line.slice(1).map((b, i) => {
  const a = line[i], ab = sub(b, a), t = dot(sub(q, a), ab) / dot(ab, ab);
  return norm(sub(q, add(a, scale(ab, Math.min(1, Math.max(0, t))))));
}));

/** How deep it lies behind the skin at a place: flat along these edges, as far as the flanges of the opening reach, then a hollow. */
export const tray = (edges: readonly (readonly Vec3[])[], q: Vec3): number => DEEP + 0.032 * ease(0.07, 0.11, Math.min(...edges.map((line) => beside(q, line))));
