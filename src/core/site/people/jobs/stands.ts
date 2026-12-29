/** Where somebody stands for what they do at a thing: where its kind says, but with what they reach for right in front of them. */
import { flat, into, out } from '../../frames';
import type { Layout, Placed } from '../../layout';
import { topOf } from '../../solids';
import type { Pose, Spot } from '../../types';
import { AHEAD, ARMS, EASY } from '../hands/reach';
import { PERSON } from '../person';
import { isInside } from '../walk/cells';
import { others, without } from '../walk/others/crowd';
import { AIR } from '../walk/shape';
import type { Walker } from '../walk/walker';
import { type Floor, STANDS, floorOf, fromSolid, roomAt, solidsNear } from '../ways/floor';

/** So far they step to the side from there, and closer to the thing, as long as this much room is left round their middle (m). */
const ASIDE = 0.45, CLOSER = 0.2, CLOSE = 0.25;
/** How far to the side they reach for something (m). */
const REACH = 0.35;

/** It takes so long at the most to get hold of what comes by (s). */
export const GETS = 1.2;
/** They reach it from so far before them until so far past them, but only until its front gets to the end of the conveyor (m). */
const BEFORE = 0.6, PAST = 0.5, FRONT = 0.3;
/** So much further they rather walk for each metre they would be late (m). */
const WORTH = 10;
/** What has ridden along a conveyor sooner than this is gone before anybody gets there who waits further away (s). */
const QUICK = 5;
/** So far behind a place there is room enough to tell whether it is inside a cell; and what is higher than this and so near to the line to a thing keeps them from it (m). */
const BEHIND = 0.25, HIGH = 1.3, THIN = 0.06;

type Place = Pick<Pose, 'x' | 'y'>;

/** Whether somebody fits in there, whoever else is about. */
export const hasRoom = (now: Walker, { x, y }: Place): boolean => roomAt(floorOf(now.around.layout), x, y) >= STANDS;

const kept = new WeakMap<Placed, Spot[]>();
export function standsOf(placed: Placed): readonly Spot[] {
  let all = kept.get(placed);
  if (!all) kept.set(placed, (all = (placed.kind.stands?.(placed.it) ?? []).map((s) => out(placed.item.at, s))));
  return all;
}

/** Whether a fence is between a place and what somebody stands there for. */
const isCutOff = (floor: Floor, { solids }: Placed, stand: Spot): boolean => [0.1, 0.2, 0.3, 0.4].map((x) => out(stand, flat(x))).some(({ x, y }) =>
  solidsNear(floor, x, y).some((s) => s.at.z < HIGH && topOf(s) > HIGH && !solids.includes(s) && fromSolid(s, x, y) < THIN));

const split = new WeakMap<Layout, Map<Placed, readonly Spot[]>>();
/** Those of them with room that aren't fenced in with a light curtain or a door. */
function outsideOf(layout: Layout, placed: Placed): readonly Spot[] {
  let all = split.get(layout);
  if (!all) split.set(layout, (all = new Map()));
  let some = all.get(placed);
  if (!some) {
    const floor = floorOf(layout);
    some = standsOf(placed).filter((s) => ![s, out(s, flat(-BEHIND))].some((at) => isInside(layout, at)) && roomAt(floor, s.x, s.y) >= STANDS && !isCutOff(floor, placed, s));
    all.set(placed, some);
  }
  return some;
}

/** Those somebody goes to: at a conveyor that leads in among robots not in there, unless they have work in there anyway. */
export function openTo({ it: { set }, around: { layout } }: Walker, placed: Placed): readonly Spot[] {
  const all = standsOf(placed), some = placed.ports.length ? outsideOf(layout, placed) : all;
  if (!some.length || some.length === all.length) return all;
  const isShutIn = (id: unknown) => { const at = layout.items.get(String(id)); return !!at && standsOf(at).length > 0 && !outsideOf(layout, at).length; };
  return [set.from, set.at, set.to].some(isShutIn) ? all : some;
}

/** What speaks against a place beside a conveyor (m): near its start and its end there is little time to get at what comes fast. */
export function hurry({ ports, it }: Placed, stand: Spot): number {
  const [start, end] = (['in', 'out'] as const).map((way) => ports.find((p) => p.way === way));
  if (!start || !end) return 0;
  const before = Math.min(into(start.at, stand).x, BEFORE), past = Math.min(-into(end.at, stand).x - FRONT, PAST);
  return WORTH * Math.max(0, GETS * Number(it.set.speed) - before - past);
}

/** Whether one has to wait right beside a conveyor to get at what rides along it. */
export function isQuick({ kind, ports: [a, b], it }: Placed): boolean {
  return kind.group === 'belts' && !!a && !!b && Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) < QUICK * Number(it.set.speed);
}

/** Whether somebody else stands there, or is on their way to; or a robot does, so that there is no way there. */
export function isTaken(now: Walker, { x, y }: Place, only?: 'robot'): boolean {
  for (const o of others(now)) {
    if (only && o.what !== only) continue;
    const near = o.what === 'person' ? 2 * PERSON.r - 0.02 : PERSON.r + o.r + AIR;
    if (o.m?.deed && Math.hypot(o.m.deed.stand.x - x, o.m.deed.stand.y - y) < near) return true;
    if (!(o.m?.walk || o.m?.sway) && o.still > 0.5 && Math.hypot(o.x - x, o.y - y) < near && !(o.m && !o.m.deed)) return true;
  }
  return false;
}

/** What stands there that isn't a person. */
export const whatStands = (now: Walker, at: Place): 'robot' | 'truck' | '' => (!isTaken(now, at, 'robot') ? '' : without(now, 'trucks', () => isTaken(now, at, 'robot')) ? 'robot' : 'truck');

/** A place at a thing moved to its left, and up to `closer` metres nearer to the thing where there is room; null when nobody can stand there. */
export function shifted(now: Walker, stand: Spot, aside: number, closer = CLOSER, isFree = (at: Spot) => !isTaken(now, at)): Spot | null {
  const floor = floorOf(now.around.layout);
  for (let on = Math.min(Math.max(closer, 0), CLOSER); ; on = Math.max(0, on - 0.02)) {
    const at = out(stand, { x: on, y: aside, yaw: 0 });
    if (roomAt(floor, at.x, at.y) >= (on ? CLOSE : STANDS) && isFree(at)) return at;
    if (!on) return null;
  }
}

/** The same with something right in front of it, `ahead` metres away or more. */
export function inFront(now: Walker, stand: Spot, { x, y }: Place, isFree?: (at: Spot) => boolean, ahead = AHEAD): Spot | null {
  const to = into(stand, { x, y, yaw: 0 }), aside = Math.min(Math.max(to.y, -ASIDE), ASIDE);
  for (const by of [aside, aside / 2, 0]) {
    if (Math.abs(to.y - by) > REACH) break;
    const at = shifted(now, stand, by, to.x - ahead, isFree);
    if (at) return at;
  }
  return null;
}

/** The place at a thing from which they work on something there for a while, whoever else is about. */
export function toWork(now: Walker, placed: Placed, to: Place): Spot {
  const off = (s: Spot) => Math.abs(into(s, { ...to, yaw: 0 }).y), all = [...openTo(now, placed)].sort((a, b) => off(a) - off(b));
  for (const stand of all) {
    const at = inFront(now, stand, to, () => true);
    if (at) return at;
  }
  return all[0];
}

/** The place at a thing moved to its left or right until something beside it is in easy reach, and closer to it where it has to be, unless a robot stands there. */
export function beside(now: Walker, stand: Spot, to: Place): Spot {
  const { x, y } = into(stand, { ...to, yaw: 0 }), far = Math.abs(y) - Math.sqrt(Math.max(EASY ** 2 - x ** 2, 0)), by = far > 0 ? Math.sign(y) * Math.min(far, ASIDE) : 0;
  for (const closer of [0, CLOSER]) for (const aside of [by, 0]) {
    const at = shifted(now, stand, aside, closer, (a) => !isTaken(now, a, 'robot'));
    if (at) return at;
  }
  return stand;
}

/** Whether arms are long enough for something on a thing, as far as anyone can tell without a look at the room there. */
export const mayReach = (stands: readonly Spot[], to: Place): boolean => stands.some((stand) => {
  const { x, y } = into(stand, { ...to, yaw: 0 });
  return Math.abs(y) <= ASIDE + REACH && Math.hypot(x - CLOSER, Math.max(0, Math.abs(y) - ASIDE)) <= ARMS;
});

/** Whether nobody's arms are long enough for any of some places on a thing. */
export const isFar = (now: Walker, stands: readonly Spot[], places: readonly Place[]): boolean => places.every((to) => !mayReach(stands, to) || stands.every((stand) => {
  const { x, y } = inFront(now, stand, to, () => true) ?? stand;
  return Math.hypot(to.x - x, to.y - y) > ARMS;
}));
