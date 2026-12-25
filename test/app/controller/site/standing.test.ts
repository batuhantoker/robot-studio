import { expect, it } from 'vitest';
import { itemNow, laidNow } from '@/app/controller/site/standing';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site';

it('is where the site has it for all that stands', () => {
  const plant = new Plant(site(item('bench-1', 2, 1, 0.5)));
  expect(itemNow(plant, 'bench-1')).toEqual({ at: { x: 2, y: 1, yaw: 0.5 }, solids: plant.layout.items.get('bench-1')!.solids });
  expect(itemNow(plant, 'bench-2')).toBeNull();
  expect(laidNow(plant, ['bench-1', 'main'])).toBe(plant.layout);
});
