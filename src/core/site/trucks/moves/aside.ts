/** Makes way for another truck, or for somebody who can't get past: to a place beside the line they go, and there it waits until they are through. */
import type { Layout } from '../../layout';
import type { WalkerMemory } from '../../people/walk/walker';
import type { Disc } from '../../people/ways/floor';
import { besideIt, truckFloor, turnsAt } from '../ways/fits';
import { routeTo } from '../ways/route';
import { runOf } from '../ways/run';
import { type Way, drives } from './drive';
import { hereOf } from './here';
import { ALONG, type Goer, type Going, HALF, STILL, crosses, goesFirst, mates, thereFor } from './mates';

/** Places to go to are looked for up to so far away (m), in so many directions. */
const REACH = 8, ROUND = 16;
/** People this near to it get so much room (m). It waits there for so long at the most (s), and if there is no such place it looks for one again after that time, as it does when it is held up on the way there; who hasn't got on for longer than the last of these stands (s). */
const BESIDE = 1.5, PEOPLE = 1.26, WAITS = 25, FOOT = 8, SHORT = 6, AGAIN = 2, STUCK = 5, STANDS = 0.5;

/** The stage a way aside was found on. */
const foundOn = new WeakMap<Way, Layout>();

function aside(now: Going, rooms: readonly Disc[]): Way | null {
  const { m, around: { layout } } = now, at = hereOf(now), floor = truckFloor(layout), there = thereFor(now), spots = [];
  for (let r = 0.5; r <= REACH; r += 0.5) for (let k = 0; k < ROUND; k++) {
    const x = at.x + r * Math.cos((2 * Math.PI * k) / ROUND), y = at.y + r * Math.sin((2 * Math.PI * k) / ROUND);
    if (rooms.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + HALF) && turnsAt(floor, there.others, x, y)) spots.push({ x, y, yaw: at.yaw, of: '', straight: 0, pace: 0.6 });
  }
  const route = spots.length ? routeTo(layout, { at, berth: m.berth }, spots, there) : null;
  if (!route) return null;
  const way: Way = { from: m.berth, to: '', berth: { ...spots[route.goal], yaw: runOf(route.legs[route.legs.length - 1], floor).yaw.at(-1)! }, legs: route.legs, leg: 0, s: 0, comes: m.berth ? Math.max(0, m.berth.straight - Math.hypot(at.x - m.berth.x, at.y - m.berth.y)) : 0 };
  foundOn.set(way, layout);
  return crosses(now, way) ? null : way;
}

const isTruck = ({ around }: Going, id: string): boolean => around.layout.items.get(id)?.kind.id === 'truck';
/** Whether another truck, or somebody on foot who doesn't get past, asks it to make way. */
const isAsked = (now: Going, id: string): boolean => (isTruck(now, id) ? (now.around.memory(id) as Goer).asks === now.id : (now.around.memory(id) as WalkerMemory).asks.startsWith(`${now.id} `));

/** Whoever it has to make way for now, and the room they need. */
function asked(now: Going): { id: string; rooms: readonly Disc[] } | null {
  const { m, id: own, time, around, around: { layout } } = now, who = mates(now).find(([id, o]) => o.asks === own && (m.asks !== id || o.stays === own || goesFirst(id, o, own, m)));
  if (who) return { id: who[0], rooms: who[1].wants };
  for (const { id, part } of around.bodies()) if (part === undefined && layout.items.has(id) && isAsked(now, id)) {
    const { walk, penned } = around.memory(id) as WalkerMemory;
    // Who can go aside does so for a truck.
    if (walk && (m.asks !== id || penned > time)) return { id, rooms: walk.line.map(([x, y]) => ({ x, y, r: ALONG })) };
  }
  return null;
}

const goes = (now: Going, id: string, rooms: readonly Disc[], wait: number): boolean => {
  const { m, time } = now, way = aside(now, rooms);
  if (way) [m.yields, m.way, m.until, m.stuck, m.speed, m.stays] = [id, way, time + wait, 0, 0, ''];
  else [m.stays, m.until] = [id, time + AGAIN];
  return !!way;
};

/** Away from somebody on foot right beside it, who can't get past either. */
export function letsPass(now: Going): boolean {
  const here = hereOf(now), near = now.around.bodies().filter((b) => b.part === undefined && now.around.layout.items.has(b.id)).map((b) => ({ ...b, far: besideIt(here, b.x, b.y) }));
  const who = near.sort((a, b) => a.far - b.far)[0];
  return !!who && who.far < BESIDE && now.time >= now.m.until && goes(now, who.id, [{ x: who.x, y: who.y, r: PEOPLE }], SHORT);
}

/** True while it makes way for somebody. */
export function makesWay(now: Going, pace: number): boolean {
  const { m, time, around } = now;
  if (!m.yields) {
    // Who gets on, or turns round for the next bit of its way, is soon gone anyway.
    const by = m.speed > STILL || (m.way && m.stuck < STANDS) || time < m.until ? null : asked(now);
    return !!by && goes(now, by.id, by.rooms, isTruck(now, by.id) ? WAITS : FOOT);
  }
  const isMoved = !!m.way && foundOn.get(m.way) !== around.layout, isThrough = !m.way && isTruck(now, m.yields) && !isAsked(now, m.yields);
  if (isMoved || isThrough || time > m.until || m.stuck > STUCK) {
    if (m.stuck > STUCK) [m.stays, m.until] = [m.yields, time + AGAIN];
    if (m.speed > STILL && m.way) drives(now, 0);
    else [m.yields, m.way, m.speed] = ['', null, 0];
    return !!m.yields;
  }
  if (m.way && drives(now, pace)) [m.in, m.berth] = ['', null];
  return true;
}
