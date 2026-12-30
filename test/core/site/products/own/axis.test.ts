/** Drawing something out along one axis: only where it gives, softly, and back again. */
import { describe, expect, it } from 'vitest';
import { type Zone, drawnOut, spanOf } from '@/core/site/products/own/axis';

/** As long as the car, which gives at both ends and in the middle, but not at its wheels. */
const ZONES: Zone[] = [[-2.6, -1.72], [-0.84, 0.72], [1.66, 2.6]], ENDS: Zone = [-2, 2];
const all = Array.from({ length: 121 }, (_, i) => -3 + i / 20);

describe('drawing out along an axis', () => {
  it.each([3.2, 3.9, 4, 4.5, 5.8])('gives something of 4 m a length of %f', (long) => {
    const { to, from, slope } = drawnOut(ZONES, ENDS, long);
    expect([to(-2), to(2)].map((v) => v.toFixed(9))).toEqual([(-long / 2).toFixed(9), (long / 2).toFixed(9)]);
    for (const v of all) {
      expect(from(to(v))).toBeCloseTo(v, 9);
      expect((to(v + 1e-6) - to(v - 1e-6)) / 2e-6).toBeCloseTo(slope(v), 5);
      expect(slope(v)).toBeGreaterThan(0.45);
    }
    // Between two zones all only moves.
    for (const [a, b] of [[-1.7, -0.86], [0.74, 1.64]]) expect(to(b) - to(a)).toBeCloseTo(b - a, 9);
  });

  it('leaves the lower end of what stands on it where it is', () => {
    const { to } = drawnOut([[0.55, 2]], [0, 1.3], 1.65, true);
    expect([to(0), to(0.5), to(1.3)].map((v) => +v.toFixed(9))).toEqual([0, 0.5, 1.65]);
  });

  it('gives between half and twice as much, and no more', () => {
    const [least, most] = spanOf(ZONES, ...ENDS);
    expect([least, most].map((v) => +v.toFixed(3))).toEqual([3.03, 5.94]);
    for (const long of [least, most]) for (const v of all) expect(Math.abs(drawnOut(ZONES, ENDS, long).slope(v) - 1.25)).toBeLessThan(0.7501);
  });
});
