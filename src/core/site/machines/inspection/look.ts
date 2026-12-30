/** What the camera of an inspection station sees: a line of light across the lane, and the parts that pass through it. */
import type { Ride } from '../../belts/parts/ride';
import type { Good } from '../../goods';
import { isDrum } from '../../loose/all';
import { CAMERA } from './size';

/** Where the line of light runs over a part: from the right to the left of the lane, and how high over the belt (m). */
export interface Line {
  from: number;
  to: number;
  high: number;
}

/** Where a line across the lane, `x` past the middle of a good, runs over it; null where it misses it. */
export function cut({ what, size: [l, w] }: Pick<Good, 'what' | 'size'>, { side, turn }: Pick<Ride, 'side' | 'turn'>, x: number): [number, number] | null {
  if (isDrum(what)) return Math.abs(x) < l / 2 ? [side - Math.sqrt(l ** 2 / 4 - x ** 2), side + Math.sqrt(l ** 2 / 4 - x ** 2)] : null;
  const c = Math.cos(turn), s = Math.sin(turn);
  let [from, to] = [-l - w, l + w];
  for (const [by, at, half] of [[s, x * c, l / 2], [c, -x * s, w / 2]]) {
    if (Math.abs(by) > 1e-9) [from, to] = [Math.max(from, Math.min((-half - at) / by, (half - at) / by)), Math.min(to, Math.max((-half - at) / by, (half - at) / by))];
    else if (Math.abs(at) > half) return null;
  }
  return to > from ? [side + from, side + to] : null;
}

/** Over which part it runs now. */
export function lineOver(rides: readonly Ride[], goods: ReadonlyMap<string, Good>): Line | null {
  for (const r of rides) {
    const good = goods.get(r.good)!, on = cut(good, r, CAMERA - r.s);
    if (on) return { from: on[0], to: on[1], high: good.size[2] };
  }
  return null;
}
