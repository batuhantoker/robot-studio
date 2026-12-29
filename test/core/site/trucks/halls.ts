/** A random hall with docks in its walls, pallets, trucks, things and passers-by: the same one for the same seed. `about` more people walk about in it. */
import { rng } from '@/core/math/random/rng';
import { problems } from '@/core/site/check/all';
import { newGood } from '@/core/site/goods';
import { layout } from '@/core/site/layout';
import { floorOf, roomAt } from '@/core/site/people/ways/floor';
import type { Plant } from '@/core/site/run/plant';
import type { PalletMemory } from '@/core/site/storage/pallet';
import type { Item, Path, Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

export interface Hall {
  items: Item[];
  /** Fills the pallets that go out full, and empties the others, every now and then. */
  works(plant: Plant): void;
}

export function hallOf(seed: number, about = 0): Hall {
  const next = rng(seed), from = (a: number, b: number) => a + (b - a) * next(), one = <T>(all: readonly T[]): T => all[Math.floor(next() * all.length)], long = from(10, 15), wide = from(8, 11), items: Item[] = [];
  const add = (id: string, x: number, y: number, yaw: number, set: Settings = {}, path?: Path) => items.push(item(id, x, y, yaw, set, path)), isClear = () => !problems(layout(site(...items)), new Map()).length;
  const put = (id: string, set: Settings, off = 0) => {
    for (let k = 0, edge = 1.2; k < 40; k++) {
      add(id, from(edge - long / 2, long / 2 - edge), from(edge - wide / 2, wide / 2 - edge), (one([0, 1, 2, 3]) * Math.PI) / 2, set);
      const { x, y } = items[items.length - 1].at;
      if (isClear() && items.every((i) => i.kind !== 'truck' || Math.hypot(i.at.x - x, i.at.y - y) >= off)) return;
      items.pop();
    }
  };
  add('hall-1', 0, 0, 0, { type: 'warehouse', length: long, width: wide, height: 4.5 });
  add('dock-1', -long / 2, from(2 - wide / 2, wide / 2 - 2), Math.PI, { stands: 'wall' });
  if (next() < 0.3) add('dock-2', long / 2, from(2 - wide / 2, wide / 2 - 2), 0, { stands: 'wall' });
  const [pallets, trucks] = [1 + Math.floor(next() * 3), 1 + Math.floor(next() * 2.4)];
  for (let i = 1; i <= pallets; i++) put(`pallet-${i}`, next() < 0.5 ? { load: 'none', high: 0.5 } : { cartons: 1 });
  for (let i = 1; i <= trucks; i++) put(`truck-${i}`, { pace: one([0.8, 1.2, 1.8]) });
  for (let i = 1, n = 1 + Math.floor(next() * 4); i <= n; i++) put(`${one(['rack', 'bench', 'shelf'])}-${i}`, {});
  for (let i = 1, n = Math.floor(next() * 4); i <= n; i++) {
    const path = Array.from({ length: 2 + Math.floor(next() * 3) }, (): [number, number] => [from(0.6 - long / 2, long / 2 - 0.6), from(0.6 - wide / 2, wide / 2 - 0.6)]), floor = floorOf(layout(site(...items)));
    if (path.some(([x, y]) => roomAt(floor, x, y) < 0.15)) continue;
    add(`passer-${i}`, 0, 0, 0, { walks: one(['back', 'round']) }, path);
    if (!isClear()) items.pop();
  }
  for (let i = 1; i <= about; i++) put(`passer-${10 + i}`, { walks: 'about' }, 1.5);
  const due = new Map(items.filter((i) => i.kind === 'pallet').map(({ id }) => [id, from(5, 40)]));
  return {
    items,
    works(plant) {
      for (const [id, time] of due) if (plant.time > time) {
        const { it, kind } = plant.layout.items.get(id)!, { there, done } = plant.memory(id) as PalletMemory;
        due.set(id, plant.time + from(20, 90));
        if (!there || done) continue;
        if (it.set.load !== 'none') plant.on(id).forEach((g) => plant.drop(g));
        else for (const at of kind.nests!(it, newGood('carton', ''))) plant.make('carton', id, at);
      }
    },
  };
}
