/** What comes to the way in of a machine in a line: whether it can go in as it lies, and how far. */
import { lying, nextIn } from '../../belts/parts/rails';
import { type Ride, type Way, room } from '../../belts/parts/ride';
import { type Good, wordsOf } from '../../goods';
import { aOf } from '../../products/words';
import type { Now } from '../../run/behaviour';

export type Lies = Pick<Ride, 'side' | 'turn'>;

/** Why a good can't go in that lies like this; '' when it can. */
export type Why = (good: Good, lies: Lies) => string;

/** What stands at a way in is this close to it (m). */
const THERE = 0.02;

/** "a carton". */
export const aGood = ({ what }: Good): string => aOf(wordsOf(what));

/** Why the good that waits at the way in doesn't come in; '' when none waits there for that. */
export function refused(now: Now, why: Why): string {
  const next = nextIn(now, 'in');
  return next && Math.abs(next.front) <= THERE ? why(next.good, lying(now, 'in', next.good)) : '';
}

/** How far the front of a good may come in: up to where it first waits, or to the last one there. */
export function roomTo(now: Now, rides: Ride[], way: Way, waits: number, good: Good, why: Why): number {
  const free = Math.min(waits, room(now, rides, way, { port: 'out' }, good));
  return why(good, lying(now, 'in', good)) ? Math.min(0, free) : free;
}
