/** Robots as round bars, which stand for all that is drawn of them. */
import { openStudio } from '../../support/studio';
import { describe, expect, it } from 'vitest';
import { barRound, barsOf } from '@/app/collision/bars';
import { shapesOf } from '@/app/collision/stage';
import { between } from '@/core/math/linear/segment';
import { rodrigues } from '@/core/math/linear/mat3';
import { applyTransform, compose, identityTransform, quatToMat } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';
import type { Bar } from '@/core/site/robots/arm/types';

const outside = ({ from, to, wide }: Bar, p: Vec3) => between(p, p, from, to) - wide;

describe('the bar round some points', () => {
  it('holds all of them, and is no thicker than it has to be', () => {
    const next = rng(5), cloud = (l: number, w: number): Vec3[] => Array.from({ length: 300 }, () => [l * (next() - 0.5), w * (next() - 0.5), w * (next() - 0.5)]);
    for (const [l, w] of [[1, 0.1], [0.4, 0.2], [0.2, 0.2]]) {
      const points = cloud(l, w), bar = barRound(points);
      for (const p of points) expect(outside(bar, p)).toBeLessThan(1e-9);
      expect(bar.wide).toBeLessThan(1.05 * w);
    }
  });

  it('is as thin as a line between two, and has no size round one', () => {
    expect(barRound([[1, 2, 3]])).toEqual({ from: [1, 2, 3], to: [1, 2, 3], wide: 0 });
    const { from, to, wide } = barRound([[0, 0, 0], [0.1, 0, 0]]);
    expect([wide, Math.abs(from[0] - to[0])]).toEqual([expect.closeTo(0, 9), expect.closeTo(0.1, 9)]);
  });
});

it('are where the robot is, each round all of a part that moves, whatever its pose', async () => {
  const { studio } = await openStudio('stanford_arm'), s = studio.session!, at = { R: rodrigues([0, 0, 1], 0.7), p: [1, -2, 0.3] as Vec3 }, next = rng(3);
  for (let i = 0; i < 5; i++) {
    const q = s.joints.map(({ limits: [lo, hi] }) => lo + (0.2 + 0.6 * next()) * (hi - lo)), bars = barsOf(s, q, at), { xpos, xquat } = s.collision!.frames(q);
    expect(bars.length).toBeGreaterThan(3);
    for (const { body: b, on, points } of shapesOf(s)) {
      const own = compose(at, compose({ R: quatToMat(xquat.subarray(4 * b, 4 * b + 4)), p: [xpos[3 * b], xpos[3 * b + 1], xpos[3 * b + 2]] }, on?.() ?? identityTransform()));
      if (b) for (let k = 0; k < points.length; k += 30) expect(Math.min(...bars.map((bar) => outside(bar, applyTransform(own, [points[k], points[k + 1], points[k + 2]]))))).toBeLessThan(1e-6);
    }
  }
});
