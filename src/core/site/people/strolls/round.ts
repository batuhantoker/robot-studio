/** Someone who walks a round that is laid out by its corners: back and forth, or round and round. */
import { out } from '../../frames';
import type { Say } from '../../run/behaviour';
import { say } from '../jobs/words';
import { find, mayLook } from '../walk/find';
import { go } from '../walk/go';
import { type Goal, does } from '../walk/walker';
import { type Point, STANDS, floorOf, roomAt } from '../ways/floor';
import { trackOf } from '../ways/track';
import type { Me } from './stroller';

/** They think of the next round so far before the end of this one (m). */
const SOON = 1;
export const WALKS = say('works', 'Walks');

/** The corner after this one, and the way they go on from there. */
function after(i: number, way: 1 | -1, n: number, round: boolean): [number, 1 | -1] {
  if (round) return [(i + 1) % n, 1];
  return i + way < 0 || i + way >= n ? [i - way, way === 1 ? -1 : 1] : [i + way, way];
}

/** From a corner on, those they go through without a stop, and the one where that ends: where they stop or turn round, or once they have been round. */
function legsFrom({ at, it: { set, path }, around: { layout } }: Me, i: number, way: 1 | -1, round: boolean): { via: Point[]; end: number; way: 1 | -1; goal: Goal } {
  const n = path.length, floor = floorOf(layout), all = [i], spot = (k: number): Point => { const { x, y } = out(at, { x: path[k][0], y: path[k][1], yaw: 0 }); return [x, y]; };
  while (!set.stops && (round ? all.length < n : i + way >= 0 && i + way < n)) {
    [i, way] = after(i, way, n, round);
    all.push(i);
  }
  // One that is too near to something is left out.
  while (all.length > 1 && roomAt(floor, ...spot(all[all.length - 1])) < STANDS) all.pop();
  const end = all.pop()!, [x, y] = spot(end);
  return { via: all.map(spot), end, way, goal: { x, y, yaw: null } };
}

function walksOn(now: Me): Say {
  const { m, it: { set, path }, around: { layout } } = now, n = path.length, round = set.walks === 'round' && n > 2;
  let legs = legsFrom(now, Math.min(m.next, n - 1), m.way, round);
  const track = m.walk && round && !set.stops ? trackOf(m.walk.line, floorOf(layout)) : null;
  // Nobody halts on a round where one line ends and the next one begins.
  if (track && track.long - m.walk!.s < SOON && mayLook(now)) {
    const next = legsFrom(now, legs.end, legs.way, round), walk = find(now, [next.goal], next.via);
    if (walk) [m.walk, m.claim, m.stop, m.next, m.way, legs] = [walk, null, null, legs.end, legs.way, next];
  }
  const got = go(now, [legs.goal], set.pace, m.walk ? [] : legs.via);
  // Where they can't get to a corner they try the next one.
  if (got !== 'goes') [m.next, m.way] = after(legs.end, legs.way, n, round);
  if (got === 'there') m.stay = set.stops;
  // Where there is no other corner to go to they stay, and it is as it was.
  return got === 'none' ? say('blocked', 'Can’t get to the next corner') : got === 'there' && m.say.state === 'blocked' ? m.say : WALKS;
}

/** One step on their round. */
export function goesRound(now: Me): Say {
  const { m, dt } = now;
  if (m.stay <= 0) return walksOn(now);
  m.stay = Math.max(0, m.stay - dt);
  does(m, 'stands', dt);
  return say('works', 'Stops for a moment');
}
