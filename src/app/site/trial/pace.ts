/** How robots get on where they are put, in the middle of what the stage does. */
import type { Site } from '../../../core/site/types';
import type { RobotSession } from '../../robots/session';
import { type Shelf, opened } from './open';

/** So long one is tried at a place to see how quick it is there, and so long, until a pallet is full, to see that it gets on. By then something has to be done, unless there is nothing to do (s). */
export const TRY = 300, PROOF = 900;
const BEGINS = 120;
/** An arm that is at work all the time counts as so much slower than one that has little to do. The next good is overdue after so many times the usual wait. */
const BUSY = 0.2, OVERDUE = 1.5;

/** Seconds from one good to the next, and some for being busy, for each of the robots at these places; no end of them where it only waits for others. A text says why one doesn't get on. `each` hears of every second. */
export async function paces(site: Site, keys: readonly string[], shelf: Shelf | null, there: ReadonlyMap<string, RobotSession>, seconds: number, each = () => {}): Promise<Map<string, number | string>> {
  const { plant, plant: { team, tally } } = await opened(site, shelf, { there, only: keys, each }), is = new Map<string, number | string>();
  const left = new Map(keys.map((key) => [key, { had: tally.of(key).parts, did: 0, last: 0 }]));
  for (let t = 1; t <= seconds && left.size; t++, each()) {
    plant.advance(1);
    for (const [key, one] of left) {
      const { state, passing, text = '' } = team.says(key) ?? {}, now = tally.of(key).parts - one.had;
      if (now > one.did) [one.did, one.last] = [now, t];
      if ((state === 'blocked' && passing) || (t >= BEGINS && !one.did && state !== 'waits')) [left.delete(key), is.set(key, text)];
    }
  }
  for (const [key, { did, last }] of left) {
    const every = did ? last / did : Infinity, isLate = seconds - last > OVERDUE * every;
    is.set(key, (isLate ? seconds / (did + 1) : every) * (1 + BUSY * tally.of(key, TRY).works));
  }
  return is;
}
