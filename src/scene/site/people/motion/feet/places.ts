/** Where feet belong on the floor: under the body, and ahead of it as it goes on, to the side and round. */
import { into, turned } from '../../../../../core/site/frames';
import type { Spot } from '../../../../../core/site/types';
import { ease } from '../../body/follow';

/** What steps depend on, of the body that takes them (m): the leg from hip to ankle, and where the left ankle is as it stands. */
export interface Legs {
  long: number;
  ahead: number;
  aside: number;
}

/** How the body goes on: ahead and to its left (m/s), round to the left (rad/s), and how fast that turn gets less (rad/s²). */
export interface Way {
  ahead: number;
  left: number;
  round: number;
  calms: number;
}

/** Of what the body does while a foot stands, so much comes before the foot is right under it on the side it goes or turns to: so feet neither cross nor point at each other. */
const LEADS = 0.78;
/** The furthest a foot is turned ahead of the body (rad). */
const MOST = 1.1;
/** A bend or a step aside in a walk is over so soon that no more of it is looked ahead for (s). */
const PASSES = 0.3;
/** The two shoes are this far apart from middle to middle, in parts of a leg, and these are places along each, from the ankle (m). */
const GAP = 0.145, SHOE = [-0.05, 0.08, 0.21];
/** One foot lands at least so far to its own side of the other, in parts of a leg. */
const OWN = 0.05;

export const near = (dt: number, seconds: number): number => 1 - Math.exp(-dt / seconds);
export const from = ({ x, y, yaw }: Spot, ahead: number, left: number, turn = 0): Spot => ({ x: x + ahead * Math.cos(yaw) - left * Math.sin(yaw), y: y + ahead * Math.sin(yaw) + left * Math.cos(yaw), yaw: yaw + turn });
export const lerp = (a: Spot, b: Spot, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, yaw: a.yaw + turned(b.yaw - a.yaw) * t });

/** What the way from `was` to `at` in `dt` seconds says about it. */
export function heads(w: Way, was: Spot, at: Spot, dt: number): void {
  const turn = turned(at.yaw - was.yaw), by = into({ ...was, yaw: was.yaw + turn / 2 }, at), k = near(dt, 0.04), before = Math.abs(w.round);
  w.ahead += (by.x / dt - w.ahead) * k;
  w.left += (by.y / dt - w.left) * k;
  w.round += (turn / dt - w.round) * k;
  w.calms += ((before - Math.abs(w.round)) / dt - w.calms) * k;
}

/** How far it turns in so many seconds. */
const turns = ({ round, calms }: Way, seconds: number): number => Math.min(Math.max(round * (calms > 2 ? Math.min(seconds, Math.abs(round) / calms) : seconds), -MOST), MOST);
/** The seconds until the body is over a foot that lands in `rest` and stands for `stays`: `leads` of them on the side it goes to. */
const until = (side: number, by: number, rest: number, stays: number, leads: number): number => rest + ((side ? by < 0 : by > 0) ? leads : 1 - leads) * stays;
const passing = (seconds: number): number => PASSES * near(seconds, PASSES);

/** For a foot of a walk that lands in `rest` seconds and stands for `stays`, `ahead` metres further on: its place beside the body, `wide` from the middle. */
export function track(at: Spot, w: Way, side: number, ahead: number, rest: number, stays: number, wide: number): Spot {
  const turn = turns(w, rest + stays / 2), bend = Math.min(Math.max(w.round * passing(rest + stays / 2), -MOST), MOST), body = from({ ...at, yaw: at.yaw + bend / 2 }, ahead, w.left * passing(until(side, w.left, rest, stays, LEADS)));
  return { ...from({ ...body, yaw: at.yaw + turn }, 0, side ? -wide : wide), yaw: at.yaw + turns(w, until(side, w.round, rest, stays, LEADS)) };
}

/** Under a body that stands there. */
export const home = (at: Spot, { ahead, aside }: Legs, side: number): Spot => from(at, ahead, (side ? -1 : 1) * (aside + 0.012), side ? -0.05 : 0.05);

/** The same under one that turns or steps aside. */
export function under(at: Spot, w: Way, legs: Legs, side: number, rest: number, stays: number, leads = LEADS): Spot {
  const turn = turns(w, rest + stays / 2), body = from(at, w.ahead * (rest + stays / 2), w.left * until(side, w.left, rest, stays, leads), turn);
  return { ...home(body, legs, side), yaw: at.yaw + turns(w, until(side, w.round, rest, stays, leads)) + (side ? -0.05 : 0.05) };
}

/** How much further to its own side a foot must be for its shoe not to go through the `other` one (m). */
export function short(spot: Spot, other: Spot, side: number, { long }: Legs): number {
  const yaw = other.yaw + turned(spot.yaw - other.yaw) / 2, c = Math.cos(yaw), s = Math.sin(yaw), out = side ? -1 : 1;
  let by = 0;
  for (const a of SHOE) {
    for (const b of SHOE) {
      const x = spot.x + a * Math.cos(spot.yaw) - other.x - b * Math.cos(other.yaw), y = spot.y + a * Math.sin(spot.yaw) - other.y - b * Math.sin(other.yaw);
      by = Math.max(by, (GAP * long - out * (c * y - s * x)) * (1 - ease((Math.abs(c * x + s * y) - 0.05) / 0.1)));
    }
  }
  return by;
}

/** So far to its own side of the `other` one. */
export function off(spot: Spot, other: Spot, side: number, by: number): Spot {
  const yaw = other.yaw + turned(spot.yaw - other.yaw) / 2, out = side ? -by : by;
  return { x: spot.x - out * Math.sin(yaw), y: spot.y + out * Math.cos(yaw), yaw: spot.yaw };
}

/** Where a foot can land: on its own side of the other one, which must get past it next. */
export function beside(spot: Spot, other: Spot, side: number, legs: Legs): Spot {
  const yaw = other.yaw + turned(spot.yaw - other.yaw) / 2, left = (spot.y - other.y) * Math.cos(yaw) - (spot.x - other.x) * Math.sin(yaw);
  return off(spot, other, side, Math.max(short(spot, other, side, legs), OWN * legs.long - (side ? -left : left)));
}
