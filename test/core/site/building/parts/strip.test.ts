import { describe, expect, it } from 'vitest';
import { less, within } from '@/core/site/building/parts/strip';
import { flat } from '@/core/site/frames';

describe('stretches along a line', () => {
  it('lose what is taken out of them, and no slivers are left', () => {
    expect(less([[0, 4]], [1, 2])).toEqual([[0, 1], [2, 4]]);
    expect(less([[0, 1], [2, 4]], [0.5, 3])).toEqual([[0, 0.5], [3, 4]]);
    expect(less([[0, 1]], [1, 2])).toEqual([[0, 1]]);
    expect(less([[0, 1]], [0.01, 0.99])).toEqual([]);
  });

  it('find a box that lies across them, straight or slanted, and none that lies beside them', () => {
    const line = flat(1, 1, Math.PI / 2);
    expect(within(line, 0.05, flat(1, 3), 2, 0.6)).toEqual([expect.closeTo(1.7, 9), expect.closeTo(2.3, 9)]);
    const [a, b] = within(line, 0.05, flat(1, 3, Math.PI / 4), 4, 0.6)!;
    expect(b - a).toBeCloseTo(0.6 * Math.SQRT2 + 0.1, 9);
    expect((a + b) / 2).toBeCloseTo(2, 9);
    expect(within(line, 0.05, flat(2, 3), 1.8, 0.6)).toBeNull();
    expect(within(line, 0.05, flat(1.04, 3), 0.02, 0.6)).toEqual([expect.closeTo(1.7, 9), expect.closeTo(2.3, 9)]);
  });
});
