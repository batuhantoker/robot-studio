/** The car plant, with somebody who stands in for its robots: it opens in the middle of its work. */
import { expect, it } from 'vitest';
import { siteOf } from '@/core/site/ready/all';
import { cars } from '@/core/site/ready/cars';
import { verdict } from '@/core/site/run/counts/verdict';
import { Plant } from '@/core/site/run/plant';
import { wornOn } from '../../../support/site/holder';

it('brings out as many cars an hour when it opens as later on, and says what sets the pace', () => {
  const site = siteOf(cars, 'mine'), plant = new Plant(site), rates: number[] = [], said: unknown[] = [];
  plant.team.wears = wornOn(site);
  plant.team.standsIn(() => {
    for (const time of [300, 600, 1800]) {
      while (plant.time < time) plant.advance(1);
      rates.push(plant.tally.rate);
      said.push(verdict(plant).words.slice(0, 2));
    }
  });
  const [first, second, later] = rates;
  expect(Math.max(Math.abs(first / later - 1), Math.abs(second / later - 1))).toBeLessThan(0.07);
  expect(said).toEqual(Array(3).fill([{ thing: 'carline-3' }, ' sets the pace: ']));
});
