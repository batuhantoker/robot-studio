/**
 * Driven rollers in zones: those of one zone turn together or stand. What lies on the same rollers goes along together, and a
 * good that stands starts once the zone before it is free. So goods close up, wait without pushing, and roll off one by one.
 */
import { into } from '../../frames';
import { type Good, lengthAlong } from '../../goods';
import type { Now } from '../../run/behaviour';
import { GAP, type Going, type Ride, type Way, ride } from './ride';

export interface ZoneMemory {
  rides: Ride[];
  /** By zone: how far its rollers have turned, and how far in the last step (m). */
  ran: number[];
  went: number[];
  /** By zone: how long its rollers have stood (s), counted up to `STANDS`. */
  stood: number[];
  /** The good that was handed on last, while it still lies on the rollers, and where along them it ends. */
  gone: { good: string; rear: number } | null;
  /** How far the front of the next one was past the start, -1 when it is further off. */
  come: number;
}

export interface Zones extends Going {
  way: Way;
  count: number;
}

/** What a place may be off, and a way too short to count as going (m). */
const TINY = 1e-6, DUST = 1e-9;
/** A shorter stop is none: goods go on together after it, as if they had rolled (s, chosen). */
const STANDS = 0.3;

export const zoned = (count: number): ZoneMemory => {
  const all = (v: number) => Array<number>(count).fill(v);
  return { rides: [], ran: all(0), went: all(0), stood: all(STANDS), gone: null, come: -1 };
};

/** The zone in which a good ends, and the one its front is in. */
const zoneOf = (z: Zones, rear: number): number => Math.min(Math.max(Math.floor((rear / z.way.length) * z.count + TINY), 0), z.count - 1);
const zoneTo = (z: Zones, front: number): number => Math.min(Math.max(Math.ceil((front / z.way.length) * z.count - TINY) - 1, 0), z.count - 1);

/**
 * Up to where rollers are free behind a good that ends at `rear` and went `by` metres in this step: the zone it lies in is its own.
 * One it has just left has been free for only as long as it is off it, so that it doesn't matter how long the steps are.
 */
function free({ way: { length }, count }: Zones, rear: number, by: number): number {
  const start = (s: number) => (Math.min(Math.max(Math.floor((s / length) * count + TINY), 0), count) * length) / count, [was, is] = [start(rear - by), start(rear)];
  return Math.min(is, rear - GAP, was < is ? was + rear - is : Infinity);
}

/** Half of what a good takes up of the way, also when somebody has just taken it. */
function halfOf(now: Now, { good, turn }: Ride): number {
  const g = now.around.allGoods().find((o) => o.id === good);
  return g ? lengthAlong(g, turn) / 2 : 0;
}

const endOf = (now: Now, { way, port, hold }: Zones, good: Good): number => {
  const ahead = now.ahead(port, good);
  return way.length + (hold ? Math.min(ahead, 0) : ahead);
};

/** Where what was handed on ends by now; null when it was clear of the rollers before. */
function overEnd(now: Now, { gone }: ZoneMemory, { way }: Zones): ZoneMemory['gone'] {
  const good = gone && gone.rear < way.length - TINY && now.around.allGoods().find((g) => g.id === gone.good && g.on);
  if (!good) return null;
  const { x, yaw } = into(now.at, now.around.where(good));
  return { good: good.id, rear: x + way.length / 2 - lengthAlong(good, yaw) / 2 };
}

/** Move everything on by up to `step` metres; returns whether any rollers turned. */
export function roll(now: Now, m: ZoneMemory, z: Zones, step: number): boolean {
  const all = new Map(now.around.allGoods().map((g) => [g.id, g])), here = (r: Ride) => all.get(r.good)?.on === now.id;
  const went: (number | undefined)[] = m.ran.map(() => undefined), over = overEnd(now, m, z);
  const turn = (rear: number, front: number, by: number) => went.fill(by, zoneOf(z, rear), zoneTo(z, front) + 1);
  // What the next good has in front of it: where that ends, and how far it has gone in this step.
  let before = over && { rear: over.rear, by: Math.max(0, over.rear - m.gone!.rear) };
  if (before) turn(before.rear, z.way.length, before.by);
  const first = m.rides.find(here), end = first ? endOf(now, z, all.get(first.good)!) : 0;
  for (const r of m.rides.filter((o) => all.has(o.good))) {
    const half = halfOf(now, r), front = r.s + half, to = before ? free(z, before.rear, before.by) : Infinity;
    // On the same rollers as the one before it, it goes along with that; going already, it may follow it there; standing, it waits.
    const along = before && (front > to + TINY || m.stood[zoneTo(z, front)] < STANDS) ? Math.min(before.by, before.rear - GAP - front) : 0, most = Math.max(to - front, along);
    const on = here(r) ? Math.min(step, end - front, most) : 0, by = on > DUST ? on : 0;
    r.s += by;
    if (here(r)) turn(r.s - half, r.s + half, by);
    before = { rear: r.s - half, by };
  }
  // What comes in lies on the first rollers before it is handed over.
  const come = Math.max(-1, now.coming('in')), by = Math.min(step, come - Math.max(0, m.come));
  for (let k = 0; by > DUST && k <= zoneTo(z, come); k++) went[k] ??= by;
  const last = m.rides.filter((r) => r.s > z.way.length).at(-1);
  m.gone = last ? { good: last.good, rear: last.s - halfOf(now, last) } : over;
  m.come = come;
  m.went = went.map((v) => v ?? 0);
  m.ran = m.ran.map((r, k) => (r + m.went[k]) % 1000);
  m.stood = m.stood.map((s, k) => (m.went[k] ? 0 : Math.min(s + now.dt, STANDS)));
  // All have their places by now: this only lays them there, and hands on what is past the end.
  ride(now, m.rides, z.way, 0, { ...z, apart: true });
  return m.went.some((v) => v > 0);
}

/** How far the front of a good may come in at the start. */
export function roomIn(now: Now, m: ZoneMemory, z: Zones, good: Good): number {
  const last = m.rides.filter((r) => r.good !== good.id || good.on === now.id).at(-1), rear = last ? last.s - halfOf(now, last) : m.gone?.rear;
  if (rear === undefined) return endOf(now, z, good);
  const went = m.went[zoneOf(z, rear)], to = free(z, rear, went), room = went ? Math.max(to, Math.min(m.come + went, rear - GAP)) : to;
  return last ? room : Math.min(room, endOf(now, z, good));
}
