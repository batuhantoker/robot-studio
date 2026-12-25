/** Gets somebody to where they want to be, and does what the others on the way make necessary. */
import { type Point, floorOf } from '../ways/floor';
import { type Track, placeAt, trackOf } from '../ways/track';
import { AVOIDS, aStep, detour, find, getsStuck, leadsPast, mayLook, stands } from './find';
import { SHUT, doorOf, isInVain } from './held';
import { follow } from './move';
import { letsPast, makesWay, whoBlocks } from './others/aside';
import { choose } from './others/choose';
import { someone } from './others/crowd';
import { WALL } from './others/meets';
import { waitsBefore } from './others/narrow';
import { type Goal, type Walker, does, halt, roundTo, spotOf } from './walker';

/** Seconds between two looks round, and until they look for a way again where there was none. */
const LOOKS = 0.25, AGAIN = 1.5;
/** Where they don't get on along a thing they think again after this long (s); it is about so far ahead of them (m). */
const GIVES_UP = 3, REACHES = 0.3;
/** Somebody who stands in the way for this long is gone round, and after so long asked to make room (s). */
const ROUND = 0.8, ASKS = 1.6;

export type Arrival = 'goes' | 'there' | 'none';

const same = (a: Goal, b: Goal): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 0.01 && (a.yaw === null || b.yaw === null ? a.yaw === b.yaw : Math.abs(roundTo(a.yaw, b.yaw)) < 0.01);

/** On towards the best of some places at this pace (m/s), by way of others if there are any. */
export function go(now: Walker, goals: readonly Goal[], pace: number, via: readonly Point[] = []): Arrival {
  const { m } = now;
  // The place is another one now, or something has been put in the way.
  if (m.walk && (!goals.some((g) => same(g, m.walk!.goal)) || trackOf(m.walk.line, floorOf(now.around.layout)).open < Infinity)) m.walk = null;
  if (!m.walk) {
    const { x, y, yaw } = spotOf(now), far = (g: Goal) => Math.hypot(g.x - x, g.y - y), [best] = [...goals].sort((a, b) => far(a) + (a.more ?? 0) - far(b) - (b.more ?? 0));
    if (best && !via.length && far(best) < 1e-3 && (best.yaw === null || Math.abs(roundTo(yaw, best.yaw)) < 1e-3)) return 'there';
    if (!best || now.time < m.lost) return 'none';
    m.walk = via.length ? null : aStep(now, best);
    if (!m.walk) {
      if (!mayLook(now)) return 'goes';
      m.walk = find(now, goals, via);
    }
    if (!m.walk) {
      halt(m);
      m.lost = now.time + AGAIN;
      return 'none';
    }
    m.look = m.stuck = 0;
  }
  if (goOn(now, pace)) {
    m.tries = null;
    // Who has stepped aside meanwhile is there, but not where they were going.
    return m.yields ? 'goes' : 'there';
  }
  if (!isInVain(now) && !(m.met === WALL && m.stuck >= GIVES_UP)) return 'goes';
  if (m.walk) getsStuck(now, placeAt(trackOf(m.walk.line, floorOf(now.around.layout)), m.walk.s + (m.load?.x ?? REACHES)), m.walk.goal);
  halt(m);
  [m.tries, m.lost] = [null, now.time + AGAIN];
  return 'none';
}

/** Before a door that stays shut they look for another way, once in a while; if there is none they wait on. */
function goesRound(now: Walker): void {
  const { m } = now, door = m.stuck > SHUT && now.time >= m.round ? doorOf(now) : null;
  if (!door || !mayLook(now)) return;
  [m.shut, m.round] = [door, now.time + AVOIDS];
  const other = find(now, [m.walk!.goal]);
  // Through the same door again, as there is no other way.
  if (other && !leadsPast(now, other, door)) [m.walk, m.stuck, m.claim, m.stop] = [other, 0, null, null];
}

/** Who has stood in the way for a while is gone round, or asked to make room where nobody gets past. */
function getPast(now: Walker, track: Track, who: string | undefined): void {
  const { m } = now, ahead = m.stuck > ROUND ? (who ? someone(now, who) : whoBlocks(now, track)) : undefined, other = ahead ?? (m.stuck > ROUND ? someone(now, m.met) : undefined);
  m.asks = '';
  if (!other || !stands(other)) return;
  // Not at every look: a search takes a while. And who is only in the way of their turn can't be gone round.
  const round = ahead && !m.walk!.steps && m.stuck % 2 < LOOKS + 0.05 && mayLook(now) ? detour(now) : null;
  if (round) [m.walk, m.stuck, m.claim, m.stop] = [round, 0, null, null];
  else if (m.stuck > ASKS) m.asks = other.id;
}

/** On along the line they have; true once they are at its end. */
function goOn(now: Walker, pace: number): boolean {
  const { m, dt } = now, floor = floorOf(now.around.layout);
  m.look -= dt;
  if (m.look <= 0) {
    m.look += LOOKS;
    let wait = waitsBefore(now, trackOf(m.walk!.line, floor));
    // Whoever comes out there would find them in the way.
    if (wait && !wait.clear && !m.yields && letsPast(now, wait.who)) wait = null;
    m.stop = wait && wait.stop;
    goesRound(now);
    getPast(now, trackOf(m.walk!.line, floor), wait?.who);
    if (!m.walk!.steps) choose(now, trackOf(m.walk!.line, floor), pace, wait ?? { stop: trackOf(m.walk!.line, floor).long, side: 0 });
  }
  const track = trackOf(m.walk!.line, floor);
  if (!follow(now, track, pace, m.stop ?? track.long)) return false;
  halt(m);
  return true;
}

/** Whether they are making way for somebody, which goes before all else; and if so, on with it. */
export function givesWay(now: Walker, pace: number): boolean {
  if (!makesWay(now)) return false;
  if (now.m.walk) goOn(now, pace);
  else does(now.m, 'stands', now.dt);
  return true;
}
