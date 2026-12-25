import { expect, it, vi } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { chain, site } from '../../../../support/site/made';
import { at, line } from '../../../../support/site/stages/shops';

vi.mock('@/core/site/belts/all', async () => ({ BELTS: (await import('../../../../support/site/stages/kinds')).BELTS }));

const run = (plant: Plant, seconds: number) => {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 6) plant.advance(1 / 6);
};

it('forgets what was longer ago than ten minutes', () => {
  const plant = new Plant(site(...line({ every: 6 }, ['belt-1', { hold: true }])));
  run(plant, 400);
  expect(plant.tally.of('belt-1').blocked).toBeGreaterThan(0.9);
  plant.refit(site(...line({ every: 6 }, ['belt-1'])));
  run(plant, 300);
  expect(plant.tally.of('belt-1').blocked).toBeCloseTo(0.5, 1);
  run(plant, 320);
  expect(plant.tally.of('belt-1').blocked).toBe(0);
  expect(plant.tally.of('belt-1').every).toBeCloseTo(6, 1);
});

it('knows how much of a belt parts take up, however they lie on it', () => {
  const plant = new Plant(site(...chain(at(0), ['infeed-1', { every: 60 }], ['belt-1']), ...chain(at(5), ['belt-2'], ['outfeed-1'])));
  run(plant, 12);
  const [carton] = plant.on('belt-1');
  plant.take(carton, null, 'r2');
  plant.put(carton, 'belt-2', { ...plant.places(carton, 'belt-2')[0], yaw: Math.PI / 2 });
  run(plant, 20);
  expect([plant.tally.of('belt-1').long, plant.tally.of('belt-2').long]).toEqual([expect.closeTo(carton.size[0]), expect.closeTo(carton.size[1])]);
});
