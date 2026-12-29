/** The ways into a sorter: one parcel at a time waits beside the loop until a free carrier comes, is brought up to its speed, and gets onto it over slanting strips. */
import { flat, out } from '../../frames';
import { type Good, lengthAlong } from '../../goods';
import type { Now } from '../../run/behaviour';
import type { Pose } from '../../types';
import { fits, guide, lieOn, lying, refused } from '../parts/rails';
import { GAP, type Ride, type Way, ride, room } from '../parts/ride';
import { type Plan, along } from './oval';

/** From the middle of the loop to that of a way in, how long the belts are that parcels wait on, and how wide (m). */
export const BESIDE = 1.05, WAITS = 1.2, WIDTH = 0.6;
/** How fast they go (m/s), and how hard a parcel is brought up to the speed of the loop (m/s²) (chosen). */
const SPEED = 1, STARTS = 3.5;
/** Where the first belt ends and the second begins (m). */
export const PARTS = 0.78;
/** The strips take it across from here on along the way in, in so many metres, with a bend at either end. */
export const STRIPS = { from: WAITS - 0.1, long: 1.9, bend: 0.4 };
const HOLD = { port: '', hold: true };

export interface InMemory {
  rides: Ride[];
  /** How far the belt has run that they close up on, and the one after it, from which they set off (m). */
  ran: number;
  sent: number;
  /** Why the next good can't come in. */
  refused: string;
}

/** One that is getting onto its carrier: by which way in, where along that it waited (m), how far left of its middle, and how fast the loop was when it set off (m/s). */
export interface Getting {
  way: string;
  x: number;
  side: number;
  pace: number;
}

type WayIn = Plan['ways'][number];

export const emptyWay = (): InMemory => ({ rides: [], ran: 0, sent: 0, refused: '' });

export const beltOf = (plan: Plan, { s: from }: WayIn, z: number): Way => ({ length: WAITS, at: (s) => ({ ...out(along(plan, from + s), flat(0, -BESIDE)), z }) });

/** How much of the way across to the loop is done, from 0 to 1. */
export function across(x: number): number {
  const { from, long, bend } = STRIPS, on = Math.min(Math.max(x - from, 0), long), left = long - on, slope = 1 / (long - bend);
  if (on < bend) return (slope * on * on) / 2 / bend;
  return left < bend ? 1 - (slope * left * left) / 2 / bend : slope * (on - bend / 2);
}

/** So far behind the parcel its carrier is when it sets off: it goes twice as far as that until both are as fast. */
const behind = (pace: number): number => (pace * pace) / 2 / STARTS;

/** How far along the way in a parcel is whose carrier has come to `at` there. */
export function comesTo({ x, pace }: Getting, at: number): number {
  const t = (at - x + behind(pace)) / pace;
  return t < pace / STARTS ? x + (STARTS * t * t) / 2 : at;
}

/** Where it lies then. */
export function gettingAt(plan: Plan, from: number, { side }: Getting, x: number, turn: number, z: number): Pose {
  const left = 1 - across(x);
  return { ...out(along(plan, from + x), { x: 0, y: (side - BESIDE) * left, yaw: turn }), z };
}

/** The good that waits for a carrier, and where a free one has to pass for it to set off (m along the loop). */
export function ready(m: InMemory, way: WayIn, pace: number, goods: ReadonlyMap<string, Good>): { ride: Ride; from: number } | undefined {
  const [ride] = m.rides, good = ride && goods.get(ride.good);
  return good && ride.s + lengthAlong(good, ride.turn) / 2 > WAITS - 1e-6 ? { ride, from: way.s + ride.s - behind(pace) } : undefined;
}

/** Bring up the next ones. `before` is where the one ends that set off last, which went `by` metres in this step. */
export function bringUp(now: Now, m: InMemory, plan: Plan, way: WayIn, height: number, goods: ReadonlyMap<string, Good>, before = Infinity, by = 0): void {
  const belt = beltOf(plan, way, height), [first] = m.rides, good = first && goods.get(first.good), front = good ? first.s + lengthAlong(good, first.turn) / 2 : 0;
  const run = ride(now, m.rides, belt, Math.min(SPEED * now.dt, Math.max(0, before - GAP - front)), HOLD);
  m.ran = (m.ran + run) % 1000;
  m.sent = (m.sent + (before < WAITS ? by : run)) % 1000;
  for (const r of m.rides) {
    const g = goods.get(r.good);
    if (!g) continue;
    guide(r, g, WIDTH, run);
    g.at = lieOn(belt, r);
  }
  m.refused = refused(now, way.id, WIDTH);
}

/** How far a good may come in. */
export function roomFor(now: Now, m: InMemory, plan: Plan, way: WayIn, height: number, good: Good): number {
  const lies = lying(now, way.id, good), free = room(now, m.rides, beltOf(plan, way, height), HOLD, good, lies);
  return fits(good, lies, WIDTH) ? free : Math.min(free, 0);
}
