/** How far a point is from the car, and the box that all of it is in. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';
import { BOX, outside } from '@/core/site/products/car/body/surface';

const [lo, hi] = BOX, next = rng(11);
const any = (more: number): Vec3 => [0, 1, 2].map((k) => lo[k] - more + (hi[k] - lo[k] + 2 * more) * next()) as Vec3;
const off = (p: Vec3): number => Math.hypot(...p.map((v, k) => Math.max(lo[k] - v, v - hi[k], 0)));

describe('the box round a car', () => {
  it('has all of it inside', () => {
    const on = Array.from({ length: 20000 }, () => any(0.3)).filter((p) => outside(p) <= 0);
    expect(on.length).toBeGreaterThan(2000);
    for (const p of on) expect(off(p)).toBe(0);
  });

  it('is so tight that the car comes near to each of its sides', () => {
    for (const k of [0, 1, 2]) for (const side of [lo, hi]) {
      const near = Array.from({ length: 20000 }, () => any(0)).map((p) => { p[k] = side[k] + (side === lo ? 0.12 : -0.12); return outside(p); });
      expect(near.some((v) => v <= 0), `${k} ${side[k]}`).toBe(true);
    }
  });

  it('is never more than twice as far off as the car is said to be', () => {
    for (let i = 0; i < 20000; i++) {
      const p = any(3), far = off(p);
      if (far) expect(outside(p)).toBeGreaterThanOrEqual(far / 2);
    }
  });
});
