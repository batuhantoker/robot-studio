/** How far off an outside is that is only known as a formula, which needn't say so itself. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { measured } from '@/core/site/products/off';

const BOX = [[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]] as [Vec3, Vec3];
/** A ball of half a metre, that says how far off it is all wrong. */
function ball() {
  let asked = 0;
  return { off: measured(([x, y, z]) => (asked++, 3 * (x * x + y * y + z * z - 0.25)), BOX), asked: () => asked };
}

describe('how far off something is', () => {
  it('is so to the nearest point of it, whatever its formula says', () => {
    const { off } = ball();
    for (const way of [[1, 0, 0], [0, -1, 0], [0.6, 0, 0.8], [-0.48, 0.6, -0.64]]) for (const far of [0.6, 0.75, 0.95]) {
      const is = off(way.map((v) => v * far) as Vec3) - (far - 0.5);
      expect(is).toBeGreaterThan(-0.005);
      expect(is).toBeLessThan(0.015);
    }
  });

  it('is less than 0 inside', () => {
    expect(ball().off([0.1, 0.2, 0])).toBeCloseTo(-0.276, 1);
  });

  it('is only how far its box is, a good way off', () => {
    expect(ball().off([3.5, 4.5, 0])).toBe(5);
  });

  it('is worked out once, and not before somebody asks', () => {
    const { off, asked } = ball();
    expect(asked()).toBe(0);
    off([0, 0, 0.7]);
    const once = asked();
    for (let i = 0; i < 50; i++) off([i / 50, 0, 0.7]);
    expect([once > 1000, asked() - once]).toEqual([true, 0]);
  });
});
