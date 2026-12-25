import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';
import { PeopleWatch } from '../watch';

const run = (seconds: number, ...items: Item[]): { plant: Plant; watch: PeopleWatch } => {
  const plant = new Plant(site(...items));
  return { plant, watch: new PeopleWatch(plant).run(seconds) };
};

describe('what somebody holds touches nothing', () => {
  it.each(['carton', 'tote', 'box', 'blank'])('out of a row on a running belt, a %s', (what) => {
    const { plant, watch } = run(150, item('infeed-1', -1.95, 0, 0, { every: 2, what }), item('belt-1', 0, 0, 0, { length: 3 }), item('pallet-2', 0, 3.2, 0, { load: 'none' }), item('carrier-1', 0.5, 1.6, 0, { from: 'belt-1', to: 'pallet-2' }));
    expect([...watch.wrong]).toEqual([]);
    expect(plant.on('pallet-2').length).toBeGreaterThanOrEqual(8);
  });

  it('when two take things side by side and turn round with them', () => {
    const { plant, watch } = run(200, item('pallet-1', 0, 0.65, 0), item('pallet-2', 0, -0.65, 0), item('pallet-3', 5, 0.65, 0, { load: 'none' }), item('pallet-4', 5, -0.65, 0, { load: 'none' }), item('carrier-1', 2.4, 0.6, 0, { from: 'pallet-1', to: 'pallet-4' }), item('carrier-2', 2.4, -0.6, 0, { from: 'pallet-2', to: 'pallet-3' }));
    expect([...watch.wrong]).toEqual([]);
    expect(plant.on('pallet-3').length + plant.on('pallet-4').length).toBeGreaterThanOrEqual(16);
    expect(watch.longest).toBeLessThan(6);
  });

  it('at a shelf in the corner of a hall', () => {
    const { plant, watch } = run(200, item('hall-1', 3, 3, 0, { length: 8, width: 8 }), item('shelf-1', -0.7, 1.2, 0, { filled: 100 }), item('pallet-2', 3.4, 1.4, 0, { load: 'none' }), item('carrier-1', 2, 1.2, 0, { from: 'shelf-1', to: 'pallet-2' }));
    expect([...watch.wrong]).toEqual([]);
    expect(plant.on('pallet-2').length).toBeGreaterThanOrEqual(12);
  });
});
