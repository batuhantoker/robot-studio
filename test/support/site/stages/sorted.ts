/** A loop sorter with a belt to every way in, and rollers at its exits that lead out or end. */
import type { Item, Settings, Site } from '@/core/site/types';
import { chain, item, joined, portsOf, site } from '../made';

export const SORTER = 'sorter-1';

export interface Sorted {
  every?: number;
  what?: string;
  /** Of the lanes behind the exits (m/s). */
  lane?: number;
  /** The exits, by their id, that nothing leads on from, and those whose lane ends. */
  open?: readonly string[];
  shut?: readonly string[];
}

export function sorted(set: Settings = {}, { every = 1.5, what = 'parcel', lane = 0.3, open = [], shut = [] }: Sorted = {}): Site {
  const it = item(SORTER, 0, 0, 0, set), ports = portsOf(it), items: Item[] = [it];
  for (const [i, { at }] of ports.filter((p) => p.way === 'in').entries()) {
    const belt = joined(`belt-${i + 1}`, { length: 3, speed: 1 }, 'out', at), start = portsOf(belt).find((p) => p.id === 'in')!.at;
    items.push(belt, joined(`infeed-${i + 1}`, { what, every, speed: 1 }, 'out', start));
  }
  for (const [i, { id, at }] of ports.filter((p) => p.way === 'out').entries()) {
    if (open.includes(id)) continue;
    const rollers = [`rollers-${i + 1}`, { length: 3, speed: lane, hold: shut.includes(id) }] as const;
    items.push(...(shut.includes(id) ? chain(at, rollers) : chain(at, rollers, [`outfeed-${i + 1}`, { speed: lane }])));
  }
  return site(...items);
}
