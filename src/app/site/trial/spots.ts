/** Places for robots that can't get to everything where they stand: for each the first where it gets on, tried out for all of them together. */
import type { Place } from '../../../core/site/robots/spot/look';
import { LONG } from '../../../core/site/robots/spot/needs';
import type { Site } from '../../../core/site/types';
import { BEHIND } from '../start';
import { type Shelf, loaded, manned } from './open';
import { PROOF, TRY, paces } from './pace';
import { found, isStuck, jobsOn, movedTo } from './spot';

/** So often places are tried for those that don't get on. Finding a place for one takes about as long as so much of the stage's time, and looking whether one gets stuck so much (s). */
const ROUNDS = 4, FINDS = 150, LOOKS = 40;

/** How much is done after so many seconds, from 0 to 1: the first round is mostly enough, and each one after that is less likely. */
export const shareOf = (seconds: number, first: number, round: number): number => (seconds < first ? (0.8 * seconds) / first : 1 - 0.2 * 0.4 ** ((seconds - first) / round));

export interface Stuck {
  site: Site;
  keys: readonly string[];
  /** Those that get on so far. The ones among them that are going to get stuck get places as well. */
  others?: readonly string[];
}

/** By their keys. A text says why there is none for one. `tells` hears how much is done, from 0 to 1. */
export async function spotsFor({ site: sent, keys, others = [] }: Stuck, shelf: Shelf | null, tells: (share: number) => void = () => {}): Promise<Record<string, Place | string>> {
  const came = manned(sent, shelf), gives: Record<string, Place | string> = {}, round = BEHIND + PROOF, first = LONG + others.length * LOOKS + keys.length * FINDS + round;
  let { site } = came, seconds = 0;
  const goesOn = (by = 1) => tells(shareOf((seconds += by), first, round)), needs = jobsOn(site, [...keys, ...others], goesOn), sessions = await loaded(came, shelf);
  try {
    const all = [...keys, ...others.filter((key) => (goesOn(LOOKS), isStuck(site, key, sessions, needs.get(key)!)))];
    // Whether one gets to all of a stack only shows once that is full.
    const long = all.some((key) => needs.get(key)!.some(({ any, places }) => !any && places.length > 1)) ? PROOF : TRY;
    const bad = new Map(all.map((key) => { const { at, set } = site.robots!.find((r) => r.key === key)!; return [key, [{ at, stand: Number(set?.stand ?? 0) }] as Place[]]; }));
    let left = all;
    for (let i = 0; i < ROUNDS && left.length; i++) {
      for (const key of left) {
        const asks = needs.get(key)!, its = bad.get(key)!, next = asks.length ? found(site, key, sessions, asks, its).next().value : 'Has nothing to do there', isPlace = typeof next !== 'string';
        // One that finds none stays where it stood, and what went wrong at the last one says more.
        site = movedTo(site, key, isPlace ? next : its[0]);
        if (isPlace) its.push(next);
        gives[key] = isPlace ? next : gives[key] ?? next;
        goesOn(FINDS);
      }
      // One that got on may be in the way of another's new place, so all of them are tried again.
      const there = all.filter((key) => typeof gives[key] !== 'string'), is = there.length ? await paces(site, there, shelf, sessions, long, goesOn) : null;
      left = there.filter((key) => typeof is!.get(key) === 'string');
      for (const key of left) gives[key] = is!.get(key) as string;
    }
    return gives;
  } finally {
    sessions.forEach((s) => s.dispose());
  }
}
