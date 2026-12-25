/** The steel stand under an arm, as others run into it. */
import { expect, it } from 'vitest';
import { standSolids } from '@/core/site/robots/stand';

it('is a plate on the floor and a post up to just under the foot, or nothing', () => {
  const [plate, post, ...more] = standSolids({ x: 0.1, y: -0.2, wide: 0.3 }, 0.5);
  expect(more).toEqual([]);
  expect([plate.at.x, plate.at.y, post.at.x, post.at.y]).toEqual([0.1, -0.2, 0.1, -0.2]);
  expect(plate.size[0]).toBeGreaterThan(post.size[0]);
  expect(post.size[2]).toBeLessThan(0.5);
  expect(post.size[2]).toBeGreaterThan(0.45);
  expect([0, 0.02].map((high) => standSolids({ x: 0, y: 0, wide: 0.3 }, high))).toEqual([[], []]);
});
