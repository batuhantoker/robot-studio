/** How near two straight pieces come to each other. */
import { expect, it } from 'vitest';
import { between } from '@/core/math/linear/segment';
import { type Vec3, add, norm, scale, sub } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';

it('is the least distance of all their points', () => {
  const next = rng(4), any = (): Vec3 => [next(), next(), next()], on = (a: Vec3, b: Vec3, u: number) => add(a, scale(sub(b, a), u));
  for (let i = 0; i < 60; i++) {
    const [a, b, c, d] = [any(), any(), any(), any()], N = 60;
    let least = Infinity;
    for (let u = 0; u <= N; u++) for (let v = 0; v <= N; v++) least = Math.min(least, norm(sub(on(a, b, u / N), on(c, d, v / N))));
    expect(between(a, b, c, d)).toBeLessThanOrEqual(least + 1e-9);
    expect(between(a, b, c, d)).toBeGreaterThan(least - 0.03);
  }
});

it('works for points, for pieces side by side and for those that cross', () => {
  expect(between([0, 0, 0], [0, 0, 0], [0, 3, 4], [0, 3, 4])).toBeCloseTo(5);
  expect(between([1, 1, 0], [1, 1, 0], [0, 0, 0], [4, 0, 0])).toBeCloseTo(1);
  expect(between([0, 0, 0], [2, 0, 0], [1, 0.5, 0], [5, 0.5, 0])).toBeCloseTo(0.5);
  expect(between([0, 0, 0], [1, 0, 0], [3, 0, 0], [4, 0, 0])).toBeCloseTo(2);
  expect(between([-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0])).toBeCloseTo(0);
});
