/** One foot, on the floor or on its way through the air to where it will stand next. */
import { turned } from '../../../../../core/site/frames';
import type { Spot } from '../../../../../core/site/types';
import { ease } from '../../body/follow';
import { swung } from './gait';
import { type Legs, lerp, near, off, short } from './places';

export interface Foot {
  /** Where it stands, or where it left the floor, and where it is going. */
  from: Spot;
  to: Spot;
  /** How much of its time in the air is over; null on the floor. */
  air: number | null;
  /** The part of that time that was over when it left. */
  start: number;
  /** The moment of a walk it is at, from 0 where it lands to 1. */
  moment: number;
}

/** So much of its time in the air a foot can still be sent elsewhere, and turned. */
const SETTLED = 0.6, TURNED = 0.86;

/** Parts of the way at which it is seen to that a foot goes clear of the other. */
const PASSES = [0.1, 0.15, 0.2, 0.35, 0.5, 0.65, 0.8];
/** How much of the detour needed at `t` is made when so much of the way is `done`: all of it there, none at the ends. */
const bow = (t: number, done: number): number => ease(done < t ? done / t : (1 - done) / (1 - t));

/** The place on the floor it is at, or over: on its way it goes round the `other` one. */
export function spotOf({ from: a, to, air, start }: Foot, other: Foot, side: number, legs: Legs): Spot {
  if (air === null) return a;
  const before = swung(start), done = (swung(Math.min(air, 1)) - before) / (1 - before), round = Math.max(...PASSES.map((t) => short(lerp(a, to, t), other.from, side, legs) * bow(t, done)));
  return off(lerp(a, to, done), other.from, side, round);
}

export const lift = (foot: Foot, to: Spot, start: number): void => void Object.assign(foot, { to: { ...to }, air: start, start });
export const land = (foot: Foot): void => void Object.assign(foot, { from: foot.to, air: null, start: 0 });

/** Goes over softly to a new place while it still can. */
export function aim({ to, air }: Foot, { x, y, yaw }: Spot, dt: number): void {
  const k = near(dt, 0.07), late = air ?? 0;
  if (late < SETTLED) [to.x, to.y] = [to.x + (x - to.x) * k, to.y + (y - to.y) * k];
  if (late < TURNED) to.yaw += turned(yaw - to.yaw) * k;
}
