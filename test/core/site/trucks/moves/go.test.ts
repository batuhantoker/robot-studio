import { describe, expect, it } from 'vitest';
import { flat, into } from '@/core/site/frames';
import { Plant } from '@/core/site/run/plant';
import type { Spot } from '@/core/site/types';
import { docked } from '../../../../support/site/docked';
import { item, site } from '../../../../support/site/made';
import { fill } from '../../storage/handling';
import { TruckWatch, memoryOf, placeOf } from '../watch';

const FENCE = { height: '2', door: 'none' }, OTHER = item('truck-2', 3, -4, 0), OPENING = into(OTHER.at, flat(0, 0));

/**
 * Between the pallet and the dock is a fence that reaches so far to both sides (m), with one opening. From when the truck
 * comes there with its load another one is where `place` puts it so many seconds later, or left alone. How far from the
 * opening it gets through the fence, and after how long.
 */
function held(end: number, place: (seconds: number) => Spot | undefined) {
  const plant = new Plant(site(
    item('pallet-1', -5, 0, 0, { load: 'none', high: 0.5 }), ...docked({ x: 6, y: 0, yaw: 0 }), OTHER,
    item('fence-1', 0, 0, 0, FENCE, [[0, -end], [0, -1]]), item('fence-2', 0, 0, 0, FENCE, [[0, 1], [0, end]]),
  )), [m, other] = ['truck-1', 'truck-2'].map((id) => memoryOf(plant, id)), watch = new TruckWatch(plant);
  fill(plant, 'pallet-1', 'carton');
  let [since, by, after] = [Infinity, 0, 0];
  watch.run(150, () => {
    const { x, y } = placeOf(plant, 'truck-1');
    if (m.does !== 'takes') return;
    if (since === Infinity && x > -3.5) since = plant.time;
    const at = plant.time >= since && place(plant.time - since);
    if (at) Object.assign(other, { at: { ...at }, way: null, speed: 0 });
    if (Math.abs(x) < 0.2) [by, after] = [Math.abs(y), plant.time - since];
  });
  expect([watch.changed, ...[...watch.wrong.keys()].filter((w) => !w.startsWith(OTHER.id))]).toEqual([1]);
  return { by, after };
}

describe('a truck with another one in its way', () => {
  it('waits for it where the way round takes longer', () => {
    expect(held(16, (t) => (t < 12 ? OPENING : flat())).by).toBeLessThan(0.5);
  });

  it('goes round it once it has waited for as long as that takes', () => {
    expect(held(6, (t) => (t < 100 ? OPENING : flat())).by).toBeGreaterThan(6);
  });

  it('asks one that stands there to make way, and waits until it is out of it', () => {
    const { by, after } = held(16, (t) => (t ? undefined : OPENING));
    expect(by).toBeLessThan(0.5);
    expect(after).toBeLessThan(25);
  });
});
