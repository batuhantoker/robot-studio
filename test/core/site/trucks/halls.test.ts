import { expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { site } from '../../../support/site/made';
import { hallOf } from './halls';
import { TruckWatch } from './watch';

it.each([...[10, 18, 26, 30, 36, 41, 58, 69, 245, 255, 314].map((seed) => [seed, 0]), ...[45, 72, 111, 142, 318].map((seed) => [seed, 3])])('trucks and people get on in random hall %i, with %i who walk about, and nobody is touched', (seed, about) => {
  const { items, works } = hallOf(seed, about), plant = new Plant(site(...items)), watch = new TruckWatch(plant).run(270, () => works(plant));
  expect([...watch.wrong]).toEqual([]);
  expect(watch.changed).toBeGreaterThan(1);
  expect(watch.longest).toBeLessThan(40);
});
