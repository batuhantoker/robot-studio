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
import type { Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import type { Held } from './held';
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

/** Places to set a good down: those where the arm reaches best, and before them, on what isn't a conveyor, the first in its order. */
export function spots({ plant, planner }: Pick<Chooser, 'plant' | 'planner'>, good: Good, to: string): Pose[] {
  const all = plant.places(good, to), [x, y] = planner.arm.base.p, off = (p: Pose) => Math.abs(Math.hypot(p.x - x, p.y - y) - BEST * planner.far), first = plant.layout.items.get(to)?.kind.group === 'belts' ? [] : all.slice(0, PLACES);
  return [...first, ...all.filter((p) => !first.includes(p)).sort((a, b) => off(a) - off(b)).slice(0, PLACES)];
}

/** It doesn't get there as things are now. */
export const shut = (text: string): Say => ({ ...say('blocked', text), passing: true });

/** Why it doesn't get to a thing: as things are now, or for good. */
export function unreached({ plant, planner }: Pick<Chooser, 'plant' | 'planner'>, id: string): Say {
  const text = `Can’t reach ${nameOf(plant.layout, id)}`;
  return planner.misses(id) ? say('blocked', text) : shut(text);
}

/** Why it waits, when there is nothing it could take. */
function idle({ plant, set }: Chooser): Say {
  const around = seen(plant), { layout, layout: { items } } = plant, { from, at, to } = set, name = (id: string) => nameOf(layout, id);
  if (!items.has(from) && !items.has(at)) return say('blocked', 'Has nowhere to take things from');
  if (!items.has(to) && !items.has(at)) return say('blocked', 'Has nowhere to put things');
  const lying = items.has(from) ? around.offers(from) : [], no = refusal({ around }, items.has(at) ? at : to, lying);
  if (no) return say('blocked', no);
  if (items.has(at)) {
    const done = finished({ around }, at);
    if (done.length) return say('blocked', items.has(to) ? refusal({ around }, to, done) || `Waits for room on ${name(to)}` : 'Has nowhere to put finished parts');
    return plant.on(at).length || lying.length ? say('waits', `Waits for ${name(at)}`) : say('waits', items.has(from) ? `Waits for a part on ${name(from)}` : 'Has nowhere to take parts from');
  }
  if (!lying.length || plant.places(lying[0], to).length) return say('waits', `Waits for something on ${name(from)}`);
  return plant.says(to)?.state === 'blocked' ? say('blocked', `${name(to)} is full`) : { ...say('waits', `Waits for room on ${name(to)}`), room: true };
}

/** The next errand, or why there is none; undefined while that is still being worked out. */
export function choose(now: Chooser): Errand | Say | undefined {
  const { plant, planner, here, left, set } = now, { arm } = planner, name = (id: string) => nameOf(plant.layout, id), off = [set.from, set.at, set.to].find((id) => plant.layout.items.has(id) && planner.misses(id));
  if (off) return unreached(now, off);
  let why: Say | null = null, soon = '', coming = false, passes = true;
  const past = (held: Held | null) => ({ fits: (leg: Leg) => { const ok = now.passes(leg, held); passes &&= ok; return ok; } });
  for (const task of tasks(now)) for (const good of inTurn(plant, arm.base.p, task).slice(0, GOODS_AT_ONCE)) {
    const { from, to } = task, lies = plant.poseOf(good), holds = holdsFor(arm.grip, good, (GOODS[good.what] as GoodKind).steel), a = aGood(good.what);
    const is = now.stateOf(good);
    if (is !== 'lies' && !soon) [soon, coming] = [from, is === 'rides'];
    if (soon === from || lies.tilt || lies.roll) continue;
    if (arm.lifts !== null && good.mass > arm.lifts) { why ??= say('blocked', `${a[0].toUpperCase()}${a.slice(1)} is too heavy for it`); continue; }
    if (!holds.length) { why ??= say('blocked', `Its tool can’t hold ${a}`); continue; }
    const places = spots(now, good, to), ways: Omit<Errand, 'go'>[] = [];
    let gets = false;
    for (const [i, hold] of holds.entries()) {
      const held = { good, hold }, picks = planner.stops(from, lies, held, false);
      if (!picks) return undefined;
      gets ||= picks.length > 0;
      for (const at of picks.length ? places : []) {
        const puts = planner.stops(to, at, held, true);
        if (!puts) return undefined;
        if (!puts.length) continue;
        ways.push(...picks.flatMap((pick) => puts.map((put) => ({ ...held, from, lies, pick, to, at, put, text: task.text(good) }))));
        break;
      }
      // Leaning over is only for where there is no other way.
      if (ways.length && !hold.lean && holds[i + 1]?.lean) break;
    }
    const far = new Map(ways.map((e) => [e, apart(e.pick, e.put) + apart(here, e.pick) / 2]));
    for (const e of ways.sort((p, q) => far.get(p)! - far.get(q)!).slice(0, WAYS)) {
      const there = (swings: boolean) => planner.trip(here, e.pick, { gap: e.hold.open, at: [good, left] }, { ...past(null), swings }), brings = planner.trip(e.pick, e.put, { held: e, gap: e.hold.gap }, past(e));
      // With nothing in its hand it doesn't matter where the tool points on the way.
      const level = brings && there(false), go = level === null ? there(true) : level;
      if (go) return { ...e, go };
      if (brings === undefined || go === undefined) return undefined;
    }
    if (places.length) why ??= ways.length ? shut(passes ? `Finds no way from ${name(from)} to ${name(to)}` : 'Can’t get past another robot') : unreached(now, gets ? to : from);
  }
  return why ?? (soon ? { ...say('waits', `Waits for ${name(soon)}`), ...(coming && { coming }) } : idle(now));
}
