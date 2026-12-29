/** Gets a truck to where it is to be: finds a way once, keeps to it, and looks for another when that is of no use any more. */
import type { Solid } from '../../kind';
import type { Layout } from '../../layout';
import { overlap } from '../../solids';
import { boxAt } from '../body';
import { type Berth, berthsAt, isSame } from '../ways/berth';
import { IN, bulksOf, nearTo, truckFloor } from '../ways/fits';
import { NOBODY, leadsOn } from '../ways/onward';
import { isOpen, routeTo } from '../ways/route';
import { letsPass, makesWay } from './aside';
import { type Driver, HOME, type Way, drives } from './drive';
import { hereOf } from './here';
import { type Goer, type Going, HELD, SOMEBODY, STILL, crosses, leftOf, restOf, roomOf, thereFor } from './mates';

/** 'looks' while it isn't its turn to look for a way yet, 'aside' while it makes way for another. */
export type Arrival = 'goes' | 'there' | 'none' | 'waits' | 'looks' | 'aside';

/** Seconds until it looks again where there was no way, until it asks somebody on foot to make way for it, and until it goes back for them. */
const AGAIN = 1.5, ASKS = 1.5, BACK = 9;

/** Its own way, not that of others: these are asked for by the layout they were found on. */
const foundOn = new WeakMap<Way, Layout>();

function berthsOf({ id, around: { layout } }: Driver, item: string): Berth[] {
  const placed = layout.items.get(item === HOME ? id : item);
  return placed ? berthsAt(placed) : [];
}

/** Whether a berth is still where it was. */
export const isStill = (now: Driver, berth: Berth): boolean => berthsOf(now, berth.of).some((b) => isSame(b, berth));

/** Whether something has been put where it stands. */
export const isIn = (now: Driver): boolean => [...nearTo(truckFloor(now.around.layout), [], { ...hereOf(now), of: now.m.berth?.of }, []).values()].flat().some((deep) => deep > IN);

const isA = ({ around }: Going, id: string, kind: string): boolean => around.layout.items.get(id)?.kind.id === kind;
const isTruck = (now: Going, id: string): boolean => isA(now, id, 'truck');

/** Whether the way it is on still leads there, on the stage as it is now. */
function isGood(now: Driver, way: Way): boolean {
  const { layout } = now.around;
  if (foundOn.get(way) === layout) return true;
  if (!isStill(now, way.berth) || !isOpen(layout, hereOf(now), way.legs, thereFor(now), way.from ? [way.from, way.berth] : [way.berth])) return false;
  foundOn.set(way, layout);
  return true;
}

const looked = new WeakMap<Layout, number>();
/** To find a way takes a while: in one step only one of them does. */
function mayLook({ time, around: { layout } }: Going): boolean {
  if (looked.get(layout) === time) return false;
  looked.set(layout, time);
  return true;
}

/** Whether who is in its way won't get on before it does: somebody on foot, or another truck that stands there or waits for it. */
function isHeld(now: Going): boolean {
  if (!isTruck(now, now.m.met)) return true;
  const { way, met } = now.around.memory(now.m.met) as Goer;
  return now.m.stuck > HELD && (!way || met === now.id);
}

/** Whether another truck is on its way out of the way of this one. */
function getsOut(now: Going, id: string): boolean {
  if (!isTruck(now, id)) return false;
  const { yields, way } = now.around.memory(id) as Goer;
  return yields === now.id && !!way;
}

/** Asks the first one that stands on a line to make way for it, or whoever is in its way where it is. */
function asks(now: Going, way: Pick<Way, 'legs' | 'leg' | 's'>): void {
  const { m, around } = now, line = restOf(way), { yaw } = hereOf(now), all = around.bodies().filter((b) => around.layout.items.has(b.id)).flatMap((b) => bulksOf(around, b).map((bulk) => ({ id: b.id, bulk })));
  // At its end it stands as it came.
  const yawAt = (i: number) => { const j = Math.min(i, line.length - 2); return j < 0 ? yaw : Math.atan2(line[j + 1][1] - line[j][1], line[j + 1][0] - line[j][0]); };
  const isOn = (bulk: Solid) => line.findIndex(([x, y], i) => overlap(bulk, boxAt({ x, y, yaw: yawAt(i) }, 0.1)) > 0);
  const [first] = all.map(({ id, bulk }) => ({ id, at: isOn(bulk) })).filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at);
  m.asks = first?.id ?? (all.some(({ id }) => id === m.met) ? m.met : '');
  m.wants = m.asks ? roomOf(way) : [];
}

/** A way to the nearest of some items, but not to where it wouldn't get `on` from; 'later' when it isn't its turn to look, or somebody is in the way. */
function find(now: Going, items: readonly string[], on?: readonly string[]): Way | 'later' | null {
  const { m, time, around: { layout } } = now;
  if (time < m.lost) return m.after ? 'later' : null;
  if (!mayLook(now)) return 'later';
  const goals = items.flatMap((to) => (on ? leadsOn(layout, to, on) : berthsOf(now, to)).map((berth) => ({ to, berth }))), at = hereOf(now);
  const start = { at, berth: m.berth }, berths = goals.map((g) => g.berth), there = thereFor(now), route = routeTo(layout, start, berths, there);
  [m.lost, m.after, m.asks, m.wants] = [route ? 0 : time + AGAIN, '', '', []];
  if (!route) {
    const past = there.blocks.length ? routeTo(layout, start, berths, thereFor(now, false)) ?? routeTo(layout, start, berths, NOBODY) : null;
    if (!past) return null;
    asks(now, { legs: past.legs, leg: 0, s: 0 });
    m.after = isTruck(now, m.asks) ? m.asks : SOMEBODY;
    return 'later';
  }
  const { to, berth } = goals[route.goal], comes = m.berth ? Math.max(0, m.berth.straight - Math.hypot(at.x - m.berth.x, at.y - m.berth.y)) : 0, way: Way = { from: m.berth, to, berth, legs: route.legs, leg: 0, s: 0, comes };
  m.after = crosses(now, way);
  if (m.after) m.lost = time + AGAIN / 3;
  foundOn.set(way, layout);
  return m.after ? 'later' : way;
}

/** On to the nearest of some items that it can get to, and from there `on` to one of others. */
export function goes(now: Going, items: readonly string[], pace: number, on?: readonly string[]): Arrival {
  const { m, time } = now;
  // Where it is parked it stands free, and may leave either way.
  if (m.in === HOME) m.berth = null;
  // In a lorry it is in nobody's way, and what it has there is turned for the way it sets off on; and on its way in or out it gets back over the plate only in line.
  const isInLorry = isA(now, m.in || (m.berth?.of ?? ''), 'dock');
  if (!isInLorry && makesWay(now, pace)) return 'aside';
  if (!m.way && items.includes(m.in)) {
    m.asks = '';
    return 'there';
  }
  const holds = !!m.way && isGood(now, m.way), leads = holds && items.includes(m.way!.to);
  // It comes to a stop before it goes another way.
  if (holds && !leads && m.speed > STILL) {
    drives(now, 0);
    return 'looks';
  }
  // It doesn't move up while the other one gets out of its way.
  if (leads && getsOut(now, m.asks)) {
    m.after = m.asks;
    drives(now, 0);
    return 'waits';
  }
  if (!leads || (m.stuck > HELD && time >= m.lost)) {
    const { met, stuck } = m, next = find(now, items, on);
    // Another way is only worth it once it has stood there for as long as that takes longer.
    if (next && next !== 'later' && (!leads || leftOf(next) - leftOf(m.way!) < pace * stuck)) [m.way, m.stuck, m.speed] = [next, 0, 0];
    // Who can't be gone round is asked to go, or waited for, and somebody on foot let past.
    else if (leads) {
      m.lost = Math.max(m.lost, time + AGAIN);
      if (stuck > BACK && met && !isInLorry && letsPass(now)) return 'aside';
    } else {
      [m.way, m.speed, m.spin, m.stuck] = [null, 0, 0, m.after === SOMEBODY ? m.stuck + now.dt : 0];
      if (m.stuck > BACK && !isInLorry && letsPass(now)) return 'aside';
      return next ? (m.after ? 'waits' : 'looks') : 'none';
    }
  }
  if (m.asks && m.speed > STILL) m.asks = '';
  else if (!m.asks && m.way && m.stuck > ASKS && m.met && isHeld(now)) asks(now, m.way);
  return drives(now, pace) && items.includes(m.in) ? 'there' : 'goes';
}
