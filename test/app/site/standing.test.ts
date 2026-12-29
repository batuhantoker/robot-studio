import { expect, it } from 'vitest';
import { itemNow, laidNow } from '@/app/site/standing';
import { Plant } from '@/core/site/run/plant';
import type { Spot } from '@/core/site/types';
import { item, site } from '../../support/site/made';

it('is where the site has it for all that stands', () => {
  const plant = new Plant(site(item('bench-1', 2, 1, 0.5)));
  expect(itemNow(plant, 'bench-1')).toEqual({ at: { x: 2, y: 1, yaw: 0.5 }, solids: plant.layout.items.get('bench-1')!.solids });
  expect(itemNow(plant, 'bench-2')).toBeNull();
  expect(laidNow(plant, ['bench-1', 'main'])).toBe(plant.layout);
});

it('is where somebody has walked to, but a round stays where it is laid out', () => {
  const path = [[0, 0], [4, 0]] as const, plant = new Plant(site(item('passer-1', 0, 0, 0, { walks: 'about' }, path), item('passer-2', 0, 3, 0, { walks: 'back' }, path)));
  for (let i = 0; i < 300; i++) plant.advance(1 / 30);
  const laid = laidNow(plant, ['passer-1', 'passer-2']).site.items.map((i) => i.at), far = ({ x, y }: Spot, to: Spot) => Math.hypot(x - to.x, y - to.y);
  expect([far(laid[0], itemNow(plant, 'passer-1')!.at) < 1e-6, far(laid[0], { x: 0, y: 0, yaw: 0 }) > 0.3, laid[1]]).toEqual([true, true, { x: 0, y: 3, yaw: 0 }]);
});
