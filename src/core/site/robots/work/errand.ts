/** What a robot brings next: from where to where, held how, and by which way; or why there is nothing it can bring. */
import { GOODS, type Good, type GoodKind } from '../../goods';
import { refusal, suited } from '../../people/jobs/suits';
import { finished } from '../../people/jobs/tend';
import { aGood, nameOf, say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Pose } from '../../types';
import { holdsFor } from '../arm/holds';
import { apart } from '../arm/path';
import type { Arm, Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import type { Held } from '../moves/held';
import type { Planner } from './planner';

export interface Errand extends Held {
  /** Where it lies now, and where it is to lie, by the id of what is there. */
  from: string;
  lies: Pose;
  pick: Stop;
  to: string;
  at: Pose;
  put: Stop;
  text: string;
  /** The way to it. */
  go: Leg;
}

/** What a robot sees, and what it does with it. */
export interface Chooser {
  readonly plant: Plant;
  readonly set: JobSet;
  readonly planner: Planner;
  /** Where the arm is, and the good it let go of there. */
  readonly here: Stop;
  readonly left: Good | null;
  /** Whether a good lies still, is on its way, or is somebody else's whose turn comes first. */
  stateOf(good: Good): 'lies' | 'rides' | 'taken';
  /** Whether other arms could make room for a way with that in its hand. */
  passes(leg: Leg, held: Held | null): boolean;
}

export interface Task {
  goods: readonly Good[];
  from: string;
  to: string;
  text(good: Good): string;
}

/** So many goods and places are thought about at a time, and so many ways from one to the other. */
const GOODS_AT_ONCE = 3, PLACES = 3, WAYS = 12;
/** How much of its reach an arm likes to work at. */
const BEST = 0.6;
/** A good that has moved no more than this lies where it lay (m). */
const STILL = 2e-3;

export const alike = (a: Pose, b: Pose): boolean => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < STILL;

const seen = (plant: Plant) => ({
  layout: plant.layout, allGoods: () => [...plant.goods.values()], places: (g: Good, i: string) => plant.places(g, i), says: (i: string) => plant.says(i), offers: (i: string) => plant.on(i).filter((g) => plant.free(g)),
});

/** The most urgent first: a machine is emptied before it is filled. */
export function tasks({ plant, set }: Pick<Chooser, 'plant' | 'set'>): Task[] {
  const around = seen(plant), { layout, layout: { items } } = plant, there = (id: string) => (items.has(id) ? id : ''), [from, at, to] = [set.from, set.at, set.to].map(there), name = nameOf(layout, at);
  const offered = !from ? [] : items.get(from)!.kind.group === 'machines' ? finished({ around }, from) : around.offers(from);
  if (!at) return from && to ? [{ goods: suited({ around }, to, offered), from, to, text: (g) => `Brings ${aGood(g.what)} to ${nameOf(layout, to)}` }] : [];
  return [
    { goods: to ? suited({ around }, to, finished({ around }, at)) : [], from: at, to, text: () => `Unloads ${name}` },
    { goods: offered.filter((g) => around.places(g, at).length > 0), from, to: at, text: () => `Loads ${name}` },
  ];
}

/** On a conveyor the good that is furthest along comes first, elsewhere the one that is nearest to `base`. */
export function inTurn(plant: Plant, base: readonly number[], { goods, from }: Task): Good[] {
  const exit = plant.layout.items.get(from)!.ports.find((p) => p.way === 'out')?.at, [x, y] = exit ? [exit.x, exit.y] : base, far = (g: Good) => { const p = plant.poseOf(g); return Math.hypot(p.x - x, p.y - y); };
  return [...goods].sort((a, b) => far(a) - far(b));
}

/** Those places first where an arm with its base at `x` and `y` that gets so `far` reaches best. */
export function handy(places: readonly Pose[], [x, y]: readonly number[], far: number): Pose[] {
  const off = (p: Pose) => Math.abs(Math.hypot(p.x - x, p.y - y) - BEST * far);
  return [...places].sort((a, b) => off(a) - off(b));
}

/** Places to set a good down: those where the arm reaches best, and before them, on what isn't a conveyor, the first in its order. */
export function spots({ plant, planner }: Pick<Chooser, 'plant' | 'planner'>, good: Good, to: string, all: readonly Pose[] = plant.places(good, to)): Pose[] {
  const first = plant.layout.items.get(to)?.kind.group === 'belts' ? [] : all.slice(0, PLACES);
  return [...first, ...handy(all.filter((p) => !first.includes(p)), planner.arm.base.p, planner.far).slice(0, PLACES)];
}

/** Which way round the first joint goes from the one to the other: two ways that differ in that are a whole turn apart. */
const roundOf = ({ pick, put }: Pick<Errand, 'pick' | 'put'>): number => Math.round((put.out.at(-1)![0] - pick.out.at(-1)![0]) / Math.PI);

/** Why an arm can never carry a good like this, or ''. */
export function unfit({ grip, lifts }: Pick<Arm, 'grip' | 'lifts'>, good: Good): string {
  const a = aGood(good.what);
  if (lifts !== null && good.mass > lifts) return `${a[0].toUpperCase()}${a.slice(1)} is too heavy for it`;
  return holdsFor(grip, good, (GOODS[good.what] as GoodKind).steel).length ? '' : `Its tool can’t hold ${a}`;
}

/** It doesn't get there as things are now. */
export const shut = (text: string): Say => ({ ...say('blocked', text), passing: true });

/** It doesn't get there from where it stands. */
export const lost = (text: string): Say => ({ ...say('blocked', text), elsewhere: true });

/** Why it doesn't get to a thing: as things are now, or for good. */
export function unreached({ plant, planner }: Pick<Chooser, 'plant' | 'planner'>, id: string): Say {
  const text = `Can’t reach ${nameOf(plant.layout, id)}`;
  return { ...(planner.misses(id) ? {} : shut(text)), ...lost(text) };
}

/** Why it takes none of the ways it knows: there are none, or another robot is in all of them. */
export const noWay = (text: string, passes = true): Say => (passes ? { ...shut(text), ...lost(text) } : shut('Can’t get past another robot'));

/** Why it waits, when there is nothing it could take. */
function idle({ plant, set }: Chooser): Say {
  const around = seen(plant), { layout, layout: { items } } = plant, { from, at, to } = set, name = (id: string) => nameOf(layout, id);
  if (!items.has(from) && !items.has(at)) return say('blocked', items.has(set.on) ? 'Its tool can’t sand, paint or scan' : 'Has nowhere to take things from');
  if (!items.has(to) && !items.has(at)) return say('blocked', 'Has nowhere to put things');
  const lying = items.has(from) ? around.offers(from) : [], no = refusal({ around }, items.has(at) ? at : to, lying);
  if (no) return say('blocked', no);
  if (items.has(at)) {
    const done = finished({ around }, at);
    if (done.length) return say('blocked', items.has(to) ? refusal({ around }, to, done) || `Waits for room on ${name(to)}` : 'Has nowhere to put finished parts');
    return plant.on(at).length || lying.length ? say('waits', `Waits for ${name(at)}`) : say('waits', items.has(from) ? `Waits for a part on ${name(from)}` : 'Has nowhere to take parts from');
  }
  if (!lying.length || plant.places(lying[0], to).length) return say('waits', `Waits for something on ${name(from)}`);
  // What is wrong with a thing it tells itself.
  const its = plant.says(to);
  return its?.state === 'blocked' && !its.wrong ? say('blocked', `${name(to)} is full`) : { ...say('waits', `Waits for room on ${name(to)}`), room: true };
}

/** The way to bring a good that lies there to one of these places, or why there is none; undefined while that is still being worked out. */
export function errandFor(now: Omit<Chooser, 'set' | 'stateOf'>, { from, to, text }: Omit<Task, 'goods'>, good: Good, lies: Pose, places: readonly Pose[]): Errand | Say | undefined {
  const { plant: { layout }, planner, planner: { arm }, here, left } = now, holds = holdsFor(arm.grip, good, (GOODS[good.what] as GoodKind).steel), goes = spots(now, good, to, places), ways: Omit<Errand, 'go'>[] = [];
  let gets = false, passes = true;
  const past = (held: Held | null) => ({ fits: (leg: Leg) => { const ok = now.passes(leg, held); passes &&= ok; return ok; } });
  for (const [i, hold] of holds.entries()) {
    const held = { good, hold }, picks = planner.stops(from, lies, held, false);
    if (!picks) return undefined;
    gets ||= picks.length > 0;
    for (const at of picks.length ? goes : []) {
      const puts = planner.stops(to, at, held, true);
      if (!puts) return undefined;
      if (!puts.length) continue;
      ways.push(...picks.flatMap((pick) => puts.map((put) => ({ ...held, from, lies, pick, to, at, put, text: text(good) }))));
      break;
    }
    // Leaning over is only for where there is no other way.
    if (ways.length && !hold.lean && holds[i + 1]?.lean) break;
  }
  // Where one way round is shut, so are all that are much like it: only the best of each is tried.
  const far = new Map(ways.map((e) => [e, apart(e.pick, e.put) + apart(here, e.pick) / 2])), best = new Map<string, Omit<Errand, 'go'>>();
  for (const e of ways.sort((p, q) => far.get(p)! - far.get(q)!)) {
    const kind = [holds.indexOf(e.hold), roundOf(e)].join();
    if (!best.has(kind)) best.set(kind, e);
  }
  for (const e of [...best.values()].slice(0, WAYS)) {
    const there = (swings: boolean) => planner.trip(here, e.pick, { gap: e.hold.open, at: [good, left] }, { ...past(null), swings }), brings = planner.trip(e.pick, e.put, { held: e, gap: e.hold.gap }, past(e));
    if (brings === null) continue;
    // With nothing in its hand it doesn't matter where the tool points on the way.
    const level = brings && there(false), go = level === null ? there(true) : level;
    if (go) return { ...e, go };
    if (go === undefined) return undefined;
  }
  if (!ways.length) return unreached(now, gets ? to : from);
  return noWay(`Finds no way from ${nameOf(layout, from)} to ${nameOf(layout, to)}`, passes);
}

/** The next errand, or why there is none; undefined while that is still being worked out. */
export function choose(now: Chooser): Errand | Say | undefined {
  const { plant, planner, planner: { arm }, set } = now, off = [set.from, set.at, set.to].find((id) => plant.layout.items.has(id) && planner.misses(id));
  if (off) return unreached(now, off);
  let why: Say | null = null, soon = '', coming = false;
  for (const task of tasks(now)) for (const good of inTurn(plant, arm.base.p, task).slice(0, GOODS_AT_ONCE)) {
    const { from, to } = task, lies = plant.poseOf(good), is = now.stateOf(good), no = unfit(arm, good);
    if (is !== 'lies' && !soon) [soon, coming] = [from, is === 'rides'];
    if (soon === from || lies.tilt || lies.roll) continue;
    const places = no ? [] : plant.places(good, to), next = no ? say('blocked', no) : errandFor(now, task, good, lies, places);
    if (!next || 'go' in next) return next;
    if (no || places.length) why ??= next;
  }
  return why ?? (soon ? { ...say('waits', `Waits for ${nameOf(plant.layout, soon)}`), ...(coming && { coming }) } : idle(now));
}
