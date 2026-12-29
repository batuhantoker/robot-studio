/** What somebody could take up next, or where they could set down what they hold, and where they would stand for it. */
import { into, out, turned } from '../../frames';
import type { Good } from '../../goods';
import type { Placed } from '../../layout';
import type { Pose, Spot } from '../../types';
import { ABOVE, type Fit, OUT, type Way, fits } from '../hands/fit';
import { boxRound, isLeaning } from '../hands/lean';
import { NEAR, behind, deepOf } from '../hands/load';
import { AHEAD, ARMS, EASY } from '../hands/reach';
import { flows, ridesTo } from '../hands/rides';
import { backFrom } from '../hands/room';
import { isVain } from '../hands/vain';
import { others } from '../walk/others/crowd';
import { type Deed, type Walker, roundTo, spotOf } from '../walk/walker';
import { hurry, inFront, mayReach, openTo, shifted } from './stands';

/** Something to do, and what it costs besides the way there (m). */
export interface Aim {
  deed: Deed;
  more: number;
}

/** So many are looked at, the best first. */
const MANY = 8;
/** Nine times out of ten they have got hold of what comes by after so long (s). */
const HOLDS = 1.1;
/** Places on a conveyor that are nearer to each other than this are as good as one (m). */
const SAME = 0.25;

/** What it costs to reach for something there, seen from where they stand (m). */
const strain = ({ x, y }: Pose): number => 2 * Math.max(0, Math.hypot(x, y) - EASY) + Math.abs(y);

/** Whether another one goes for the same thing or the same place. */
const wanted = (now: Walker, is: (d: Deed) => boolean): boolean => others(now).some((o) => o.m?.deed && is(o.m.deed));

/** Whether somebody else is at something there. */
export const isBusy = (now: Walker, item: string): boolean => wanted(now, (d) => d.item === item);

const deedOf = (does: Deed['does'], { item }: Placed, good: string, to: Pose, stand: Spot, fit: Fit, room: { back: number; high: number }): Deed =>
  ({ does, item: item.id, good, home: { ...item.at }, to, stand, ...fit, ...room, off: 0, step: 'goes', time: 0, held: 0, last: [0, 0, 0], across: 0, up: 0 });

/** Whether they get at a place for a good from there and back with it, when it comes in from `side`, and how. */
function reaches(now: Walker, item: string, stand: Spot, { id, size }: Good, on: Pose, side = 0, but: string | null = id): Way | null {
  const box = boxRound(size, on), at = into(stand, box.at);
  return at.x >= 0.2 && Math.hypot(at.x, at.y) <= ARMS ? fits(now, item, stand, { at, size: box.size }, but, side) : null;
}

export const isInReach = (now: Walker, item: string, stand: Spot, good: Good, on: Pose, side = 0): boolean => reaches(now, item, stand, good, on, side) !== null;

/** Whether they get hold of what rides along a conveyor before it is gone. What rides with it is never in its way. */
export function getsHold(now: Walker, item: string, stand: Spot, good: Good): boolean {
  const on = now.around.where(good);
  return isInReach(now, item, stand, good, on) && ridesTo(now, item, on, HOLDS).every((p) => reaches(now, item, stand, good, p, 0, null));
}

/** Where they could stand for a place for a good, and how it gets there from them. What leans may be held by one end, and goes in from a side. */
function* standsFor(now: Walker, placed: Placed, good: Good, on: Pose): Iterable<Way & { stand: Spot }> {
  const { at, size } = boxRound(good.size, on);
  for (const place of openTo(now, placed)) for (const side of isLeaning(on) ? [0, -OUT, OUT] : [0]) {
    const ahead = Math.max(AHEAD, NEAR + deepOf(size, at.yaw - place.yaw) / 2);
    const stand = inFront(now, place, side ? { ...at, ...out({ ...at, yaw: place.yaw }, { x: 0, y: side, yaw: 0 }) } : at, undefined, ahead), way = stand && reaches(now, placed.item.id, stand, good, on, side);
    if (!way || isVain(now, placed.item.id, stand, on)) continue;
    yield { stand, ...way };
    break;
  }
}

/** Those in reach, the best first: things list them so, but a conveyor only lists them one after the other along its way, and there the nearest are the best. */
function bestOf<T>(now: Walker, placed: Placed, all: readonly T[], at: (one: T) => Pose): T[] {
  const stands = openTo(now, placed), can = all.filter((one) => mayReach(stands, at(one))), { x, y } = spotOf(now);
  if (!placed.ports.length) return can;
  const far = new Map(can.map((one) => [one, Math.hypot(at(one).x - x, at(one).y - y)]));
  return can.sort((a, b) => far.get(a)! - far.get(b)!);
}

/** What there is to take from an item: of a conveyor that runs, wherever it comes by. */
export function toTake(now: Walker, item: string, goods: readonly Good[]): Aim[] {
  const placed = now.around.layout.items.get(item)!, all: Aim[] = [];
  if (flows(now, item)) {
    const way = (placed.kind.nests?.(placed.it, goods[0]) ?? []).map((p) => out(placed.item.at, p));
    openTo(now, placed).forEach((place) => {
      const stand = shifted(now, place, 0), near = stand && !isVain(now, item, stand) && way.some((p) => Math.hypot(p.x - stand.x, p.y - stand.y) < ARMS), room = near && backFrom(now, item, stand, goods[0], Math.PI / 2, now.around.where(goods[0]).z);
      if (room) all.push({ deed: deedOf('take', placed, '', { ...stand, z: 0 }, stand, ABOVE, room), more: hurry(placed, stand) });
    });
    return all;
  }
  for (const good of bestOf(now, placed, goods, (g) => now.around.where(g)).slice(0, 3 * MANY)) {
    if (all.length >= MANY) break;
    if (wanted(now, (d) => d.good === good.id)) continue;
    const to = now.around.where(good), box = { id: good.id, size: boxRound(good.size, to).size };
    for (const { stand, fit, up } of standsFor(now, placed, good, to)) {
      const at = into(stand, to), room = backFrom(now, item, stand, box, at.yaw, up);
      if (room) all.push({ deed: deedOf('take', placed, good.id, to, stand, fit, room), more: strain(at) });
    }
  }
  return all;
}

/** A pose turned round so that it takes the least turning in the hands: from the front or from the back is the same to what lies flat. */
function eased(to: Pose, stand: Spot, yaw: number): Pose {
  if (isLeaning(to)) return to;
  const off = Math.abs(roundTo(yaw, to.yaw - stand.yaw));
  return off > Math.PI / 2 ? { ...to, yaw: turned(to.yaw + Math.PI) } : to;
}

/** Where on an item they could set down what they hold. */
export function toPut(now: Walker, item: string, good: Good, yaw: number): Aim[] {
  const placed = now.around.layout.items.get(item)!, rides = placed.ports.length > 0, all: Aim[] = [], places: Pose[] = [];
  for (const p of bestOf(now, placed, now.around.places(good, item), (at) => at)) if (!rides || places.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > SAME)) places.push(p);
  places.slice(0, 3 * MANY).forEach((place, i) => {
    if (all.length >= MANY || wanted(now, (d) => d.does === 'put' && d.item === item && Math.hypot(d.to.x - place.x, d.to.y - place.y) < 0.3 && Math.abs(d.to.z - place.z) < 0.1)) return;
    for (const { stand, fit, up } of standsFor(now, placed, good, place)) {
      const to = now.m.strict === item ? place : eased(place, stand, yaw), at = into(stand, to), turn = Math.abs(roundTo(yaw, at.yaw)), box = boxRound(good.size, at), from = behind(box.at.x, deepOf(box.size, at.yaw));
      const room = backFrom(now, item, stand, good, at.yaw, up, turn > 0.3, from) ?? backFrom(now, item, stand, good, at.yaw, up, false, from);
      if (room) all.push({ deed: deedOf('put', placed, good.id, to, stand, fit, room), more: (rides ? 0 : 0.12 * i) + strain(at) + 0.5 * turn });
    }
  });
  return all;
}
