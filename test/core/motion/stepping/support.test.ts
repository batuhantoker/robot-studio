import { describe, expect, it } from 'vitest';
import { margin, supportPolygon } from '@/core/motion/stepping/support';

describe('a support polygon', () => {
  const square = supportPolygon([[0, 0], [1, 0], [1, 1], [0, 1]]);
  it('measures how far inside or outside a point stands', () => {
    expect(margin(square, [0.5, 0.5])).toBeCloseTo(0.5, 9);
    expect(margin(square, [0.9, 0.5])).toBeCloseTo(0.1, 9);
    expect(margin(square, [1.2, 0.5])).toBeCloseTo(-0.2, 9);
  });
});
