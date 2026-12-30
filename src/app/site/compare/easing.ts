/** Better places for all who work at several places of a line: they are looked for side by side, and then put together. */
import { DUST, type Found, eased } from '../../../core/site/robots/spot/line/station';
import type { Site } from '../../../core/site/types';

export interface Eased {
  site: Site;
  /** What is better, and in `site` now. */
  taken: Found[];
  /** The places of the line where nothing better was found. */
  best: Found[];
  /** Whether nothing is left out at any of them any more. */
  isAll: boolean;
  /** Why it couldn't be looked for everywhere. */
  wrong?: Error;
}

/** Looks at these places of a line on that site, in their order; `one` hears of each that is through. */
export type Asks = (site: Site, ons: readonly string[], one: () => void) => Promise<readonly (Found | Error | null)[]>;

/** `fits` is whether a site brings no new problem, and `through` hears for how many it is settled. */
export async function easedAt(from: Site, ons: readonly string[], ask: Asks, fits: (site: Site) => boolean, through: (many: number) => void = () => {}): Promise<Eased> {
  const its: Eased = { site: from, taken: [], best: [], isAll: true };
  // What is better at one place may leave no room for what is at the next: that is looked for again, with the others as they are then.
  let left = ons, again: Found[] = [], was = 0;
  while (left.length && left.length !== was) {
    let many = ons.length - left.length;
    const all = await ask(its.site, left, () => through(++many));
    again = [];
    for (const found of all) {
      if (!found || found instanceof Error) {
        [its.isAll, its.wrong] = [false, its.wrong ?? found ?? undefined];
        continue;
      }
      const next = found.gets > found.had + DUST ? eased(its.site, found) : null, isIn = !next || fits(next);
      if (!isIn) again.push(found);
      else if (next) [its.site] = [next, its.taken.push(found)];
      else its.best.push(found);
      its.isAll &&= !isIn || found.gets > 1 - DUST;
    }
    [was, left] = [left.length, again.map(({ on }) => on)];
  }
  return again.length ? { ...its, best: [...its.best, ...again.map((f) => ({ ...f, set: {}, robots: {}, gets: f.had }))], isAll: false } : its;
}
