/** People at the machines that are there, not at stand-ins. */
import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';
import { PeopleWatch } from './watch';

const Q = Math.PI / 2;
const comes = (what: string) => [item('infeed-1', 3, -3.85, Q, { every: 9, what, width: 0.4 }), item('belt-1', 3, -2.4, Q, { length: 2, width: 0.4 })];
const goes = [item('belt-2', 3.2, 2.8, 0, { length: 1.6, width: 0.4 }), item('outfeed-1', 4.45, 2.8, 0, { width: 0.4 })];

function runs(id: string, what: string, set: Settings, seconds: number): { plant: Plant; watch: PeopleWatch } {
  const plant = new Plant(site(item(id, 0, 0, 0, { cycle: 30, ...set }), ...comes(what), ...goes, item('operator-1', 2.6, 0.4, 0, { at: id, from: 'belt-1', to: 'belt-2' })));
  return { plant, watch: new PeopleWatch(plant).run(seconds) };
}

describe('an operator', () => {
  it.each<[string, string, string, Settings]>([
    ['a small mill', 'mill-1', 'blank', {}],
    ['a large mill, started by hand', 'mill-1', 'blank', { size: 'large', auto: false }],
    ['a lathe', 'lathe-1', 'bar', {}],
    ['a lathe with a chip conveyor, started by hand', 'lathe-1', 'bar', { conveyor: true, auto: false }],
  ])('keeps %s going', (_name, id, what, set) => {
    const { plant, watch } = runs(id, what, set, 170);
    expect([...watch.wrong]).toEqual([]);
    expect((plant.memory('outfeed-1') as { count: number }).count).toBeGreaterThanOrEqual(2);
  });

  it('leaves what the machine can’t take, and says so', () => {
    const { plant, watch } = runs('mill-1', 'carton', {}, 20);
    expect([...watch.wrong]).toEqual([]);
    expect([plant.on('operator-1'), plant.says('operator-1')]).toEqual([[], { state: 'blocked', text: 'Can’t put a carton in CNC mill' }]);
  });
});
