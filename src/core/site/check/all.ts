/** Everything that is wrong on a stage, the worst first, and what a button does about it. */
import type { Robots } from '../edit/place';
import { into, out } from '../frames';
import { type Layout, layout as laidOut } from '../layout';
import type { Site } from '../types';
import { built } from './built';
import { ends } from './ends';
import { goods } from './goods';
import { outside } from './outside';
import { clashes, overlaps } from './overlaps';
import { idle } from './people';
import { type Problem, about, pair } from './problem';

/** What a stage shows as it stands. Of two things that were moved the one that was moved `last` is to blame. */
export function problems(layout: Layout, robots: Robots, last: readonly string[] = []): Problem[] {
  const met = ends(layout, robots), said = new Set(met.map((p) => p.id));
  // Two ends that reach into each other are to be joined, not moved apart.
  const inside = overlaps(layout, robots, last).filter((p) => { const [a, b] = about(p); return !b || !said.has(pair('ends', a, b)); });
  const all = [...inside, ...met, ...built(layout), ...goods(layout), ...idle(layout, robots), ...outside(layout, robots)];
  return [...all.filter((p) => p.level === 'wrong'), ...all.filter((p) => p.level === 'care')];
}

/** Robots as they stand once a site is shown. */
const standingOn = ({ robots = [] }: Site, were: Robots): Robots => new Map([...were].map(([key, r]) => {
  const at = robots.find((o) => o.key === key)?.at ?? r.at;
  return [key, at === r.at ? r : { at, solids: r.solids.map((s) => ({ ...s, at: out(at, into(r.at, s.at)) })) }];
}));

/** Whether another site takes no joint apart and brings no problem that isn't there yet; `leads` is one that may come. */
export function isNoWorse(site: Site, layout: Layout, robots: Robots, leads?: string): boolean {
  const next = laidOut(site), all = (on: Layout, bodies: Robots) => [...problems(on, bodies).map((p) => p.id), ...clashes(on, bodies)], were = new Set(all(layout, robots));
  return next.next.size >= layout.next.size && all(next, standingOn(site, robots)).every((id) => were.has(id) || id === leads);
}

/** The first site that puts a problem right and is no worse otherwise; null when there is none. */
export function mended({ id, tries = [], leads }: Problem, layout: Layout, robots: Robots): Site | null {
  for (const make of tries) {
    const site = make();
    if (site !== layout.site && isNoWorse(site, layout, robots, leads) && !problems(laidOut(site), standingOn(site, robots)).some((p) => p.id === id)) return site;
  }
  return null;
}
