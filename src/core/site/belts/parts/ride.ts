/** Goods riding along a way: they go on with the belt, wait behind what stands, and pass on at its end. */
import { into, leaning, out } from '../../frames';
import { type Good, lengthAlong } from '../../goods';
import { GOODS } from '../../loose/ready';
import type { Now } from '../../run/behaviour';
import { boxOf } from '../../run/lay';
import { overlap } from '../../solids';
import type { Pose } from '../../types';

/** The middle line goods follow, by the metres gone along it, on the surface they ride on. */
export interface Way {
  length: number;
  /** From 0 to `length`. A good turns and tips with the line under its middle, so it has no sharp bends and lies level and straight on at both ends. */
  at(s: number): Pose;
  /** Of its tightest turn (m), when it has one. */
  radius?: number;
}

export interface Ride {
  good: string;
  /** Metres its middle has gone along the way, how far left of it, and its turn against it. */
  s: number;
  side: number;
  turn: number;
}

/** Air between goods that wait behind each other (m), and what sums of metres may be off. */
export const GAP = 0.02;
const TINY = 1e-6;
/** What is lifted this high is out of the way of whatever comes. */
const TALL = Math.max(...Object.values(GOODS).map((g) => g.size[2]));

export const straight = (length: number, z: number): Way => ({ length, at: (s) => ({ x: s - length / 2, y: 0, z, yaw: 0 }) });

/** Turned against the way as it came, and tipped with it. */
function poseOn(way: Way, { s, side, turn }: Ride): Pose {
  const { z, tilt = 0, ...at } = way.at(Math.min(Math.max(s, 0), way.length)), pose = out(at, { x: 0, y: side, z, yaw: turn });
  return tilt ? { ...pose, ...leaning(tilt, turn) } : pose;
}

interface Reach {
  half: number;
  more: number;
}

/** How far a good reaches along the way from its middle, and how much of that is due to a turn, where the corners on its inner side come closest. */
function reach({ radius }: Way, good: Good, { side, turn } = { side: 0, turn: 0 }): Reach {
  const half = lengthAlong(good, turn) / 2, inner = lengthAlong(good, turn + Math.PI / 2) / 2 + Math.abs(side);
  const round = radius ? Math.max(half, radius * Math.atan2(half, radius - inner)) : half;
  return { half: round, more: round - half };
}

/** Whether a good that someone has taken is still over the place it rode at. */
function lingers(now: Now, way: Way, r: Ride, good: Good): boolean {
  const place = boxOf(good, poseOn(way, r));
  return overlap({ ...place, size: [place.size[0], place.size[1], TALL] }, boxOf(good, into(now.at, now.around.where(good)))) > 0;
}

/** Rides are kept with the one furthest on first. One whose good was taken away is forgotten once that is clear of `way`: until then the others wait behind it. */
function current(now: Now, rides: Ride[], way?: Way): Map<string, Good> {
  const goods = new Map(now.goods().map((g) => [g.id, g]));
  for (let i = rides.length; i--;) {
    const r = rides[i], taken = way && !goods.has(r.good) ? now.around.good(r.good) : undefined;
    if (taken && lingers(now, way!, r, taken)) goods.set(r.good, taken);
    else if (!goods.has(r.good)) rides.splice(i, 1);
  }
  return goods;
}

/** All that `good` has to keep clear of, which isn't the place it was taken from itself. */
const others = (now: Now, rides: Ride[], good: Good): Ride[] => rides.filter((r) => r.good !== good.id || good.on === now.id);

export interface Going {
  /** Where it leads out, and whether the first good is held at the end until someone takes it. */
  port: string;
  hold?: boolean;
  /** Every good moves by itself and closes up, as on driven rollers; a belt moves them all or none. */
  apart?: boolean;
}

/** How far along the way the front of a good may go when nothing on it is in front. In a turn that is where its corner gets to the line across the end that it may come up to. */
function limit(now: Now, { length, radius }: Way, { port, hold }: Going, good: Good, { half, more }: Reach): number {
  const free = now.ahead(port, good), ahead = hold ? Math.min(free, 0) : free, straight = half - more;
  return length + (radius && ahead < straight ? radius * Math.asin(Math.max((ahead / straight) * Math.sin(half / radius), -1)) : ahead + more);
}

/** How far along the way the front of a good at `s` may go behind another one. In a turn either keeps them apart: far enough along the way, or straight on from `s`. */
function behind(way: Way, s: number, { more }: Reach, o: Ride, other: Good): number {
  const back = o.s - reach(way, other, o).half;
  if (!way.radius) return back - GAP;
  const { x, yaw } = into(way.at(s), poseOn(way, o));
  return Math.max(back, s + more + x - lengthAlong(other, yaw) / 2) - GAP;
}

/** Move everything on by up to `step` metres and hand on what has passed the end; returns how far the belt ran. */
export function ride(now: Now, rides: Ride[], way: Way, step: number, going: Going): number {
  const goods = current(now, rides, way), of = (r: Ride) => goods.get(r.good)!, here = (r: Ride) => of(r).on === now.id, first = rides.find(here);
  if (!first) return step;
  const last = limit(now, way, going, of(first), reach(way, of(first), first));
  let run = step, front = last;
  for (const r of going.apart ? [] : rides) {
    const its = reach(way, of(r), r);
    // In a turn the corner of a long one can be ahead of a short one in front of it.
    if (way.radius && here(r) && r !== first) front = Math.min(front, limit(now, way, going, of(r), its));
    if (here(r)) run = Math.min(run, Math.max(0, front - its.half - r.s));
    front = here(r) ? Infinity : r.s - its.half - GAP;
  }
  front = last;
  for (const r of rides) {
    const { half } = reach(way, of(r), r);
    if (here(r)) {
      r.s = going.apart ? Math.max(r.s, Math.min(r.s + step, front - half)) : r.s + run;
      of(r).at = poseOn(way, r);
    }
    front = r.s - half - GAP;
  }
  while (rides.length && rides[0].s > way.length) {
    const r = rides.shift()!;
    now.pass(of(r), going.port, r.s - way.length);
  }
  return run;
}

/** How far the front of a good may come in at the start of the way, when it `lies` like this there. */
export function room(now: Now, rides: Ride[], way: Way, going: Going, good: Good, lies?: Pick<Ride, 'side' | 'turn'>): number {
  const goods = current(now, rides, way), there = others(now, rides, good), its = reach(way, good, lies);
  const end = way.radius || !there.length ? limit(now, way, going, good, its) : Infinity;
  return Math.min(end, ...(way.radius ? there : there.slice(-1)).map((o) => behind(way, 0, its, o, goods.get(o.good)!))) - its.more;
}

/** A good has come in at the start of the way, `over` metres past it. */
export function join(rides: Ride[], way: Way, good: Good, over: number): void {
  const { y: side, yaw: turn } = into(way.at(0), good.at), r = { good: good.id, s: over, side, turn };
  rides.push(r);
  good.at = poseOn(way, r);
}

/** How a good rides that lies at `at`: on from the nearest point of the way. */
function onto(way: Way, good: Good, at: Pose): Ride {
  const n = Math.max(1, Math.ceil(way.length / 0.2));
  let s = 0, least = Infinity;
  for (let i = 0; i <= n; i++) {
    const p = way.at((way.length * i) / n), d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d < least) [s, least] = [(way.length * i) / n, d];
  }
  for (let i = 0; i < 8; i++) s = Math.min(Math.max(s + into(way.at(s), at).x, 0), way.length);
  const { y: side, yaw: turn } = into(way.at(s), at);
  return { good: good.id, s, side, turn };
}

/** Where a good would lie that is set down on the way between its ports `in` and `out`; null where another one is in the way or it would hang over an edge. */
export function layOn(now: Now, rides: Ride[], way: Way, width: number, good: Good, at: Pose): Pose | null {
  const goods = current(now, rides, way), r = onto(way, good, at), its = reach(way, good, r), { half, more } = its;
  const from = Math.max(0, now.coming('in') + GAP + more), to = limit(now, way, { port: 'out', hold: true }, good, its);
  if (r.s - half < from - TINY || r.s + half > to + TINY || Math.abs(r.side) > width / 2) return null;
  return others(now, rides, good).some((o) => Math.abs(o.s - r.s) < half + reach(way, goods.get(o.good)!, o).half + GAP - TINY) ? null : poseOn(way, r);
}

/** A good has been set down on the way: it rides on from there. */
export function settle(rides: Ride[], way: Way, good: Good): void {
  const left = rides.filter((r) => r.good !== good.id);
  rides.splice(0, Infinity, ...[...left, onto(way, good, good.at)].sort((a, b) => b.s - a.s));
}

/** Whether something lies elsewhere now that what carries it has changed. */
export const moved = (from: Pose, to: Pose): boolean => Math.hypot(from.x - to.x, from.y - to.y) > TINY;

/** The way has changed: goods keep their distance from its start. What lies where it lay stays, also in someone's hand; of the others, those past its end or in each other now are gone. */
export function keep(now: Now, rides: Ride[], way: Way, going: Going): void {
  const goods = current(now, rides, way), kept: Ride[] = [];
  for (const r of [...rides]) {
    const good = goods.get(r.good)!, its = reach(way, good, r), at = poseOn(way, r), here = good.on === now.id;
    const most = () => Math.min(limit(now, way, going, good, its), ...kept.map((o) => behind(way, r.s, its, o, goods.get(o.good)!)));
    if (here && moved(good.at, at) && (r.s > way.length || r.s + its.half > most() + TINY)) {
      now.drop(good);
      continue;
    }
    kept.push(r);
    if (here) good.at = at;
  }
  current(now, rides, way);
}
