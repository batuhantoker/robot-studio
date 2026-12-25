/** How something is held: between both hands, in front of the body, and as it came to hand. */
import type { Vec3 } from '../../../math/linear/vec';
import { out, turned } from '../../frames';
import type { Pose } from '../../types';
import { PERSON } from '../person';
import type { Walker } from '../walk/walker';
import { inBox, palms } from './lean';

/** From somebody's middle to the near side of what they hold (m): right outside the circle they take up. */
export const NEAR = PERSON.r + 0.006;
/** How high the hands are when they carry something: about at the elbows (m). */
const HIGH = 1.05;
/** The hands of someone who has nothing in them yet, before they reach out, and how near to the middle of the body they get (m). */
export const READY: Vec3 = [0.3, 0, 1], CLOSEST = 0.2;
/** How much further apart than what they take the hands are until they close on it (m). */
export const OPEN = 0.08;

/** How far something reaches across somebody and away from them when it is turned by `yaw`. */
export const wideOf = ([l, w]: Vec3, yaw: number): number => Math.abs(l * Math.sin(yaw)) + Math.abs(w * Math.cos(yaw));
export const deepOf = ([l, w]: Vec3, yaw: number): number => Math.abs(l * Math.cos(yaw)) + Math.abs(w * Math.sin(yaw));

/** How far behind a place to stand somebody has to be with something that deep in their hands, when its middle is `x` ahead of that place (m). */
export const behind = (x: number, deep: number): number => Math.max(0, NEAR + deep / 2 - x);

/** From the underside of something up to the hands on its sides (m). */
export const gripOf = ([, , h]: Vec3): number => Math.max(h / 2, 0.05);

const QUARTER = Math.PI / 2;

/** How they carry something of that size that lies at `yaw` before them: with a side towards them, `up` higher than they usually do. */
export function heldAs(size: Vec3, yaw: number, up = 0): Pose {
  const square = turned(Math.round(yaw / QUARTER) * QUARTER);
  return { x: NEAR + deepOf(size, square) / 2, y: 0, z: HIGH - gripOf(size) + up, yaw: square };
}

/** The hands are at what they hold, and it goes along with them. */
export function holds(now: Walker): void {
  const { m } = now, { load } = m;
  if (!load) return;
  const good = now.goods().find((g) => g.id === load.good);
  if (!good) {
    [m.load, m.hands, m.apart] = [null, null, 0];
    return;
  }
  const { aside, wide } = palms(load.size, load.yaw, load.grip);
  m.hands = [load.x, load.y + aside, load.z + gripOf(load.size)];
  if (m.deed?.step !== 'opens') m.apart = wide;
  good.at = inBox(good.size, { ...out(m.at, { x: load.x, y: load.y, yaw: load.yaw }), z: load.z }, load);
}
