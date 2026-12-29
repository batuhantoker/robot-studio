import { describe, expect, it } from 'vitest';
import { stuck } from '@/core/site/check/stuck';
import { flat } from '@/core/site/frames';
import { Plant } from '@/core/site/run/plant';
import type { Site } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';
import { lane } from '../rooms';
import { PeopleWatch, memoryOf } from '../watch';

type Where = (time: number) => { x: number; y: number };

/** At so many metres a second along some corners, from a moment on. */
const along = (corners: readonly (readonly [number, number])[], speed: number, from = 0): Where => (time) => {
  let left = Math.max(0, time - from) * speed;
  for (let i = 1; i < corners.length; i++) {
    const [[x, y], [u, v]] = [corners[i - 1], corners[i]], long = Math.hypot(u - x, v - y);
    if (left <= long) return { x: x + ((u - x) * left) / long, y: y + ((v - y) * left) / long };
    left -= long;
  }
  const [x, y] = corners[corners.length - 1];
  return { x, y };
};

function run(on: Site, seconds: number, robot: Where): { watch: PeopleWatch; said: Set<string> } {
  const plant = new Plant(on), said = new Set<string>(), place = () => void (plant.robots = [{ id: 'robot-1', r: 0.5, ...robot(plant.time) }]);
  place();
  const watch = new PeopleWatch(plant).run(seconds, () => {
    place();
    for (const { item: { id }, kind } of plant.layout.items.values()) if (kind.group === 'people') said.add(plant.says(id)!.text);
  });
  return { watch, said };
}

const walker = item('passer-1', 0, 0, 0, {}, [[0, 0], [8, 0]]);
const brings = [item('infeed-1', -1.45, 0, 0, { every: 8 }), item('belt-1', 0, 0, 0, { length: 2 }), item('belt-2', 1, 4, 0, { length: 3 }), item('outfeed-1', 2.95, 4), item('carrier-1', 2, 2, 0, { from: 'belt-1', to: 'belt-2' })];

describe('a robot', () => {
  it('that crosses their way is let by', () => {
    const { watch } = run(site(walker), 40, along([[4.2, -4], [4.2, 4]], 0.9, 0.2));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.toRobot).toBeGreaterThan(0.15);
  });

  it('that comes straight at them they step aside for', () => {
    const { watch } = run(site(walker), 40, along([[9, 0], [-1, 0]], 0.9));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.toRobot).toBeGreaterThan(0.15);
  });

  it('that stands in the way they go round', () => {
    const { watch } = run(site(...lane(2.2, 4, 3), walker), 60, () => ({ x: 4, y: 0.45 }));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(45);
  });

  it('in a lane they wait for, and say so', () => {
    const { watch, said } = run(site(...lane(1.3, 4, 3), walker), 60, along([[8.4, 0], [-0.5, 0], [-0.5, 3]], 0.7, 1));
    expect([...watch.wrong]).toEqual([]);
    expect(said).toContain('Waits for the robot to pass');
    expect(watch.walked).toBeGreaterThan(25);
  });

  it('that stands on a corner of their way doesn’t keep them from the others', () => {
    const { watch } = run(site(item('passer-1', 0, 0, 0, {}, [[0, 0], [4, 0], [4, 4], [0, 4]])), 90, () => ({ x: 4, y: 4 }));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(70);
  });

  it('that crosses the way of somebody who carries something is let by', () => {
    const { watch } = run(site(...brings), 90, (time) => ({ x: Math.abs(((0.8 * time) % 14) - 7) - 2, y: 2 }));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.toRobot).toBeGreaterThan(0.05);
  });

  it('that stands where they would take things makes them take them from beside it', () => {
    const plant = new Plant(site(...brings));
    plant.robots = [{ id: 'robot-1', x: 0, y: 1.05, r: 0.5 }];
    const watch = new PeopleWatch(plant).run(120);
    expect([...watch.wrong]).toEqual([]);
    expect((plant.memory('outfeed-1') as { count: number }).count).toBeGreaterThanOrEqual(6);
  });

  it('that stands before a machine they wait for with what they hold, and go on once it is gone', () => {
    const plant = new Plant(site(item('mill-1'), item('trolley-1', 4, -2), item('trolley-2', 4, 3, 0, { load: 'none' }), item('operator-1', 4, 1, 0, { at: 'mill-1', from: 'trolley-1', to: 'trolley-2' }))), watch = new PeopleWatch(plant);
    plant.robots = [{ id: 'robot-1', x: 1.6, y: 0, r: 0.5 }];
    watch.run(30);
    expect([plant.says('operator-1')!.text, memoryOf(plant, 'operator-1').load?.good, plant.on('mill-1')]).toEqual(['Has a robot in the way at CNC mill', plant.on('operator-1')[0].id, []]);
    plant.robots = [];
    watch.run(20);
    expect([...watch.wrong]).toEqual([]);
    expect(plant.on('mill-1')).toHaveLength(1);
  });

  it('that is a truck they only wait for: it goes on by itself once it has put down the next pallet', () => {
    const plant = new Plant(site(item('pallet-1', 0, 0, 0, { load: 'parcel', parcels: 1 }), ...chain(flat(-2, 2.6), ['belt-1', { length: 5 }], ['outfeed-1']), item('carrier-1', 0, 1.2, 0, { from: 'pallet-1', to: 'belt-1' }), item('truck-1', 4, -4), item('dock-1', 8, -4))), said = new Set<string>(), held = new Set<string>();
    const watch = new PeopleWatch(plant).run(200, () => {
      said.add(plant.says('carrier-1')!.text);
      for (const { id } of stuck(plant)) held.add(id);
    });
    expect([...watch.wrong]).toEqual([]);
    expect(said).toContain('Waits for the truck to pass');
    expect(held).toEqual(new Set());
  });

  it('that comes at somebody who stands and works makes them step out of its way', () => {
    const on = site(item('bench-1', 4, 1.2, -Math.PI / 2), item('operator-1', 3, 0, 0, { at: 'bench-1' }), item('carrier-1', 1, -0.6));
    const { watch } = run(on, 45, along([[9, -0.6], [-2, -0.6], [-2, 0.4], [9, 0.4]], 0.8, 3));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.toRobot).toBeGreaterThan(0.1);
  });
});
