/** The car plant, with somebody who stands in for its robots: it opens in the middle of its work. */
import { expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { layout } from '@/core/site/layout';
import { productOf } from '@/core/site/products/all';
import { hasHad } from '@/core/site/products/steps';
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
  expect(said).toEqual(Array(3).fill([{ thing: 'station-3' }, ' sets the pace: ']));
});

/** What each unit lacks that goes out in 25 minutes, once this product is built there. */
function lacks(plant: Plant, product: string): string[] {
  const { steps } = productOf(product), all = new Map<string, string>(), { time } = plant;
  plant.team.wears = wornOn(plant.layout.site);
  plant.team.standsIn(() => {
    while (plant.time < time + 1500) {
      plant.advance(1);
      for (const { id, what, done, on } of plant.goods.values()) if (what === product && on === 'lineend-1') all.set(id, steps.filter((s) => !hasHad(done, s)).join());
    }
  });
  return [...all.values()];
}
const turned = ({ layout }: Pick<Plant, 'layout'>, product: string) => adjusted(layout, 'station-1', { product });

it.each(['car', 'cabinet', 'battery'])('sends out each %s with all that belongs to it', (product) => {
  const all = lacks(new Plant(turned({ layout: layout(siteOf(cars, 'mine')) }, product)), product);
  expect([all.length > 8, ...new Set(all)]).toEqual([true, '']);
});

it.each([['cabinet', 200], ['cabinet', 430], ['battery', 305]])('sends out each %s like that from the first one on, where cars were built there for %i s', (product, seconds) => {
  const plant = new Plant(siteOf(cars, 'mine'));
  plant.team.wears = wornOn(plant.layout.site);
  plant.team.standsIn(() => { while (plant.time < seconds) plant.advance(1); });
  plant.refit(turned(plant, product));
  const all = lacks(plant, product);
  expect([all.length > 8, ...new Set(all)]).toEqual([true, '']);
});
