/** Where somebody stands about who has nothing to do yet: near the place, looking at it, and out of the way. */
import { out } from '../../frames';
import type { Placed } from '../../layout';
import type { Spot } from '../../types';
import { go } from '../walk/go';
import { others } from '../walk/others/crowd';
import { type Goal, type Walker, does, halt } from '../walk/walker';
import { STANDS, floorOf, roomAt } from '../ways/floor';
import { hurry, isQuick, openTo, shifted } from './stands';

/** Beside and behind where one stands at a thing (m). */
const SPOTS = [[-0.45, 0.95], [-0.45, -0.95], [-0.5, 1.4], [-0.5, -1.4], [-1.1, 0.7], [-1.1, -0.7], [-1.2, 0]] as const;
/** They like to have this much room, and need this much; and that much to the next one (m). */
const LIKE = 0.65, NEED = 0.36, APART = 0.95;

/** How much room there is at a place to wait; none when somebody is there already. */
export function roomFor(now: Walker, { x, y }: Pick<Spot, 'x' | 'y'>): number {
  const isNear = (at: Pick<Spot, 'x' | 'y'>) => Math.hypot(at.x - x, at.y - y) < APART;
  return others(now).some((o) => isNear(o) || (o.m?.spot && isNear(o.m.spot))) ? 0 : roomAt(floorOf(now.around.layout), x, y);
}

/** Right beside a conveyor, where they get at what comes along it. */
function rightAt(now: Walker, placed: Placed): Goal[] {
  return openTo(now, placed).flatMap((stand) => {
    const at = roomFor(now, stand) >= STANDS ? shifted(now, stand, 0) : null;
    return at ? [{ ...at, more: hurry(placed, at) }] : [];
  });
}

/** Beside and behind whoever works at a thing, looking at it. */
export const behind = (now: Walker, placed: Placed, spots: readonly (readonly [number, number])[] = SPOTS): (Goal & Spot)[] => openTo(now, placed).slice(0, 4).flatMap((stand, i) => spots.flatMap(([x, y]) => {
  const at = out(stand, { x, y, yaw: Math.atan2(-y, 0.6 - x) }), room = roomFor(now, at);
  return room < NEED ? [] : [{ ...at, more: 0.6 * i + Math.hypot(x, y) + 4 * Math.max(0, LIKE - room) }];
}));

/** Good places to wait at an item: out of the way, unless things would be gone before they get there. */
function spotsAt(now: Walker, item: string): Goal[] {
  const placed = now.around.layout.items.get(item);
  if (!placed) return [];
  const right = isQuick(placed) && !now.m.load ? rightAt(now, placed) : [];
  return right.length ? right : behind(now, placed);
}

/** Wait near an item until there is something to do there. */
export function waits(now: Walker, item: string, pace: number): void {
  const { m } = now;
  if (!m.spot) {
    const goals = spotsAt(now, item);
    if (goals.length && go(now, goals, pace) !== 'none' && m.walk) {
      const { x, y, yaw } = m.walk.goal;
      m.spot = { x, y, yaw: yaw ?? 0 };
    } else if (!m.walk) does(m, 'stands', now.dt);
    return;
  }
  const got = go(now, [m.spot], pace);
  if (got === 'none') m.spot = null;
  if (got !== 'goes') does(m, 'stands', now.dt);
}

/** They have something to do now. */
export function waitsNoMore({ m }: Walker): void {
  if (!m.spot) return;
  m.spot = null;
  halt(m);
}
