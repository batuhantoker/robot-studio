/** How an object is turned to sit in a hand. */
import { type Mat3, rodrigues } from '../../math/linear/mat3';
import { type Vec3, cross, normalize } from '../../math/linear/vec';

/** A can or bar lying across the palm, its thumb end raised by `tilt`. */
export const across = (tilt: number) => rodrigues([0, 1, 0], Math.PI / 2 - tilt);

/** An object's z along `n`, its x as near the hand's thumb side as that allows. */
export function facing(n: Vec3): Mat3 {
  const z = normalize(n), y = normalize(cross(z, [1, 0, 0])), x = cross(y, z);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
