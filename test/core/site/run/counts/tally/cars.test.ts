/** What is counted where cars go from place to place, with one at each of them from the start. */
import { expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { runs } from '../../../../../support/site/arms';
import { chain, site } from '../../../../../support/site/made';

it('says how long a car takes once one has come all the way, and not of those that stood there', () => {
  const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['carsin-1', { every: 30 }], ['carline-1', { wait: 5, car: 'roof' }], ['cartunnel-1', { time: 10, car: 'welded' }], ['carsout-1'])));
  const came = new Map<string, number>(), stood = new Set<string>(), took: number[] = [];
  let was = new Set<string>();
  for (let i = 0; i < 200 * 30; i++) {
    runs(plant, 1 / 30);
    const now = new Set(plant.goods.keys());
    for (const [id, { on }] of plant.goods) if (!was.has(id)) on === 'carsin-1' ? came.set(id, plant.time) : stood.add(id);
    for (const id of was) if (!now.has(id) && came.has(id)) took.push(plant.time - came.get(id)!);
    if (!took.length) expect(plant.tally.takes).toBeNull();
    was = now;
  }
  const { came: all, went, onTheWay, takes } = plant.tally;
  expect([stood.size, took.length > 2, went]).toEqual([2, true, 2 + took.length]);
  expect(takes).toBeCloseTo(took.reduce((a, b) => a + b, 0) / took.length, 1);
  expect(all).toBe(went + onTheWay.length);
});
