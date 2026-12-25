/** Small sites whose slowest part is known, most of them from the stand-ins in `kinds.ts`, and what is said of them. */
import { called } from '@/core/site/edit/change';
import { verdict } from '@/core/site/run/counts/verdict';
import type { Plant } from '@/core/site/run/plant';
import type { Item, Settings, Spot } from '@/core/site/types';
import { chain, item, joined, portsOf } from '../made';

type Link = Parameters<typeof chain>[1];

/** The names of things in brackets, and the keys of robots. */
export const said = (plant: Plant): string => verdict(plant).words.map((w) => {
  if (typeof w === 'string' || 'name' in w) return typeof w === 'string' ? w : w.name;
  const thing = plant.layout.items.get(w.thing);
  return `[${thing ? called(thing.item) : w.thing}]`;
}).join('');
export const go = (plant: Plant, minutes: number): Plant => {
  for (let i = 0; i < minutes * 360; i++) plant.advance(1 / 6);
  return plant;
};

export const at = (x: number, y = 0, yaw = 0): Spot => ({ x, y, yaw });
const BLANKS = { what: 'blank' };

/** Parts in, what is given, and Parts out; `n` is the number of both. */
export const line = (set: Settings, ...links: Link[]): Item[] => chain(at(0), ['infeed-1', set], ...links, ['outfeed-1']);

/** Blanks come to a mill, an operator loads it and takes them on. A part makes four ways of `trip` seconds, and is milled for `cycle`. */
export const milling = (cycle: number, trip = 2, every = 6, ...after: Link[]): Item[] => [
  ...chain(at(0), ['infeed-1', { ...BLANKS, every }], ['belt-1']),
  item('mill-1', 4, 2, 0, { cycle }), item('operator-1', 4, 0, 0, { from: 'belt-1', at: 'mill-1', to: 'belt-2', trip }),
  ...chain(at(6), ['belt-2'], ...after, ['outfeed-1']),
];

/** Two mills, side by side on the same belts or one after the other. */
export const mills = (way: 'beside' | 'after', cycle: number, second: number): Item[] => {
  const [first, ...rest] = milling(cycle, 2, 3), late = way === 'after', to = late ? 'belt-3' : 'belt-2';
  return [
    first, ...(late ? rest.filter((i) => i.id !== 'outfeed-1') : rest), item('mill-2', late ? 10 : 4, late ? 2 : -2, 0, { cycle: second }),
    item('operator-2', 9, 0, 0, { from: late ? 'belt-2' : 'belt-1', at: 'mill-2', to }), ...(late ? chain(at(12), ['belt-3'], ['outfeed-1']) : []),
  ];
};

/** Two people at benches in a row, a belt between them. A part makes four ways of 2 s, and is worked on for `work` and `second` seconds. */
export const benches = (work: number, second: number, last: Settings = {}): Item[] => [
  ...chain(at(0), ['infeed-1', { every: 3 }], ['belt-1']), item('bench-1', 4, 2), item('operator-1', 4, 0, 0, { from: 'belt-1', at: 'bench-1', to: 'belt-2', work }),
  ...chain(at(6), ['belt-2']), item('bench-2', 10, 2), item('operator-2', 10, 0, 0, { from: 'belt-2', at: 'bench-2', to: 'belt-3', work: second }), ...chain(at(12), ['belt-3', last], ['outfeed-1']),
];

/** A second line comes in from the side, at the merge of the first. */
export const joining = (all: Item[], every: number): Item[] => {
  const port = (i: Item, id: string) => portsOf(i).find((p) => p.id === id)!.at, belt = joined('belt-9', {}, 'out', port(all.find((i) => i.id === 'merge-1')!, 'side'));
  return [...all, belt, joined('infeed-2', { every }, 'out', port(belt, 'in'))];
};

/** Two lines meet before what is given. */
export const meeting = (every: number, side: number, ...after: Link[]): Item[] => joining(line({ every }, ['belt-1'], ['merge-1'], ...after), side);

/** A belt starts at the side of a thing; it leads to Parts out as well, or to nothing. */
const beside = (all: Item[], from: string, belt: string, ends: boolean, speed = 0.3): Item[] => {
  const side = portsOf(all.find((i) => i.id === from)!).find((p) => p.id === 'side')!.at;
  return [...all, ...chain(side, [belt, { speed }], ...(ends ? [['outfeed-2'] as const] : []))];
};

/** One line goes out two ways. */
export const parting = (set: Settings, sends: string, ends: boolean, speed = 0.3): Item[] =>
  beside(line(set, ['split-1', { sends }], ['belt-1', { speed }]), 'split-1', 'belt-2', ends, speed);

/** What a station turns down has a line of its own. */
export const sorting = (all: Item[], ends = true, station = 'station-1'): Item[] => beside(all, station, 'belt-7', ends);

/** Parts come into a ring that nothing leads out of. */
export const ring = (): Item[] => {
  const all = chain(at(0), ['merge-1'], ['bend-1'], ['bend-2'], ['belt-1', { length: 1.4 }], ['bend-3'], ['bend-4']);
  return [...all, joined('infeed-1', { every: 2 }, 'out', portsOf(all[0]).find((p) => p.id === 'side')!.at)];
};
