import { expect, it } from 'vitest';
import { type Vec3, dot, norm, sub } from '@/core/math/linear/vec';
import { outOf } from '@/core/site/products/car/body/cast';
import { above, behind, flank, nose, off, sides, tail } from '@/core/site/products/car/body/path';
import { outside } from '@/core/site/products/car/body/surface';
import { ACROSS } from '@/core/site/products/car/lines/across';
import { LINES } from '@/core/site/products/car/lines/side';

it('finds places on the outside from every side', () => {
  const places: Vec3[] = [flank(0.3, 0.5), flank(-1.2, 0.95), above(0, 0.2), above(1.4, -0.3), behind(0.2, 0.7), nose(20, 0.4), tail(-15, 0.4)];
  for (const p of places) expect(outside(p)).toBeCloseTo(0, 4);
  expect(flank(0.3, 0.5)[1]).toBeGreaterThan(0.75);
  expect(outOf(above(-0.5, 0))[2]).toBeGreaterThan(0.98);
});

it('is the same on both sides of its middle', () => {
  for (const [x, y, z] of [[0.3, 0.84, 0.5], [-1.5, 0.5, 1], [1.7, 0.4, 0.55]]) expect(outside([x, y, z])).toBeCloseTo(outside([x, -y, z]), 9);
});

it.each(Object.entries({ ...LINES, ...ACROSS }))('keeps the line %s on the outside without a jump', (_, line) => {
  const points = Array.from({ length: 101 }, (_, i) => line(i / 100)), steps = points.slice(1).map((p, i) => norm(sub(p, points[i])));
  expect(Math.max(...points.map((p) => Math.abs(outside(p))))).toBeLessThan(5e-4);
  expect(Math.max(...steps)).toBeLessThan(3 * (steps.reduce((a, b) => a + b) / steps.length) + 1e-4);
});

it('goes beside a line to its left and in', () => {
  const { p, out, left } = sides(LINES.doors, 0.4), q = off(LINES.doors, 0.02, 0.01)(0.4), d = sub(q, p);
  expect([dot(d, left), dot(d, out), dot(left, out)]).toEqual([expect.closeTo(0.02, 6), expect.closeTo(-0.01, 6), expect.closeTo(0, 6)]);
});
