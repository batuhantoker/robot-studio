/** The ready-made stages, in the order they are offered. */
import { neatSpot } from '../edit/snap/grid';
import { WEARS } from '../robots/fields';
import { readSite } from '../saved';
import type { Item, Placement, Site } from '../types';
import { empty } from './empty';
import { finishing } from './finishing';
import type { Ready } from './lay';
import { machining } from './machining';
import { packing } from './packing';
import { sorting } from './sorting';
import { storage } from './storage';
import { workshop } from './workshop';

export const READY: readonly Ready[] = [machining, packing, sorting, workshop, storage, finishing, empty];

/** As a stage of its own that nobody has changed yet: with the robots that work there, or the second choice where the library doesn't have them all, and then the places for others. */
export function siteOf({ name, items, robots = [], seconds = robots, places }: Ready, id: string, as = name, has: (robot: string) => boolean = () => true): Site {
  const work = robots.every((r) => has(r.entry!.split(WEARS)[0])) ? robots : seconds;
  return readSite({ id, name: as, items, robots: [...work, ...places.map((at) => ({ at }))].map((r, i) => ({ key: i ? `r${i + 1}` : 'main', ...r })) })!;
}

/** The numbers and settings of things, however they are written down. */
const things = (items: readonly Item[]): string => JSON.stringify(readSite({ items })?.items.map((i) => ({ ...i, at: neatSpot(i.at) })));

/** Whether a stage is still just what a ready-made one was, with every robot at work as it was there, or at one of its places. */
export const isUntouched = ({ items, robots = [] }: Site): boolean =>
  READY.some((r) => r.items.length === items.length && things(r.items) === things(items)
    && robots.every(({ at, set }) => [...(r.robots ?? []), ...(r.seconds ?? []), ...r.places.map((p): Omit<Placement, 'key'> => ({ at: p }))].some((p) => p.at.x === at.x && p.at.y === at.y && (!set || JSON.stringify(set) === JSON.stringify(p.set)))));
