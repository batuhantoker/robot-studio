import { describe, expect, it } from 'vitest';
import { newGood } from '@/core/site/goods';
import { type Aim, toPut, toTake } from '@/core/site/people/jobs/aims';
import type { Walker } from '@/core/site/people/walk/walker';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

/** How far somebody beside a belt of 12 m would have to go for the nearest of what they aim at (m). */
function way(x: number, more: readonly Item[], seconds: number, aims: (now: Walker) => Aim[]): number {
  const plant = new Plant(site(item('belt-1', 0, 0, 0, { length: 12 }), item('carrier-1', x, 1.2), ...more));
  plant.advance(seconds);
  return Math.min(...aims(plant.turn('carrier-1') as Walker).map(({ deed: { stand } }) => Math.hypot(stand.x - x, stand.y - 1.2)));
}

describe.each([-5, -2, 1, 4])('at a long belt, %i m from its middle', (x) => {
  it('they take from a full one what is nearest to them', () => {
    expect(way(x, [item('infeed-1', -6.45, 0, 0, { every: 1 })], 90, (now) => toTake(now, 'belt-1', now.around.allGoods().filter((g) => g.on === 'belt-1')))).toBeLessThan(0.7);
  });

  it('they put something down where it is nearest to them', () => {
    expect(way(x, [], 1, (now) => toPut(now, 'belt-1', newGood('carton', 'good-1'), 0))).toBeLessThan(0.7);
  });
});
