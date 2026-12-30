/** The battery plant, with somebody who stands in for its robots: what is written down as data goes through a line like any car. */
import { expect, it } from 'vitest';
import { siteOf } from '@/core/site/ready/all';
import { batteries } from '@/core/site/ready/batteries';
import { verdict } from '@/core/site/run/counts/verdict';
import { Plant } from '@/core/site/run/plant';
import { wornOn } from '../../../support/site/holder';

const site = siteOf(batteries, 'mine'), MODULES = Array.from({ length: 8 }, (_, i) => `module-${i + 1}`);

it('opens with packs that are as far as the place where they stand', () => {
  const plant = new Plant(site), on = new Map([...plant.goods.values()].filter((g) => g.what === 'battery').map((g) => [g.on, g.done]));
  expect([on.get('station-2'), on.get('station-3'), on.get('tunnel-1')]).toEqual([['tray', ...MODULES.slice(0, 4)], ['tray', ...MODULES], ['tray', ...MODULES, 'cover']]);
});

it('brings out as many an hour when it opens as later on, each with all that belongs to it, and says what sets the pace', () => {
  const plant = new Plant(site), rates: number[] = [], said: unknown[] = [], last = new Set<string>();
  plant.team.wears = wornOn(site);
  plant.team.standsIn(() => {
    for (const time of [300, 600, 1800]) {
      while (plant.time < time) {
        plant.advance(1);
        for (const { what, done, on } of plant.goods.values()) if (what === 'battery' && on === 'lineend-1') last.add([...done].sort().join());
      }
      rates.push(plant.tally.rate);
      said.push(verdict(plant).words.slice(0, 2));
    }
  });
  const [first, second, later] = rates;
  expect(Math.max(Math.abs(first / later - 1), Math.abs(second / later - 1))).toBeLessThan(0.07);
  const cover = { thing: 'station-3' }, pace = [cover, ' sets the pace: '];
  expect(said).toEqual([['Battery packs wait in front of ', cover], pace, pace]);
  expect([...last]).toEqual([['checked', 'cover', ...MODULES, 'tray'].join()]);
});
