import { expect, it } from 'vitest';
import { dot, norm, sub } from '@/core/math/linear/vec';
import { CAR } from '@/core/site/products/car/car';
import { weldSpots } from '@/core/site/products/car/joints/spots';

it('has forty spots a side, each with a name of its own and on two panels that are there before the welding', () => {
  expect(weldSpots().length).toBe(80);
  expect(new Set(weldSpots().map((s) => s.id)).size).toBe(80);
  for (const { joins: [a, b] } of weldSpots()) expect([a !== b, CAR.steps.indexOf(a) < CAR.steps.indexOf('welded'), CAR.steps.indexOf(b) < CAR.steps.indexOf('welded')]).toEqual([true, true, true]);
});

it('gives a gun the way out of the sheet and the way to its edge, square to each other', () => {
  for (const { id, n, free } of weldSpots()) expect([id, norm(n), norm(free), dot(n, free)]).toEqual([id, expect.closeTo(1, 6), expect.closeTo(1, 6), expect.closeTo(0, 2)]);
});

it('leaves room between the spots of a seam, and none for a gap', () => {
  for (const seam of ['sill', 'arch', 'roof', 'rail', 'pillar']) {
    const own = weldSpots().filter((s) => s.id.startsWith(`${seam}-left`)), far = own.slice(1).map((s, i) => norm(sub(s.p, own[i].p)));
    expect([seam, Math.min(...far) > 0.05, Math.max(...far) < 0.2]).toEqual([seam, true, true]);
  }
});

it('has a right side that is the mirror of the left one', () => {
  for (const { id, p, n, free } of weldSpots().filter((s) => s.id.includes('-left-'))) {
    const other = weldSpots().find((s) => s.id === id.replace('-left-', '-right-'))!;
    expect([other.p, other.n, other.free]).toEqual([p, n, free].map(([x, y, z]) => [x, -y, z]));
  }
});
