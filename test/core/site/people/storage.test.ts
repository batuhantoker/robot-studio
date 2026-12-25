import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Item, Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';
import { PeopleWatch } from './watch';

type End = readonly [id: string, set?: Settings];

/** From where to where, and for how long until all of it has been brought (s). */
const TRIPS: readonly (readonly [what: string, from: End, to: End, seconds: number])[] = [
  ['cartons from pallet to pallet', ['pallet-1'], ['pallet-2', { load: 'none' }], 200],
  ['totes from a pallet to a flow rack', ['pallet-1', { load: 'tote', totes: 2 }], ['shelf-2', { type: 'flow', boxes: 'none' }], 200],
  ['totes from a flow rack to a pallet', ['shelf-1', { type: 'flow', boxes: 'tote' }], ['pallet-2', { load: 'none' }], 300],
  ['small boxes from a shelf to a trolley', ['shelf-1'], ['trolley-2', { load: 'none', trays: 3 }], 230],
  ['metal blocks from a trolley to a shelf', ['trolley-1'], ['shelf-2', { load: 'none' }], 330],
  ['metal blocks from a trolley to a cabinet', ['trolley-1'], ['cabinet-2'], 360],
  ['round bars from a trolley to a bench with everything', ['trolley-1', { load: 'bar' }], ['bench-2', { panel: true, lamp: true, vice: true }], 330],
];

const carrier = (from: string, to: string, x = 2.5, y = 0, n = 1): Item => item(`carrier-${n}`, x, y, 0, { from, to });

describe('a carrier', () => {
  it.each(TRIPS)('brings %s', (_what, [from, a], [to, b], seconds) => {
    const plant = new Plant(site(item(from, 0, 0, 0, a), item(to, 5, 0.5, Math.PI, b), carrier(from, to))), many = plant.on(from).length, watch = new PeopleWatch(plant).run(seconds);
    expect([...watch.wrong]).toEqual([]);
    expect(many).toBeGreaterThan(7);
    expect([plant.on(from).length, plant.on(to).length]).toEqual([0, many]);
    expect(watch.longest).toBeLessThan(2);
  });

  it('fills the lower levels of a flow rack too', () => {
    const plant = new Plant(site(item('pallet-1'), item('shelf-2', 5, 0.5, Math.PI, { type: 'flow', boxes: 'none', bays: 1 }), carrier('pallet-1', 'shelf-2'))), watch = new PeopleWatch(plant).run(300);
    expect([...watch.wrong]).toEqual([]);
    expect(plant.on('shelf-2')).toHaveLength(12);
  });

  it('shares a shelf with another one', () => {
    const plant = new Plant(site(item('shelf-1', 0, 0, 0, { load: 'blank', filled: 100 }), item('trolley-1', 3.4, -1.4, 0, { load: 'none' }), item('trolley-2', 3.4, 1.4, 0, { load: 'none' }), carrier('shelf-1', 'trolley-1', 2, -0.5), carrier('shelf-1', 'trolley-2', 2, 0.6, 2)));
    const watch = new PeopleWatch(plant).run(150);
    expect([...watch.wrong]).toEqual([]);
    expect(Math.min(plant.on('trolley-1').length, plant.on('trolley-2').length)).toBeGreaterThanOrEqual(9);
  });

  it('leaves what is out of reach, and says so', () => {
    const plant = new Plant(site(item('bench-1', 0, 0, 0, { depth: 1.2, height: 0.9 }), item('pallet-2', 5, 0, 0, { load: 'none' }), carrier('bench-1', 'pallet-2')));
    for (const x of [0.2, -0.5]) plant.make('blank', 'bench-1', { x, y: 0.1, z: 0.9, yaw: 0 });
    const watch = new PeopleWatch(plant).run(40);
    expect([...watch.wrong]).toEqual([]);
    expect([plant.on('bench-1').map((g) => g.at.x), plant.on('pallet-2').length, plant.says('carrier-1')]).toEqual([[-0.5], 1, { state: 'blocked', text: 'Can’t reach far enough at Workbench' }]);
  });
});

it('an operator feeds a press from a shelf, and brings what is done to a trolley', () => {
  const plant = new Plant(site(item('press-1', 0, 0, 0, { cycle: 20 }), item('shelf-1', 2.4, -2.6, Math.PI / 2, { load: 'blank' }), item('trolley-2', 2.2, 2.4, 0, { load: 'none' }), item('operator-1', 2.6, 0.2, 0, { at: 'press-1', from: 'shelf-1', to: 'trolley-2' })));
  const stopped = new Set<string>(), watch = new PeopleWatch(plant).run(240, () => void (/light/.test(plant.says('press-1')!.text) && stopped.add(plant.says('press-1')!.text)));
  expect([...watch.wrong, ...stopped]).toEqual([]);
  expect(plant.on('trolley-2').map((g) => g.done)).toEqual(Array.from({ length: 5 }, () => ['pressed']));
});
