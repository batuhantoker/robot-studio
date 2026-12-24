/** The path planned for the zero-moment point: under the feet that stand, and across to the next while all are down. */
import type { Vec3 } from '../../../math/linear/vec';
import type { P2 } from '../../../math/planar/hull';
import type { Foot } from '../foot';
import { centroid, supportPolygon } from '../support';
import { soleOnFloor } from './footwork';
import { type Gait, flightOf, toeOff, wrap } from './gait';

/** Where the ZMP starts and ends a flight along the standing foot, in half foot lengths from its centre. */
const ROLL_FROM = -0.2;
const ROLL_TO = 0.45;
/** Where the ZMP meets a foot and leaves it, in half foot widths outboard of its centre. */
const INBOARD = -0.3;
/** The last of a flight the foot is all but down, when the ZMP can start across to it. */
const SETTLING = 0.1;

/**
 * Under the feet that stand through each flight, rolling from behind their centre toward the toes as a foot does,
 * and straight across to the next feet while all are touching.
 */
export function zmpPlan(feet: Foot[], g: Gait, forward: Vec3, left: Vec3, n: number): P2[] {
  if (!g.air) return new Array<P2>(n).fill(centroid(supportPolygon(feet.flatMap(soleOnFloor))));
  const flight = flightOf(g) * (1 - SETTLING);
  const standing = (s: number) => feet.filter((_, i) => wrap(s - toeOff(g, g.lifts[i])) >= flight);
  const swings = [...new Set(g.lifts.map((l) => wrap(toeOff(g, l))))].sort((a, b) => a - b);
  const reach = 0.5 * Math.max(...feet.map((f) => {
    const along = soleOnFloor(f).map((p) => p[0] * forward[0] + p[1] * forward[1]);
    return Math.max(...along) - Math.min(...along);
  }));
  const wide = 0.5 * Math.max(...feet.map((f) => {
    const across = soleOnFloor(f).map((p) => p[0] * left[0] + p[1] * left[1]);
    return Math.max(...across) - Math.min(...across);
  }));
  const middle = centroid(supportPolygon(feet.flatMap(soleOnFloor)));
  const roll = (at: P2, k: number, out: number): P2 => {
    if (feet.length > 2) return at;
    const side = out * wide * Math.sign((at[0] - middle[0]) * left[0] + (at[1] - middle[1]) * left[1]);
    return [at[0] + forward[0] * k * reach + left[0] * side, at[1] + forward[1] * k * reach + left[1] * side];
  };
  const under = (s: number, k = 0, out = INBOARD) => roll(centroid(supportPolygon(standing(s).flatMap(soleOnFloor))), k, out);
  return Array.from({ length: n }, (_, k) => {
    const s = k / n;
    if (standing(s).length < feet.length) {
      const landed = swings.reduce((p, c) => (wrap(s - c) < wrap(s - p) ? c : p));
      const along = wrap(s - landed) / flight;
      // Across the foot and back within each flight, so the body rounds over instead of parking above it.
      return under(s, ROLL_FROM + (ROLL_TO - ROLL_FROM) * along, INBOARD + (g.outward - INBOARD) * Math.sin(Math.PI * along));
    }
    const since = (from: number) => wrap(s - from), until = (to: number) => wrap(to - s);
    const ended = swings.map((l) => l + flight).reduce((p, c) => (since(c) < since(p) ? c : p));
    const coming = swings.reduce((p, c) => (until(c) < until(p) ? c : p));
    const x = since(ended) / Math.max(since(ended) + until(coming), 1e-9);
    const [a, b] = [under(ended - 0.5 * flight, ROLL_TO), under(coming + 0.5 * flight, ROLL_FROM)];
    return [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x];
  });
}
