/** The sorting center as it opens: somewhere in its first minutes, sooner on a slow computer. */
import { expect, it } from 'vitest';
import { siteOf } from '@/core/site/ready/all';
import { parcels } from '@/core/site/ready/parcels';
import { Plant } from '@/core/site/run/plant';

it('has work for its first robot and for most others, whenever that is', () => {
  const site = siteOf(parcels, 'x'), plant = new Plant(site), works: string[][] = [];
  plant.team.standsIn(() => {
    for (const at of [45, 70, 100, 150, 200, 300]) {
      const now = new Set<string>();
      while (plant.time < at) {
        plant.advance(1);
        // Whoever only looks for the next parcel is at work.
        if (plant.time > at - 3) for (const { key } of site.robots!) if (plant.team.says(key)?.state === 'works') now.add(key);
      }
      works.push([...now]);
    }
  });
  expect(works.map((keys) => [keys.includes('main'), keys.length >= 8])).toEqual(works.map(() => [true, true]));
});
