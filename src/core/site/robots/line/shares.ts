/** Who of those that do the same to a unit does which of it: each whatever is nearest to where they stand, at the stop where it is nearest. */
import type { Vec3 } from '../../../math/linear/vec';
import { into } from '../../frames';
import type { Spot } from '../../types';

/** For each stop what falls to the `me`th of those who stand at `feet`. `line` is where the place is that units stop at, and `points` are where on the unit each thing is done, in its own frame. */
export function shareOf(points: readonly Vec3[], line: Spot, stops: readonly number[], feet: readonly Spot[], me: number): number[][] {
  const own = feet.map((f) => into(line, f)), mine: number[][] = stops.map(() => []);
  points.forEach(([x, y], i) => {
    let least = Infinity, who = -1, where = 0;
    for (const [k, foot] of own.entries()) for (const [s, stop] of stops.entries()) {
      const far = Math.hypot(foot.x - stop - x, foot.y - y);
      if (far < least - 1e-9) [least, who, where] = [far, k, s];
    }
    if (who === me) mine[where].push(i);
  });
  return mine;
}
