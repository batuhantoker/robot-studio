import { describe, expect, it, vi } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site/made';
import { PeopleWatch, memoryOf } from './watch';

vi.mock('@/core/site/machines/all', async () => ({ MACHINES: [(await import('./machines')).press] }));

const Q = Math.PI / 2;
const count = (plant: Plant, outfeed = 'outfeed-1'): number => (plant.memory(outfeed) as { count: number }).count;
const comes = [item('infeed-1', -1.45, 0, 0, { every: 8 }), item('belt-1', 0, 0, 0, { length: 2 })];
const goes = [item('belt-2', 1, 4, 0, { length: 3 }), item('outfeed-1', 2.95, 4)];
const carrier = (set = {}) => item('carrier-1', 2, 2, 0, { from: 'belt-1', to: 'belt-2', ...set });

describe('a carrier', () => {
  it('brings one thing after the other from belt to belt', () => {
    const plant = new Plant(site(...comes, ...goes, carrier())), watch = new PeopleWatch(plant).run(180);
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant)).toBeGreaterThanOrEqual(12);
  });

  it('gives it on to the next, who stands at the same bench', () => {
    const plant = new Plant(site(...comes, item('bench-1', 1.2, 3.4, -Q, { length: 2 }), item('belt-2', 5, 3.4, 0, { length: 2 }), item('outfeed-1', 6.45, 3.4), carrier({ to: 'bench-1' }), item('carrier-2', 4, 1, 0, { from: 'bench-1', to: 'belt-2' })));
    const watch = new PeopleWatch(plant).run(150);
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant)).toBeGreaterThanOrEqual(5);
  });

  it('takes from a machine only what it is done with', () => {
    const plant = new Plant(site(item('press-1', 0, 0, 0, { cycle: 20 }), ...goes, carrier({ from: 'press-1' }))), raw = plant.make('blank', 'press-1', { x: 0.12, y: 0, z: 0.9, yaw: 0 }), press = plant.turn('press-1')!;
    press.runs!.laid!(press, raw);
    const watch = new PeopleWatch(plant).run(20);
    expect([raw.on, plant.says('carrier-1')]).toEqual(['press-1', { state: 'waits', text: 'Waits for something from Press' }]);
    watch.run(30);
    expect([...watch.wrong]).toEqual([]);
    expect([raw.done, count(plant)]).toEqual([['pressed'], 1]);
  });

  it('waits beside the place where nothing comes yet, out of the way', () => {
    const plant = new Plant(site(item('belt-1', 0, 0, 0, { length: 2 }), ...goes, carrier()));
    new PeopleWatch(plant).run(15);
    const { walk, speed } = memoryOf(plant, 'carrier-1'), [{ x, y }] = plant.bodies();
    expect([walk, speed, plant.says('carrier-1')]).toEqual([null, 0, { state: 'waits', text: 'Waits for something from Belt' }]);
    expect(Math.hypot(x, y)).toBeLessThan(2.5);
    for (const stand of plant.layout.items.get('belt-1')!.kind.stands!(plant.layout.items.get('belt-1')!.it)) expect(Math.hypot(stand.x - x, stand.y - y)).toBeGreaterThan(0.6);
  });

  it('leaves what the place it brings things to can’t take, and says so', () => {
    const ends = [item('infeed-1', -1.45, 0, 0, { every: 6, what: 'blank' }), item('belt-1', 0, 0, 0, { length: 2 }), item('rollers-1', 1, 4)], plant = new Plant(site(...ends, carrier({ to: 'rollers-1' })));
    new PeopleWatch(plant).run(15);
    expect([plant.on('carrier-1'), plant.says('carrier-1')]).toEqual([[], { state: 'blocked', text: 'Can’t put a metal block on Rollers' }]);
    // The same when it gets to know of it with the thing in its hands.
    const other = new Plant(site(...ends, ...goes, carrier()));
    other.advance(9);
    expect(other.on('carrier-1')).toHaveLength(1);
    other.refit(site(...ends, ...goes, carrier({ to: 'rollers-1' })));
    new PeopleWatch(other).run(10);
    expect([other.on('carrier-1').length, other.says('carrier-1')]).toEqual([1, { state: 'blocked', text: 'Can’t put a metal block on Rollers' }]);
  });

  it('says what is missing', () => {
    const says = (...items: Parameters<typeof site>) => {
      const plant = new Plant(site(...items));
      new PeopleWatch(plant).run(8);
      return plant.says('carrier-1');
    };
    const shutIn = [[-1.1, 0, 0], [1.1, 0, 0], [0, 1.1, Q], [0, -1.1, Q]].map(([x, y, yaw], i) => item(`bench-${i + 1}`, x + 8, y + 2, yaw, { length: 2.9 }));
    expect(says(...goes, carrier())).toEqual({ state: 'blocked', text: 'Has nothing to take things from' });
    expect(says(...comes, carrier())).toEqual({ state: 'blocked', text: 'Has nowhere to bring things' });
    expect(says(...comes, ...goes, ...shutIn, item('carrier-1', 8, 2, 0, { from: 'belt-1', to: 'belt-2' }))).toEqual({ state: 'blocked', text: 'Can’t get to Belt' });
  });
});
