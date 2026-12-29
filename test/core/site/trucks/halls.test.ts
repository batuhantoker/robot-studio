import { expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { site } from '../../../support/site/made';
import { hallOf } from './halls';
import { TruckWatch } from './watch';

it.each([10, 18, 26, 30, 36, 41, 58, 69])('trucks and people get on in random hall %i, and nobody is touched', (seed) => {
  const { items, works } = hallOf(seed), plant = new Plant(site(...items)), watch = new TruckWatch(plant).run(270, () => works(plant));
  expect([...watch.wrong]).toEqual([]);
  expect(watch.changed).toBeGreaterThan(1);
  expect(watch.longest).toBeLessThan(40);
});
