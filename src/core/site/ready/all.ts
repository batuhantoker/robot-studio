/** The ready-made stages, in the order they are offered. */
import { readSite } from '../saved';
import type { Item, Site } from '../types';
import { empty } from './empty';
import type { Ready } from './lay';
import { machining } from './machining';
import { packing } from './packing';
import { sorting } from './sorting';
import { storage } from './storage';
import { workshop } from './workshop';

export const READY: readonly Ready[] = [machining, packing, sorting, workshop, storage, empty];

/** As a stage of its own that nobody has changed yet. The robots that are there take its places in turn. */
export const siteOf = ({ name, items, places }: Ready, id: string, as = name): Site =>
  ({ ...readSite({ id, name: as, items })!, robots: places.map((at, i) => ({ key: i ? `r${i + 1}` : 'main', at })) });

/** The numbers and settings of things, however they are written down. */
const things = (items: readonly Item[]): string => JSON.stringify(readSite({ items })?.items);

/** Whether a stage is still just what a ready-made one was, with every robot at one of its places. */
export const isUntouched = ({ items, robots = [] }: Site): boolean =>
  READY.some((r) => r.items.length === items.length && things(r.items) === things(items) && robots.every(({ at }) => r.places.some((p) => p.x === at.x && p.y === at.y)));
