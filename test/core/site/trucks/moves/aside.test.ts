import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Item, Path } from '@/core/site/types';
import { docked } from '../../../../support/site/docked';
import { item, site } from '../../../../support/site/made';
import { fill } from '../../storage/handling';
import { TruckWatch, memoryOf, placeOf } from '../watch';

const Q = Math.PI / 2, P = 'pallet-1', TRUCK = 'truck-1', PASSER = 'passer-1';
const [dock, truck] = docked({ x: 8, y: 0, yaw: 0 });
/** A hall that a lane along x parts in two, from x = 0 to 3 and `gap` wide, between benches that reach to its walls: the only way from the pallet to the dock. */
const lane = (gap: number): Item[] => [
  item('hall-1', 5, 0, 0, { type: 'warehouse', length: 26, width: gap + 6 }),
  ...[1, -1].flatMap((side) => [0, 1].map((i) => item(`bench-${side > 0 ? 1 + i : 3 + i}`, 0.375 + 2.25 * i, side * (gap / 2 + 1.5), 0, { length: 3 }))),
];
const pallet = item(P, -3, -1.5, 0, { load: 'none', high: 0.5 });
const passes = (path: Path) => item(PASSER, 0, 0, 0, { walks: 'back', stops: 30 }, path);

/** For how many seconds each says something while a full pallet is fetched, how often it is changed, and what went wrong. */
function runs(items: Item[], seconds: number, before = (_plant: Plant): void => {}) {
  const plant = new Plant(site(...items)), watch = new TruckWatch(plant), said = new Map<string, number>();
  fill(plant, P, 'carton');
  watch.run(seconds, () => {
    before(plant);
    for (const id of plant.layout.items.keys()) if (plant.says(id)) said.set(`${id}: ${plant.says(id)!.text}`, (said.get(`${id}: ${plant.says(id)!.text}`) ?? 0) + 1 / 30);
  });
  return { plant, watch, said };
}

describe('people and trucks', () => {
  it('somebody who stands in the only way goes aside when the truck asks', () => {
    // They would stand there for half a minute.
    const { watch, said } = runs([dock, truck, pallet, ...lane(1.5), passes([[1.5, 0], [-1.5, 2.5]])], 110);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.changed).toBe(1);
    expect([...said.keys()]).toContain(`${PASSER}: Waits for the truck to pass`);
  });

  it('the truck stops before somebody who comes from the side, and goes on behind them', () => {
    const { watch } = runs([dock, truck, pallet, item(PASSER, 0, 0, 0, { walks: 'back' }, [[1.5, 3.5], [1.5, -3.5]])], 80);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.changed).toBe(1);
  });
});

it('of two trucks that have to do beside each other and in one lane, each makes way in time', () => {
  const other = item('pallet-2', -3, 1.8, 0, { load: 'none', high: 0.5 }), { watch, said } = runs([dock, truck, item('truck-2', -5.2, 0, Q), pallet, other, ...lane(1.6)], 150, (plant) => { if (!plant.on('pallet-2').length && plant.time < 1) fill(plant, 'pallet-2', 'carton'); });
  expect([...watch.wrong]).toEqual([]);
  expect([watch.changed, watch.longest < 20]).toEqual([2, true]);
  expect([...said.keys()].filter((s) => /^truck.*(Makes way|Waits)/.test(s)).length).toBeGreaterThan(0);
});

it('waits before somebody who doesn’t move, says who it is, and goes on when they are gone', () => {
  const { watch, said, plant } = runs([dock, truck, pallet, ...lane(1.5)], 160, (now) => void (now.robots = now.time < 60 ? [{ id: 'main', x: 1.5, y: 0, r: 0.4 }] : []));
  expect([...watch.wrong]).toEqual([]);
  expect(watch.changed).toBe(1);
  for (const text of ['Waits until the way is clear', 'Can’t get to Pallet']) expect([...said.keys()]).toContain(`${TRUCK}: ${text}`);
  expect([memoryOf(plant, TRUCK).does, placeOf(plant, TRUCK)]).toEqual(['rests', plant.layout.items.get(TRUCK)!.item.at]);
});
