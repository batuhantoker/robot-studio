/** What goes round on the carriers of a sorter: each parcel gets on when it can and off at its exit, or comes round again. */
import { out } from '../../frames';
import { type Good, lengthAlong } from '../../goods';
import type { Now } from '../../run/behaviour';
import { type ExitMemory, hasRoom, layThrown } from './exits';
import { type Exit, type Plan, type SorterSet, along, round } from './oval';
import { type Getting, type InMemory, STRIPS, bringUp, comesTo, gettingAt, ready } from './takes';

export interface Load {
  good: string;
  /** Against the way of the loop. */
  turn: number;
  /** While it gets onto its carrier. */
  getting: Getting | null;
  /** The exit it goes to when it has no letter, and how often it has found its exit full. */
  to: string;
  again: number;
}

export interface SorterMemory {
  /** How far the loop has gone (m), up to its length; that is kept to see when the loop has changed. */
  gone: number;
  length: number;
  /** By carrier. */
  loads: (Load | null)[];
  ways: Record<string, InMemory>;
  exits: Record<string, ExitMemory>;
  /** How many without a letter there have been. */
  turns: number;
  /** Why something on it never gets off. */
  lost: string;
}

/** What a step works with: the goods it has, and the exits that lead on. */
export interface Going {
  now: Now<SorterSet, SorterMemory>;
  plan: Plan;
  goods: ReadonlyMap<string, Good>;
  open: readonly Exit[];
}

/** The exit a load goes to: the one with its letter, or for one without any those that lead on in turn. */
function exitFor({ open }: Going, load: Load, { to }: Good): Exit | undefined {
  return open.find((e) => (to ? e.letter === to : e.id === load.to)) ?? (to ? undefined : open[0]);
}

/** How far past a place on the loop something has come that has just gone `went` metres from `was`; undefined when it didn't get there or was past it. */
function past(plan: Plan, place: number, was: number, went: number): number | undefined {
  const far = round(place - was, plan);
  return far > 0 && far <= went ? went - far : undefined;
}

/** It comes by its exit: off it goes if there is room, else on to the next one or round again. */
function letGo(g: Going, load: Load, good: Good, exit: Exit, over: number): boolean {
  const { now, plan, goods, open } = g, { pace, height } = now.it.set, m = now.m.exits[exit.id], turn = load.turn + Math.PI / 2;
  if (hasRoom(now, m, exit, plan, good, turn, goods)) {
    m.thrown.push({ good: good.id, t: over / pace, pace, turn });
    layThrown(m, exit, height, goods);
    return true;
  }
  const next = open.indexOf(exit) + 1;
  if (!good.to) load.to = open[next % open.length].id;
  if (good.to || next === open.length) load.again++;
  return false;
}

/** All that is on carriers goes on by `went` metres. */
export function carry(g: Going, went: number): void {
  const { now, plan, goods } = g, { m } = now, { height } = now.it.set, was = m.gone;
  m.gone = round(was + went, plan);
  m.loads.forEach((load, k) => {
    const good = load && goods.get(load.good), from = was + k * plan.pitch;
    if (!good) return void (m.loads[k] = null);
    if (load.getting) {
      const way = plan.ways.find((w) => w.id === load.getting!.way)!, x = comesTo(load.getting, round(from + went - way.s, plan));
      if (x < STRIPS.from + STRIPS.long) return void (good.at = gettingAt(plan, way.s, load.getting, x, load.turn, height));
      load.getting = null;
    }
    const exit = exitFor(g, load, good), over = exit && past(plan, exit.s - plan.drop.before, from, went);
    if (over !== undefined && letGo(g, load, good, exit!, over)) m.loads[k] = null;
    else good.at = { ...out(along(plan, from + went), { x: 0, y: 0, yaw: load.turn }), z: height };
  });
}

/** At a way in: the one that waits sets off if a free carrier has come to where it has to be for that with the last `went` metres, and the next ones close up behind it. */
export function comeOn({ now, plan, goods, open }: Going, way: Plan['ways'][number], went: number): void {
  const { m } = now, { pace, height } = now.it.set, belt = m.ways[way.id], next = ready(belt, way, pace, goods), was = m.gone - went;
  const free = next ? m.loads.findIndex((load, k) => !load && past(plan, next.from, was + k * plan.pitch, went) !== undefined) : -1;
  if (next && free >= 0) {
    const { good, s: x, side, turn } = next.ride;
    m.loads[free] = { good, turn, getting: { way: way.id, x, side, pace }, to: goods.get(good)!.to || !open.length ? '' : open[m.turns++ % open.length].id, again: 0 };
    belt.rides.shift();
  }
  let rear = Infinity, by = 0;
  m.loads.forEach((load, k) => {
    if (load?.getting?.way !== way.id) return;
    const at = round(m.gone + k * plan.pitch - way.s, plan), x = comesTo(load.getting, at), good = goods.get(load.good)!, ends = x - lengthAlong(good, load.turn) / 2;
    if (k === free) good.at = gettingAt(plan, way.s, load.getting, x, load.turn, height);
    if (ends < rear) [rear, by] = [ends, x - Math.max(load.getting.x, comesTo(load.getting, at - went))];
  });
  bringUp(now, belt, plan, way, height, goods, rear, by);
}

/** What is said of goods that no exit takes; '' while there are none. */
export function lostOn({ now: { m }, plan, goods, open }: Going): string {
  const lost = m.loads.flatMap((load) => (load && goods.get(load.good)) ?? []).find(({ to }) => !open.some((e) => !to || e.letter === to));
  if (!lost) return '';
  if (!lost.to) return 'No exit leads on';
  return plan.exits.some((e) => e.letter === lost.to) ? `Exit ${lost.to} leads nowhere` : `No exit for ${lost.to}`;
}
