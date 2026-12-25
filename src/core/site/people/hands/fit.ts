/** How something gets into its place: from right above it, or along into what holds it by one end, as a chuck does. */
import type { Pose, Spot } from '../../types';
import type { Deed, Walker } from '../walk/walker';
import { blocksIn, isFree } from './ahead';
import type { Boxed } from './lean';
import { OPEN, deepOf, wideOf } from './load';
import { type Aim, HAND, handsAt, wayTo } from './reach';

export type Fit = Pick<Deed, 'side' | 'grip'>;

/** The same, and how high it goes on the way (m). */
export interface Way {
  fit: Fit;
  up: number;
}

export const ABOVE: Fit = { side: 0, grip: [0, 0] };
/** So far they move it out to the side (m), and so thick is a hand beside it. */
export const OUT = 0.05;
const THICK = 0.018;
/** The palms go this much further apart when one of them is next to a chuck (m). */
const TIGHT = 0.02;
/** As good as there (m). */
const THERE = 0.004;

/** Where the palms have room on it while one end is held; null when they have none. The box is given in the frame of the stand. */
function gripOn(now: Walker, item: string, stand: Spot, { at, size }: Boxed, but: string | null): Fit['grip'] | null {
  const wide = wideOf(size, at.yaw), { z } = handsAt(size, at);
  const palm = (side: 1 | -1): number | null => {
    for (let by = 0; by < wide / 2 + 0.01; by += 0.01) {
      const y = at.y + side * (wide / 2 - by), blocks = blocksIn(now, stand, item, side > 0 ? [y, y + THICK] : [y - THICK, y], but);
      if (isFree(blocks, at.x, z, HAND.deep, HAND.tall)) return by;
    }
    return null;
  };
  const left = palm(1), right = palm(-1);
  return left === null || right === null ? null : [left, right];
}

/** How they get something to a place, or away from it, that comes in from `side`; null when they can't. */
export function fits(now: Walker, item: string, stand: Spot, box: Boxed, but: string | null, side: number): Way | null {
  const { at, size } = box, wide = wideOf(size, at.yaw), deep = deepOf(size, at.yaw), up = wayTo(now, item, stand, size, { ...at, y: at.y + side }, but);
  if (up === null) return null;
  if (!side) return { fit: ABOVE, up };
  const blocks = blocksIn(now, stand, item, [at.y - wide / 2 + Math.min(0, side), at.y + wide / 2 + Math.max(0, side)], but), grip = gripOn(now, item, stand, box, but);
  return grip && isFree(blocks, at.x, at.z, deep, size[2]) ? { fit: { side, grip }, up } : null;
}

/** How much further apart than what they take the palms are before they close on it (m). */
export const opensBy = ({ side }: Deed): number => (side ? TIGHT : OPEN);

/** Where what they hold goes next to get into its place, or out of it: straight, or by way of the place beside it. */
export function goesBy({ m: { load } }: Walker, deed: Deed, to: Pose, away: boolean): Omit<Aim, 'off'> | null {
  if (!deed.side) return away ? null : { at: to, over: true };
  const { x, y, z } = load!, by = (y - to.y) / deed.side, beside = { at: { ...to, y: to.y + deed.side } }, isIn = Math.abs(x - deed.off - to.x) < THERE && Math.abs(z - to.z) < THERE && by > -0.1 && by < 1.1;
  if (away) return isIn && Math.abs(y - beside.at.y) > THERE ? beside : null;
  return isIn ? { at: to } : beside;
}
