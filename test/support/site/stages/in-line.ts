/** A machine that stands in a line, with goods coming in and a way out behind it, for the tests of what each of them does with them. */
import type { Good, GoodId } from '@/core/site/goods';
import { Plant } from '@/core/site/run/plant';
import type { Settings, Site } from '@/core/site/types';
import { chain, item, joined, portsOf, site } from '../made';

export interface InLine {
  what?: GoodId;
  /** Of the machine. */
  set?: Settings;
  /** Whether a line is joined at its side. */
  side?: boolean;
  /** Whether goods are held at the end of the belts behind it. */
  hold?: boolean;
  /** Seconds between two that come. */
  every?: number;
}

/** Goods come over `belt-1`, and leave over `belt-2`, or at the side over `belt-3`. */
export function lineOf(id: string, { what = 'carton', set = {}, side = false, hold = false, every = 2 }: InLine = {}): Site {
  const it = item(id, 1, 2, 0.4, set), { width, height } = { width: 0.6, height: 0.85, ...set };
  return site(it, ...portsOf(it).flatMap((p) => {
    if (p.id === 'side' && !side) return [];
    const n = p.id === 'side' ? 3 : 2;
    if (p.way === 'out') return chain(p.at, [`belt-${n}`, { width, height, hold }], [`outfeed-${n}`, { width, height }]);
    const belt = joined('belt-1', { width, height }, 'out', p.at);
    return [belt, joined('infeed-1', { width, height, what, every }, 'out', portsOf(belt)[0].at)];
  }));
}

/** How many have come in or left there. */
export const count = (plant: Plant, id: string): number => (plant.memory(id) as { count: number } | undefined)?.count ?? 0;

/** All there is to know of a moment. */
export const moment = (plant: Plant): string => JSON.stringify([plant.time, [...plant.goods.values()], [...plant.layout.items.keys()].map((id) => plant.memory(id))]);

/** Runs it on, frame by frame, until something is so. */
export function until(plant: Plant, is: () => boolean, most = 120): void {
  for (const from = plant.time; !is(); plant.advance(1 / 60)) if (plant.time - from > most) throw new Error(`never: ${is}`);
}

/** A good that someone has in their hands at a place on the stage. */
export function inHands(plant: Plant, what: GoodId, at = { x: 0, y: 0, z: 0, yaw: 0 }, done: string[] = []): Good {
  const good = plant.make(what, plant.layout.site.items[0].id, { x: 0, y: 0, z: 0, yaw: 0 });
  plant.move(good, null);
  Object.assign(good, { at, done });
  return good;
}
