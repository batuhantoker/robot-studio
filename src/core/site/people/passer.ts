/** Someone who walks by: along a path, back and forth or round. */
import type { ChoiceField, Kind } from '../kind';
import type { Now, Say } from '../run/behaviour';
import type { Path } from '../types';
import { out } from '../frames';
import { type WorkerMemory, lives, look, pace, says, worker } from './jobs/day';
import { say } from './jobs/words';
import { bodySolid } from './person';
import { type Point, floorOf } from './ways/floor';
import { trackOf } from './ways/track';
import { find, mayLook } from './walk/find';
import { go } from './walk/go';
import { type Goal, does } from './walk/walker';

export interface PasserSet extends Record<string, number | string> {
  look: number;
  pace: number;
  walks: string;
  stops: number;
}

export interface PasserMemory extends WorkerMemory {
  /** The corner they go to next, and which way through the list they go. */
  next: number;
  way: 1 | -1;
  /** Seconds they stay where they are yet. */
  stay: number;
}

type Me = Now<PasserSet, PasserMemory>;

const HOME: Path = [[0, 0], [4, 0]];
/** They think of the next round so far before the end of this one (m). */
const SOON = 1;
const WALKS = say('works', 'Walks');

/** The corner after this one, and the way they go on from there. */
function after(i: number, way: 1 | -1, n: number, round: boolean): [number, 1 | -1] {
  if (round) return [(i + 1) % n, 1];
  return i + way < 0 || i + way >= n ? [i - way, way === 1 ? -1 : 1] : [i + way, way];
}

const start = (path: Path): PasserMemory => {
  const [[x, y], [u, v]] = path.length > 1 ? path : HOME;
  return { ...worker(WALKS), at: { x, y, yaw: Math.atan2(v - y, u - x) }, next: 1, way: 1, stay: 0 };
};

const walks: ChoiceField = { type: 'choice', label: 'Walks', options: [['back', 'Back and forth'], ['round', 'Round and round']], start: 'back' };

/** From a corner on, those they go through without a stop, and the one where that ends: where they stop or turn round, or once they have been round. */
function legsFrom({ at, it: { set, path } }: Me, i: number, way: 1 | -1, round: boolean): { via: Point[]; end: number; way: 1 | -1; goal: Goal } {
  const n = path.length, spot = (k: number) => out(at, { x: path[k][0], y: path[k][1], yaw: 0 }), via: Point[] = [];
  while (!set.stops && (round ? via.length < n - 1 : i + way >= 0 && i + way < n)) {
    const { x, y } = spot(i);
    via.push([x, y]);
    [i, way] = after(i, way, n, round);
  }
  const { x, y } = spot(i);
  return { via, end: i, way, goal: { x, y, yaw: null } };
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

function strolls(now: Me): Say {
  const { m, dt } = now;
  if (now.time < m.lost) {
    does(m, 'stands', dt);
    return m.say;
  }
  if (m.stay <= 0) return walksOn(now);
  m.stay = Math.max(0, m.stay - dt);
  does(m, 'stands', dt);
  return say('works', 'Stops for a moment');
}

export const passer: Kind<PasserSet, PasserMemory> = {
  id: 'passer',
  group: 'people',
  label: 'Passer-by',
  hint: 'Walks a round you lay out',
  fields: { walks, stops: { type: 'number', label: 'Stops at corners for', min: 0, max: 60, step: 1, start: 0, unit: 's' }, pace, look },
  path: HOME,
  solids: ({ path }, m) => [bodySolid(m ?? start(path))],
  runs: {
    start: ({ path }) => start(path),
    step(now) {
      const { m, it: { set } } = now;
      lives(now, set.pace, () => (m.say = strolls(now)));
    },
    frees: () => false,
    says,
    adapt: () => {},
  },
};
