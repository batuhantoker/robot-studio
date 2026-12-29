import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { PalletMemory } from '@/core/site/storage/pallet';
import type { Does } from '@/core/site/trucks/memory';
import type { Item, Site } from '@/core/site/types';
import { docked } from '../../../support/site/docked';
import { item, site } from '../../../support/site/made';
import { fill } from '../storage/handling';
import { TruckWatch, memoryOf, placeOf } from './watch';

const TRUCK = 'truck-1', DOCK = 'dock-1', P = 'pallet-1', ALL: Does[] = ['fetches', 'lifts', 'takes', 'changes', 'brings', 'lowers'];
const [dock, truck] = docked({ x: 4, y: 0, yaw: 0 }), pallet = item(P, -3, -1.5, 0.3, { load: 'none', high: 0.5 });
const there = (plant: Plant) => (plant.memory(P) as PalletMemory).there;

/** The stage as it is once the truck has been `at` something for a moment, and then changed. */
function changed(at: Does, change: (site: Site) => Site) {
  const plant = new Plant(site(pallet, dock, truck)), watch = new TruckWatch(plant), m = memoryOf(plant, TRUCK);
  fill(plant, P, 'carton');
  for (let i = 0; m.does !== at && i < 3000; i++) watch.run(1 / 30);
  watch.run(at === 'fetches' || at === 'takes' || at === 'brings' ? 4 : 0.4);
  expect(m.does).toBe(at);
  plant.refit(change(plant.layout.site));
  return { plant, watch: new TruckWatch(plant), m };
}
const without = (id: string) => ({ items, ...rest }: Site): Site => ({ ...rest, items: items.filter((i) => i.id !== id) });
const moved = (id: string, by: Partial<Item['at']>) => ({ items, ...rest }: Site): Site => ({ ...rest, items: items.map((i) => (i.id === id ? { ...i, at: { ...i.at, ...by } } : i)) });
const loose = (plant: Plant) => [...plant.goods.values()].filter((g) => !g.on).length;

describe.each(ALL)('while a truck %s', (does) => {
  it('it is put elsewhere, and goes on from there with what it has', () => {
    const { plant, watch, m } = changed(does, moved(TRUCK, { x: -1, y: 3, yaw: 1 }));
    expect([placeOf(plant, TRUCK), plant.on(TRUCK).length === Object.keys(m.load?.goods ?? {}).length]).toEqual([{ x: -1, y: 3, yaw: 1 }, true]);
    watch.run(110);
    expect([...watch.wrong, there(plant), plant.on(P).length, loose(plant), m.does]).toEqual([true, 0, 0, 'rests']);
  });

  it('it is taken away: the place has a pallet again as it began', () => {
    const { plant } = changed(does, without(TRUCK));
    plant.advance(0.1);
    expect([there(plant), loose(plant), [...plant.goods.values()].every((g) => g.on === P)]).toEqual([true, 0, true]);
  });

  it('the place is taken away: it gets rid of what it has, and parks', () => {
    const { plant, watch, m } = changed(does, without(P));
    watch.run(90);
    expect([...watch.wrong, m.load, plant.goods.size, placeOf(plant, TRUCK)]).toEqual([null, 0, truck.at]);
  });

  it('the place is moved: the pallet comes to where it is now', () => {
    const { plant, watch, m } = changed(does, moved(P, { x: -4, y: 1.5, yaw: 1 }));
    watch.run(150);
    expect([...watch.wrong, there(plant), m.does, plant.on(P).length]).toEqual([true, 'rests', 0]);
  });

  it('the dock is moved, and it drives to where that is now', () => {
    const { plant, watch, m } = changed(does, moved(DOCK, { x: 0, y: 6, yaw: Math.PI / 2 }));
    watch.run(150);
    expect([...watch.wrong, there(plant), m.does, plant.on(P).length]).toEqual([true, 'rests', 0]);
  });

  it('the dock is taken away: it says so, and goes on once there is one again', () => {
    const { plant, watch, m } = changed(does, without(DOCK));
    watch.run(40);
    if (!there(plant) || m.load) expect(plant.says(TRUCK)).toEqual({ state: 'blocked', text: 'Finds no loading dock' });
    plant.refit({ ...plant.layout.site, items: [...plant.layout.site.items, dock] });
    watch.run(110);
    expect([...watch.wrong, there(plant), m.does, plant.on(P).length]).toEqual([true, 'rests', 0]);
  });
});
