/** Where all who work at a place of a line get the most done, with the robots of the library. Null where nobody can do anything. */
import type { Hand, Other } from '../../../core/site/robots/spot/line/setup';
import { type Found, betterAt } from '../../../core/site/robots/spot/line/station';
import type { Site, Spot } from '../../../core/site/types';
import { bodyOf } from '../robots';
import { seekerOf, stood } from './crew';
import { type Shelf, loaded, manned, wornIn } from './open';
import { speedOf } from './spot';

/** Whoever stands further off than this from all of them can't be in anybody's way there (m), and doesn't have to load. */
const NEAR = 8;

export async function betterOn(sent: Site, on: string, shelf: Shelf | null): Promise<Found | null> {
  const came = manned(sent, shelf), { site } = came, robots = site.robots!, there = robots.filter((r) => r.set?.on === on), near = robots.filter(({ at }) => there.some((r) => Math.hypot(r.at.x - at.x, r.at.y - at.y) < NEAR));
  const sessions = await loaded({ ...came, site: { ...site, robots: near } }, shelf), hands: Hand[] = [], others: Other[] = [];
  try {
    for (const { key, at, set } of robots) {
      const session = sessions.get(key), its: Other = { key, body: (to: Spot) => bodyOf(key, session, to) }, seeker = session && there.some((r) => r.key === key) ? seekerOf(session, at) : '';
      if (typeof seeker === 'string') others.push(its);
      else hands.push({ ...its, ...seeker, speed: speedOf(site, key), stands: (to) => stood(session!, to.at, to.stand) });
      // What others meet of it hangs on how high it stands.
      if (session) stood(session, at, Number(set?.stand ?? 0));
    }
    return hands.length ? betterAt({ on, hands, others, wears: wornIn(came) }, site) : null;
  } finally {
    sessions.forEach((s) => s.dispose());
  }
}
