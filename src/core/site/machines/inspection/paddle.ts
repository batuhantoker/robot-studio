/** The paddle of an inspection station: it pushes what is turned down off the belt, out by the side or into the box, and goes back. */
import { beyond } from '../../belts/parts/joint';
import type { Ride } from '../../belts/parts/ride';
import type { Good } from '../../goods';
import type { Now } from '../../run/behaviour';
import { smooth } from '../cnc/program';
import { across, halfOf } from '../inline/row';
import { HOLD, IN, LONG, OUT, PADDLE, edgeOf, mouthOf, parkOf, portOf } from './size';

/** Where it is across the lane (m), on its way from one place to another: `t` goes from 0 to 1. */
export interface Paddle {
  y: number;
  from: number;
  to: number;
  t: number;
  pushes: boolean;
  /** How far off the lane the last one is that it pushed out to the side (m). */
  off: number;
}

/** Its mean speed (m/s). */
const SPEED = 0.8;
const TINY = 1e-6;

export const resting = (y: number): Paddle => ({ y, from: y, to: y, t: 1, pushes: false, off: 0 });

const send = (p: Paddle, to: number, pushes: boolean) => Object.assign(p, { from: p.y, to, t: 0, pushes });

/** What it needs to know: goods are pushed to the left (1) or to the right (-1), and a line may be joined there. */
export interface Out {
  width: number;
  dir: 1 | -1;
  joined: boolean;
}

export const homeOf = ({ width, dir }: Out): number => -dir * parkOf(width);
export const isHome = (p: Paddle, o: Out): boolean => p.t === 1 && p.y === homeOf(o);

/** From where to where along the lane it sweeps, with some air. */
const SWEEPS = [OUT - PADDLE.long / 2 - 0.01, OUT + PADDLE.long / 2 + 0.01] as const;

/** How far behind the middle of a good one that is turned down has to stay, so that the one before has left when it stands to be pushed out. */
export const apart = (before: Good, r: Ride): number => Math.max(LONG - OUT, SWEEPS[1] - OUT + halfOf(before, r)) + 0.005;

/** Whether nothing is where it sweeps, but for the good that it pushes. */
function sweeps(now: Now, rides: readonly Ride[], goods: ReadonlyMap<string, Good>, out: string): boolean {
  const [from, to] = SWEEPS;
  return rides.every((r) => r.good === out || r.s + halfOf(goods.get(r.good)!, r) < from || r.s - halfOf(goods.get(r.good)!, r) > to)
    && beyond(now, 'out', 'next').every((o) => o.at.x - o.half > to - LONG / 2);
}

/** After a push to the side: the lane is free once the line there has taken the good along, and when that stands still it is full. */
function clears(now: Now, p: Paddle, out: string, { width, dir }: Out): { out: string; full: boolean } {
  const off = Math.min(LONG, ...beyond(now, 'side', 'next').map((o) => dir * o.at.y - o.wide / 2)), stands = off === p.off;
  p.off = off;
  return off > edgeOf(width) - 0.02 ? { out: '', full: false } : { out, full: !!out && stands };
}

/** How far the front of a good has to get past the way out to the side, so that all of it is off the lane. */
const needs = (o: Out, wide: number): number => edgeOf(o.width) + wide - portOf(o.width);

/** One step: `out` is the good that is turned down, '' once that is off and the lane is free again. Tells whether it has to wait because the side is full. */
export function sweep(now: Now, p: Paddle, rides: Ride[], goods: ReadonlyMap<string, Good>, out: string, o: Out): { out: string; full: boolean } {
  const i = rides.findIndex((r) => r.good === out), r = rides[i], good = r && goods.get(out)!, home = homeOf(o);
  if (p.t < 1) {
    p.t = Math.min(1, p.t + (now.dt * SPEED) / Math.abs(p.to - p.from));
    p.y = p.t === 1 ? p.to : p.from + (p.to - p.from) * smooth(p.t);
    if (p.pushes && good) push(now, p, rides, i, good, o);
    return { out, full: false };
  }
  if (p.pushes) send(p, home, false);
  else if (p.y !== home) {
    if (sweeps(now, rides, goods, out)) send(p, home, false);
  } else if (!r) return clears(now, p, out, o);
  else if (Math.abs(r.s - OUT) < TINY && sweeps(now, rides, goods, out)) {
    const wide = across(good, r), full = o.joined && now.ahead('side', good) < needs(o, wide);
    if (full) return { out, full };
    send(p, o.dir * (o.joined ? portOf(o.width) + 0.01 - wide / 2 - PADDLE.thick / 2 : mouthOf(o.width) + IN - PADDLE.thick / 2), true);
  }
  return { out, full: false };
}

/** Its face takes the good along, until the line at the side has it or it falls into the box. */
function push(now: Now, p: Paddle, rides: Ride[], i: number, good: Good, o: Out): void {
  const r = rides[i], dir = Math.sign(p.to - p.from), wide = across(good, r), goal = o.joined ? portOf(o.width) : mouthOf(o.width) + IN / 2 + wide / 2;
  r.side = dir * Math.max(dir * r.side, dir * p.y + PADDLE.thick / 2 + wide / 2);
  good.at.y = r.side;
  if (dir * r.side < goal) return;
  rides.splice(i, 1);
  if (o.joined) now.pass(good, 'side', dir * r.side - goal);
}

/** Whether a good stands before the line where goods wait for the way behind to be free. */
export const isBefore = (r: Ride, good: Good): boolean => r.s + halfOf(good, r) <= HOLD + TINY;
