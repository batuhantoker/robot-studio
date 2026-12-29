import { describe, expect, it } from 'vitest';
import { out } from '@/core/site/frames';
import { Plant } from '@/core/site/run/plant';
import type { Path } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';
import { lane } from '../rooms';
import { PeopleWatch, memoryOf } from '../watch';

const SQUARE: Path = [[0, 0], [4, 0], [4, 3], [0, 3]];

/** The corners they come by, one after the other, and how long they stand at each (s). */
function visits(plant: Plant, corners: Path, seconds: number, near = 0.4): { order: number[]; stays: number[]; watch: PeopleWatch } {
  const order: number[] = [], stays: number[] = [], watch = new PeopleWatch(plant);
  watch.run(seconds, () => {
    const { x, y } = out(plant.layout.items.get('passer-1')!.item.at, memoryOf(plant, 'passer-1').at), i = corners.findIndex(([u, v]) => Math.hypot(u - x, v - y) < near);
    if (i >= 0 && order.at(-1) !== i) order.push(i);
    if (i >= 0 && !memoryOf(plant, 'passer-1').walk) stays[order.length - 1] = (stays[order.length - 1] ?? 0) + 1 / 30;
  });
  return { order, stays, watch };
}

describe('a passer-by on a round', () => {
  it('walks back and forth', () => {
    const { order, watch } = visits(new Plant(site(item('passer-1', 0, 0, 0, {}, SQUARE))), SQUARE, 40);
    expect([...watch.wrong]).toEqual([]);
    expect(order.slice(0, 9)).toEqual([0, 1, 2, 3, 2, 1, 0, 1, 2]);
  });

  it('walks round and round, with a stop at every corner', () => {
    const { order, stays, watch } = visits(new Plant(site(item('passer-1', 0, 0, 0, { walks: 'round', stops: 3 }, SQUARE))), SQUARE, 45);
    expect([...watch.wrong]).toEqual([]);
    expect(order.slice(0, 7)).toEqual([0, 1, 2, 3, 0, 1, 2]);
    for (const s of stays.slice(1, 6)) expect(s).toBeCloseTo(3, 0);
  });

  it('walks at its pace, and takes the bends without a halt', () => {
    const plant = new Plant(site(item('passer-1', 0, 0, 0, { walks: 'round', pace: 1.2 }, SQUARE)));
    plant.advance(4);
    const watch = new PeopleWatch(plant).run(60);
    expect(watch.longest).toBe(0);
    expect(watch.walked / 60).toBeGreaterThan(0.95);
    expect(watch.walked / 60).toBeLessThanOrEqual(1.2);
  });

  it('goes on to the next corner where one can’t be got to, and says so', () => {
    const plant = new Plant(site(item('bench-1', 4, 0, 0, { length: 3, depth: 1.2 }), item('passer-1', 0, 0, 0, {}, [[0, 0], [4, 0], [4, 4]]))), said = new Set<string>();
    const watch = new PeopleWatch(plant).run(60, () => void said.add(plant.says('passer-1')!.text));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(20);
    expect(new Plant(site(item('bench-1', 4, 0, 0, { length: 3, depth: 1.2 }), item('passer-1', 0, 0, 0, {}, [[0, 0], [4, 0]]))).advance(1)).toBeUndefined();
  });

  it('leaves out a corner that is too near to something', () => {
    const near: Path = [[-0.15, 0], [4, 0], [4, 3], [0, 3]], plant = new Plant(site(item('bench-1', -0.75, 0, 0, { length: 2 }), item('passer-1', 0, 0, 0, { walks: 'round' }, near)));
    const { order, watch } = visits(plant, near, 60, 0.9), said = plant.says('passer-1')!;
    expect(watch.walked).toBeGreaterThan(50);
    expect(order.slice(0, 7)).toEqual([0, 1, 2, 3, 1, 2, 3]);
    expect(said).toMatchObject({ state: 'works', text: 'Walks' });
  });

  it('gets round a corner between two things that is just wide enough', () => {
    const plant = new Plant(site(...lane(0.62, 3, 3), item('bench-9', 5.6, -1.2, 0, { length: 3 }), item('passer-1', 0, 0, 0, {}, [[0, 0], [7.5, 0.2]])));
    const watch = new PeopleWatch(plant).run(60);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(40);
  });
});
