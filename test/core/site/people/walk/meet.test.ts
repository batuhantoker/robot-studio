import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';
import { lane, twoRooms } from '../rooms';
import { PeopleWatch } from '../watch';

const run = (seconds: number, ...items: Item[]): PeopleWatch => new PeopleWatch(new Plant(site(...items))).run(seconds);
/** What all of them walk in a second, on average (m/s). */
const pace = (watch: PeopleWatch, seconds: number, people: number): number => watch.walked / seconds / people;

describe('two who meet', () => {
  it('pass each other without a halt', () => {
    const watch = run(120, item('passer-1', 0, 0, 0, {}, [[0, 0], [9, 0]]), item('passer-2', 9, 0.05, Math.PI, {}, [[0, 0], [9, 0]]));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.longest).toBeLessThan(1);
    expect(watch.nearest).toBeGreaterThan(0.05);
  });

  it('whose ways cross don’t walk into each other', () => {
    const watch = run(120, item('passer-1', 0, 0, 0, {}, [[0, 0], [8, 0]]), item('passer-2', 4, -4, Math.PI / 2, {}, [[0, 0], [8, 0]]));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.longest).toBeLessThan(1);
    expect(pace(watch, 120, 2)).toBeGreaterThan(0.85);
  });

  it('go one after the other where two can’t pass', () => {
    const watch = run(180, ...lane(0.9, 5, 3), item('passer-1', 0, 0.1, 0, {}, [[0, 0], [10, 0]]), item('passer-2', 10, 0, Math.PI, {}, [[0, 0], [10, 0]]));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.longest).toBeLessThan(4);
    expect(pace(watch, 180, 2)).toBeGreaterThan(0.8);
  });

  it('let each other out of a dead end', () => {
    const watch = run(200, ...lane(0.9, 5, 5, true), item('passer-1', 1, 0.1, 0, { stops: 4 }, [[0, 0], [5.8, -0.1]]), item('passer-2', 0, -0.4, 0, { stops: 3 }, [[0, 0], [6, 0.4]]));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.longest).toBeLessThan(6);
    expect(pace(watch, 200, 2)).toBeGreaterThan(0.45);
  });

  it('ask whoever stands in a lane to make way', () => {
    const watch = run(150, ...lane(0.9, 5, 3), item('passer-1', 2, 0.1, 0, { stops: 30 }, [[0, 0], [3, -0.1]]), item('passer-2', 0, -0.4, 0, { stops: 1 }, [[0, 0], [10, 0.4]]));
    expect([...watch.wrong]).toEqual([]);
    expect(watch.longest).toBeLessThan(6);
  });

  it.each([['straight', false, 'tote'], ['round a corner', true, 'tote'], ['round a corner', true, 'carton']])('carry things through the only lane between two rooms, %s', (_how, corner, what) => {
    const plant = new Plant(twoRooms(corner, what)), watch = new PeopleWatch(plant).run(150), out = ['outfeed-1', 'outfeed-2'].map((id) => (plant.memory(id) as { count: number }).count);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.longest).toBeLessThan(4);
    expect(Math.min(...out)).toBeGreaterThanOrEqual(3);
  });
});

it('many on a small floor keep going, and keep clear of each other', () => {
  const things = [item('bench-1', 2, 2.2), item('belt-1', 5.5, 5.8, 0.4, { length: 2 }), item('bench-2', 9.4, 2.6, Math.PI / 2), item('belt-2', 6.2, 1.2, 1.2, { length: 1.5 })], starts = [[0, 0], [11, 0.4], [0.2, 7], [11, 7], [4, 3.6], [7.5, 3.9], [3.4, 7.2], [8.6, 0]];
  const folk = starts.map(([x, y], i) => item(`passer-${i + 1}`, x, y, 0, { pace: 1 + 0.1 * (i % 5) }, [[0, 0], [starts[(i + 3) % 8][0] - x, starts[(i + 3) % 8][1] - y], [starts[(i + 5) % 8][0] - x, starts[(i + 5) % 8][1] - y]]));
  const watch = run(90, ...things, ...folk);
  expect([...watch.wrong]).toEqual([]);
  expect(watch.longest).toBeLessThan(6);
  expect(pace(watch, 90, 8)).toBeGreaterThan(0.6);
});
