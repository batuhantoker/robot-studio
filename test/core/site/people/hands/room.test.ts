import { describe, expect, it } from 'vitest';
import { out } from '@/core/site/frames';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';
import { PeopleWatch, memoryOf } from '../watch';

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

describe('somebody who stands behind them while they draw a carton out of a flow rack', () => {
  const LONG = 8, ID = 'carrier-1';
  /** The first time they draw one out something stands behind them for a while, and `does` more as it comes. */
  function drawn(seconds: number, does = (_plant: Plant): void => {}) {
    const plant = new Plant(site(item('shelf-1', 0, 0, 0, { type: 'flow', filled: 100 }), item('pallet-2', 4, 2.5, 0, { load: 'none' }), item(ID, 2, 0, 0, { from: 'shelf-1', to: 'pallet-2' }))), says: string[] = [];
    let since = 0;
    const watch = new PeopleWatch(plant).run(seconds, () => {
      const { deed, at } = memoryOf(plant, ID);
      if (!since && deed?.step === 'lifts') {
        since = plant.time;
        does(plant);
        plant.robots = [{ id: 'robot-1', r: 0.3, ...out(plant.layout.items.get(ID)!.item.at, out(at, { x: -0.6, y: 0, yaw: 0 })) }];
      }
      if (!since || plant.time < since + LONG) return;
      plant.robots = [{ id: 'robot-1', x: -6, y: -6, r: 0.3 }];
      says.push(plant.says(ID)!.text);
    });
    return { plant, watch, says };
  }

  it('keeps the next one from sliding into it', () => {
    const { plant, watch } = drawn(60);
    expect([...watch.wrong]).toEqual([]);
    expect(plant.on('pallet-2').length).toBeGreaterThanOrEqual(3);
  });

  it('isn’t waited for any more once they have gone', () => {
    const { says } = drawn(20, (plant) => {
      const { load } = memoryOf(plant, ID), good = plant.goods.get(load!.good)!;
      // This one keeps it in there.
      plant.make('carton', 'shelf-1', { ...plant.poseOf(good), x: plant.poseOf(good).x - 0.05 });
    });
    expect(says.slice(5).filter((text) => /robot|free/.test(text))).toEqual([]);
    expect(says.at(-1)).toBe('Carries a carton to Pallet 2');
  });
});
