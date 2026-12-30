/** Somebody steers a robot that puts panels on, at any moment of its work, and lets it go again: the car gets all of them, and the line goes on. */
import { describe, expect, it, vi } from 'vitest';
import type { PlaceMemory } from '@/core/site/line/places/place';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import { Planner } from '@/core/site/robots/work/planner';
import type { Plant } from '@/core/site/run/plant';
import { runs, staffed } from '../../../../../support/site/arms';
import { chain, item } from '../../../../../support/site/made';

const LEFT = ['door-front-left', 'door-rear-left', 'bonnet'], YAW = -Math.PI / 2;
const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'welded' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const FOOT = { x: X + 1.8, y: 2.2, yaw: YAW }, HANGERS = item('hangers-1', FOOT.x - 2.2, FOOT.y + 1.8, YAW, { brings: 'left' });
const one = (): Plant => staffed([...LINE, HANGERS], { at: FOOT, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });

const robot = (plant: Plant) => plant.team.worker('main') as Fitter;
const place = (plant: Plant) => plant.memory('station-1') as PlaceMemory;
const says = (plant: Plant) => plant.team.says('main')!.text;

/** On until something `is` so; how long that takes (s). */
function until(plant: Plant, is: () => boolean, most = 150): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}

/** By hand a little to the side in a second, and let go. */
function steers(plant: Plant, by = [0.25, -0.2, 0.15, 0.3, -0.2, 0.3]): void {
  const from = [...robot(plant).q];
  for (let i = 1; i <= 60; i++) {
    plant.team.leads('main', from.map((v, k) => v + (by[k] * i) / 60));
    plant.advance(1 / 60);
  }
  plant.team.leads('main', null);
}

/** The first moment at which it says this and keeps still, or moves. */
function at(plant: Plant, text: string, holds: boolean, isStill: boolean): void {
  let was = robot(plant).q.join();
  until(plant, () => {
    const now = robot(plant).q.join(), still = now === was;
    was = now;
    return says(plant).startsWith(text) && !!robot(plant).held === holds && still === isStill;
  });
}

const MOMENTS: [when: string, text: string, holds: boolean, isStill: boolean][] = [
  ['takes hold of one on its hanger', 'Takes the rear left door', false, true],
  ['lifts one off its hanger', 'Takes the rear left door', true, false],
  ['begins to put one on', 'Puts the rear left door on', true, false],
  ['holds one in its place', 'Puts the rear left door on', true, true],
  ['comes away from one that is on', 'Puts the rear left door on', false, false],
];

/** Steered at that moment, it goes on without a leap, and the car leaves with all that it is to get. */
function goesOn(plant: Plant): void {
  const { n, rides: [{ good: id }] } = place(plant), car = plant.goods.get(id)!;
  steers(plant);
  expect(says(plant)).toBe('Goes back to its work');
  let most = 0, was = [...robot(plant).q];
  const time = until(plant, () => {
    const { q } = robot(plant);
    most = Math.max(most, ...q.map((v, k) => Math.abs(v - was[k])));
    was = [...q];
    return place(plant).n > n;
  });
  expect(car.done.filter((what) => LEFT.includes(what)).sort()).toEqual([...LEFT].sort());
  expect(time).toBeLessThan(100);
  expect(most).toBeLessThan(0.12);
}

describe('a robot that somebody steers', () => {
  it.each(MOMENTS)('while it %s goes on with that car', (_, text, holds, isStill) => {
    const plant = one();
    at(plant, text, holds, isStill);
    goesOn(plant);
  });

  it.each(MOMENTS)('while it %s goes on with that car where only the way it was led leads back', (_, text, holds, isStill) => {
    const plant = one(), { trip } = Planner.prototype;
    at(plant, text, holds, isStill);
    const shut = vi.spyOn(Planner.prototype, 'trip').mockImplementation(function (this: Planner, ...asked) { return says(plant) === 'Goes back to its work' ? null : trip.apply(this, asked); });
    try {
      goesOn(plant);
    } finally {
      shut.mockRestore();
    }
  });

  it('lifts a panel off its hooks again before it goes anywhere with it', () => {
    const plant = one(), { trip } = Planner.prototype;
    until(plant, () => says(plant).startsWith('Takes') && !!robot(plant).held);
    const { good } = robot(plant).held!, [x, y, z] = [good.at.x, good.at.y, good.at.z], off = () => Math.hypot(good.at.x - x, good.at.y - y);
    runs(plant, 0.5);
    const shut = vi.spyOn(Planner.prototype, 'trip').mockImplementation(function (this: Planner, ...asked) { return says(plant) === 'Goes back to its work' ? null : trip.apply(this, asked); });
    try {
      steers(plant);
      expect(until(plant, () => Math.hypot(off(), good.at.z - z) < 0.01, 20)).toBeLessThan(20);
      until(plant, () => off() > 0.01, 20);
    } finally {
      shut.mockRestore();
    }
    expect(good.at.z - z).toBeGreaterThan(0.08);
  });

  it('looks for no way to where it is', () => {
    const plant = one(), trip = vi.spyOn(Planner.prototype, 'trip');
    until(plant, () => plant.tally.of('main').parts === 1);
    const asked = trip.mock.calls.filter(([from, to]) => from === to);
    trip.mockRestore();
    expect(asked).toHaveLength(0);
  });

  it('still knows all its ways', () => {
    const plant = one();
    until(plant, () => plant.tally.of('main').parts === 1 && !robot(plant).isThinking);
    steers(plant);
    plant.advance(1 / 60);
    expect([robot(plant).isThinking, robot(plant).gets]).toEqual([false, { all: 3, some: 3 }]);
  });

  it('goes back to where it waits, before its conveyor or with what it has taken there', () => {
    const plant = one(), { q: before } = robot(plant), far = (q: readonly number[]) => Math.max(...robot(plant).q.map((v, k) => Math.abs(v - q[k])));
    until(plant, () => says(plant) === 'Waits for the next car' && !!robot(plant).held);
    const waits = [...robot(plant).q];
    expect([far(before) > 0.05, far(waits)]).toEqual([true, 0]);
    steers(plant);
    until(plant, () => says(plant) !== 'Goes back to its work', 20);
    expect(far(waits)).toBeLessThan(1e-6);
  });
});
