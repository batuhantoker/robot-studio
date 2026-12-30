/** Units that ride through a place of their line: each stops there until all is done to it and there is room further on. */
import { upon } from '../../frames';
import type { Good } from '../../goods';
import { isWhole, productOf } from '../../products/all';
import type { Now } from '../../run/behaviour';
import { turns } from '../along';
import { AIR, LINE, type LineSet, roomIn } from './size';

export interface Ride {
  good: string;
  /** So far its middle has come from the way in (m), and how fast it goes (m/s). */
  s: number;
  v: number;
  /** The stop it goes to or stands at; past the last one it is on its way out. */
  stop: number;
}

export interface Rides {
  /** The one furthest on first. */
  rides: Ride[];
  /** Each time that a unit comes to stand, also at a second stop, it gets the next number; and since when it stands (s). */
  n: number;
  stands: boolean;
  t: number;
  /** How far the rollers have turned (m). */
  ran: number;
  /** Nothing leads on from here, or there is no room yet. */
  ends: boolean;
  full: boolean;
}

export interface Run {
  /** What is built there. */
  what: string;
  /** Its length, where a unit stops, from the way in, and how fast it goes. */
  long: number;
  stops: readonly number[];
  speed: number;
  /** Half of a skid. */
  half: number;
}

/** What sums of metres may be off. */
const TINY = 1e-6;

/** Units stop once in the middle of a place, or at these places from its middle on. */
export const runIn = (set: LineSet, stops: readonly number[] = [0], long = set.length): Run =>
  ({ what: productOf(set.product).id, long, stops: stops.map((x) => x + long / 2), speed: set.speed, half: roomIn(set).half });

export const noRides = (): Rides => ({ rides: [], n: 0, stands: false, t: 0, ran: 0, ends: false, full: false });

/** Its middle at `s`, from the middle of the place. */
const at = ({ long }: Run, s: number) => upon(LINE.high, s - long / 2);
const isOut = ({ stops }: Run, r: Ride): boolean => r.stop >= stops.length;

/** Goods that are there without a ride, as they are at the start, get one; rides without a good are over. */
function current(now: Now<unknown, Rides>, run: Run): Map<string, Good> {
  const { m, m: { rides } } = now, goods = new Map(now.goods().filter((g) => isWhole(g.what)).map((g) => [g.id, g]));
  for (let i = rides.length; i--;) if (!goods.has(rides[i].good)) rides.splice(i, 1);
  for (const [id, { at: { x } }] of goods) if (!rides.some((r) => r.good === id)) {
    const s = x + run.long / 2, stop = run.stops.findIndex((v) => v >= s - TINY);
    rides.push({ good: id, s, v: 0, stop: stop < 0 ? run.stops.length : stop });
  }
  m.rides.sort((a, b) => b.s - a.s);
  return goods;
}

/** The unit that stands there to be worked on; undefined while none does. */
export const standing = ({ rides, stands }: Rides): Ride | undefined => (stands ? rides.at(-1) : undefined);

/** What a place has a say in: whether all is done to the unit that stands there; whether the way is open, asked once there is room further on; and what comes of a unit that goes on from a stop. */
export interface Says {
  isDone(): boolean;
  opens?(): boolean;
  goes?(good: Good, stop: number): void;
}

/** Moves them on. */
export function goOn(now: Now<unknown, Rides>, run: Run, { isDone, opens = () => true, goes = () => {} }: Says): void {
  const { m, dt } = now, { long, stops, speed, half } = run, goods = current(now, run);
  [m.stands, m.full, m.ends] = [false, false, false];
  let front = Infinity, most = 0;
  for (const r of [...m.rides]) {
    const good = goods.get(r.good)!, halts = !isOut(run, r);
    if (halts && r.s > stops[r.stop] - TINY) {
      if (r.v || !m.t) [r.v, m.n, m.t] = [0, m.n + 1, 0];
      m.t += dt;
      m.stands = true;
      const isLast = r.stop === stops.length - 1, isThrough = isDone(), room = isThrough && isLast ? now.ahead('out', good) : 1;
      if (isThrough) [m.full, m.ends] = [room <= 0, isLast && !now.around.layout.next.has(`${now.id}.out`)];
      if (isThrough && room > 0 && opens()) {
        goes(good, r.stop);
        [m.stands, m.t] = [false, 0];
        r.stop++;
      }
    }
    const end = Math.min(isOut(run, r) ? long + now.ahead('out', good) - half : stops[r.stop], front), rest = end - r.s;
    if (rest > TINY) {
      r.v = Math.min(r.v + LINE.starts * dt, speed, Math.sqrt(2 * LINE.starts * rest));
      const by = Math.min(r.v * dt, rest);
      r.s = rest - by < TINY ? end : r.s + by;
      most = Math.max(most, by);
    } else if (isOut(run, r)) r.v = 0;
    good.at = at(run, r.s);
    front = r.s - 2 * half - AIR;
  }
  m.ran = (m.ran + most) % 1000;
  while (m.rides.length && m.rides[0].s > long) {
    const r = m.rides.shift()!;
    now.pass(goods.get(r.good)!, 'out', r.s - long);
  }
}

/** How far the front of the next one may come in: only once the last one is on its way out, and only what is built there. */
export function roomFor(now: Now<unknown, Rides>, run: Run, { what }: Good): number {
  const last = now.m.rides.at(-1);
  if (what !== run.what) return 0;
  if (!last) return now.goods().length ? 0 : run.long;
  return isOut(run, last) ? last.s - run.half - AIR : 0;
}

/** One has come in, `over` metres past the start, at full speed. */
export function comesIn({ m }: Now<unknown, Rides>, run: Run, good: Good, over: number): void {
  m.rides.push({ good: good.id, s: over, v: run.speed, stop: 0 });
  good.at = at(run, over);
}

/** The place has been changed: whoever was on its way to a stop still is, and one that has no place any more is gone. Where something else is built now, they are that, and as far on. */
export function keepRides(now: Now<unknown, Rides>, run: Run): void {
  const { m } = now, goods = current(now, run);
  for (const r of m.rides) turns(now.around.layout, now.id, goods.get(r.good)!, isOut(run, r));
  for (const r of [...m.rides]) {
    const good = goods.get(r.good)!;
    if (r.s > run.long || (m.rides.length > 1 && r !== m.rides.at(-1) && !isOut(run, r))) {
      now.drop(good);
      m.rides.splice(m.rides.indexOf(r), 1);
      continue;
    }
    r.stop = Math.min(r.stop, run.stops.length);
    if (!isOut(run, r) && r.s > run.stops[r.stop]) r.s = run.stops[r.stop];
    good.at = at(run, r.s);
  }
  [m.t, m.stands] = [0, false];
}
