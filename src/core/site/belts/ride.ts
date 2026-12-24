/** Goods riding along a way: they go on with the belt, wait behind what stands, and pass on at its end. */
import { into, out } from '../frames';
import { type Good, lengthAlong } from '../goods';
import type { Now } from '../run/behaviour';
import type { Pose } from '../types';

/** The middle line goods follow, by the metres gone along it, on the surface they ride on. */
export interface Way {
  length: number;
  at(s: number): Pose;
}

export interface Ride {
  good: string;
  /** Metres its middle has gone along the way, how far left of it, and its turn against it. */
  s: number;
  side: number;
  turn: number;
}

/** Air between goods that wait behind each other (m). */
export const GAP = 0.02;

export const straight = (length: number, z: number): Way => ({ length, at: (s) => ({ x: s - length / 2, y: 0, z, yaw: 0 }) });

function poseOn(way: Way, { s, side, turn }: Ride): Pose {
  const { z, tilt, ...at } = way.at(s);
  return out(at, { x: 0, y: side, z, yaw: turn, tilt });
}

/** Rides are kept with the one furthest on first; those whose good was taken away are forgotten. */
function current(now: Now, rides: Ride[]): Map<string, Good> {
  const goods = new Map(now.goods().map((g) => [g.id, g]));
  for (let i = rides.length; i--;) if (!goods.has(rides[i].good)) rides.splice(i, 1);
  return goods;
}

export interface Going {
  /** Where it leads out, and whether the first good is held at the end until someone takes it. */
  port: string;
  hold?: boolean;
  /** Every good moves by itself and closes up, as on driven rollers; a belt moves them all or none. */
  apart?: boolean;
}

/** Move everything on by up to `step` metres and hand on what has passed the end; returns how far the belt ran. */
export function ride(now: Now, rides: Ride[], way: Way, step: number, { port, hold, apart }: Going): number {
  const goods = current(now, rides), half = (r: Ride) => lengthAlong(goods.get(r.good)!, r.turn) / 2;
  let front = way.length + (hold ? 0 : now.ahead(port));
  const run = rides.length && !apart ? Math.min(step, Math.max(0, front - half(rides[0]) - rides[0].s)) : step;
  for (const r of rides) {
    r.s = apart ? Math.max(r.s, Math.min(r.s + step, front - half(r))) : r.s + run;
    front = r.s - half(r) - GAP;
    goods.get(r.good)!.at = poseOn(way, r);
  }
  while (rides.length && rides[0].s > way.length) {
    const { good, s } = rides.shift()!;
    now.pass(goods.get(good)!, port, s - way.length);
  }
  return run;
}

/** How far the front of a good can come in at the start of the way. */
export function room(now: Now, rides: Ride[], way: Way, port: string): number {
  const goods = current(now, rides), last = rides.at(-1);
  return last ? last.s - lengthAlong(goods.get(last.good)!, last.turn) / 2 - GAP : way.length + now.ahead(port);
}

/** A good has come in at the start of the way, `over` metres past it. */
export function join(rides: Ride[], way: Way, good: Good, over: number): void {
  const { y: side, yaw: turn } = into(way.at(0), good.at), r = { good: good.id, s: over, side, turn };
  rides.push(r);
  good.at = poseOn(way, r);
}

/** Someone sets a good down on the way: where it lies, or null where another one is in the way or it would hang over the end. */
export function layOn(now: Now, rides: Ride[], way: Way, width: number, good: Good, at: Pose): Pose | null {
  const goods = current(now, rides), n = Math.max(1, Math.ceil(way.length / 0.05));
  let s = 0, least = Infinity;
  for (let i = 0; i <= n; i++) {
    const p = way.at((way.length * i) / n), d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d < least) [s, least] = [(way.length * i) / n, d];
  }
  const { x, y: side, yaw: turn } = into(way.at(s), at), half = lengthAlong(good, turn) / 2;
  s += x;
  const r = { good: good.id, s, side, turn };
  if (s < half || s > way.length - half || Math.abs(side) > width / 2) return null;
  if (rides.some((o) => Math.abs(o.s - s) < half + lengthAlong(goods.get(o.good)!, o.turn) / 2 + GAP)) return null;
  rides.push(r);
  rides.sort((a, b) => b.s - a.s);
  return poseOn(way, r);
}
