/** Products made of parts in another size. */
import { expect, it } from 'vitest';
import type { ProductData } from '@/core/site/products/made/data';
import { made } from '@/core/site/products/made/make';
import { sizeOf } from '@/core/site/products/own/make';
import { scaled, wholeOf } from '@/core/site/products/own/scaled';
import { CABINET } from '@/core/site/products/ready/cabinet';

const ROUND: ProductData = {
  name: 'Tank',
  parts: {
    base: { size: [1, 0.5, 0.2], at: [0.5, 0.25, 0.1], mass: 10 },
    drum: { size: [0.4, 0.8, 0.4], at: [0.5, 0.25, 0.3], mass: 8, hold: [0, 0, 0.4], shapes: [{ drum: [0.4, 0.8], axis: 'y', at: [0, 0, 0] }] },
  },
};

it('stand in the middle, and on 0', () => {
  expect(wholeOf(ROUND.parts)).toEqual({ lo: [0, -0.15000000000000002, 0.1], size: [1, 0.8, 0.6] });
  const { base, drum } = scaled(ROUND).parts;
  expect([base.at, drum.at, base.size, drum.shapes]).toEqual([[0, 0, 0], [0, 0, 0.2], [1, 0.5, 0.2], ROUND.parts.drum.shapes]);
  // The door of this one sticks out further than its back.
  expect(scaled(CABINET).parts.frame.at).toEqual([0, -0.016, 0]);
  expect(scaled(CABINET, undefined, true)).toBe(CABINET);
  expect(scaled(CABINET, [1.6, 1.272, 1.8], true).parts.door.at).toEqual([0, 0.634, 0.12]);
});

it('are as large as somebody wants, and what is round stays round', () => {
  const { base, drum } = scaled(ROUND, [2, 1.6, 0.6]).parts;
  expect([base.size, base.at, drum.size, drum.at]).toEqual([[2, 1, 0.2], [0, 0, 0], [0.8, 1.6, 0.4], [0, 0, 0.2]]);
  // Twice as long; twice as far one way across, and as far the other.
  expect(drum.shapes).toEqual([{ drum: [0.565685, 1.6], axis: 'y', at: [0, 0, 0] }]);
  expect([base.mass, drum.mass]).toEqual([40, 16]);
  expect(drum.hold).toEqual([0, 0, 0.4]);
});

it('can be welded, painted and held like the one they come from', () => {
  const was = made('was', CABINET), large = made('large', scaled(CABINET, [1.2, 0.8, 2.2], true));
  expect(sizeOf(large).map((v) => +v.toFixed(3))).toEqual([1.2, 0.8, 2.2]);
  expect([large.steps, large.pieces, Object.keys(large.sets)]).toEqual([was.steps, was.pieces, Object.keys(was.sets)]);
  // A longer seam has more spots, as far apart.
  expect(large.spots().length).toBeGreaterThan(was.spots().length);
  for (const { p } of large.spots()) expect(Math.abs(large.outside(p))).toBeLessThan(0.004);
});
