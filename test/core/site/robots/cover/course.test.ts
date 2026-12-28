/** The poses of an arm all over a part that it works on. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { applyTransform, compose, invert } from '@/core/math/linear/transform';
import { type Vec3, dot, norm, sub } from '@/core/math/linear/vec';
import { pointsAt } from '@/core/site/robots/arm/aim';
import type { Arm } from '@/core/site/robots/arm/types';
import { Course } from '@/core/site/robots/cover/course';
import { finishOf } from '@/core/site/surface/finishes';
import { patchOf } from '@/core/site/surface/patch';
import { armAt } from '../../../../support/site/arms';

const SAND = finishOf({ does: 'sand', wide: 0.067 }), PAINT = finishOf({ does: 'paint', wide: 0.064 });
/** Leaning back by 45° before an arm that stands at the origin and looks along x. */
const lean = (far: number, low: number) => { const c = Math.SQRT1_2; return { R: [0, c, -c, -1, 0, 0, 0, c, c] as [number, number, number, number, number, number, number, number, number], p: [far, 0, low] as Vec3 }; };

function course(arm: Arm, far = 0.7, { finish = SAND, long = 0.5, wide = 0.3, isClear = () => true }: { finish?: typeof SAND; long?: number; wide?: number; isClear?: (q: readonly number[]) => boolean } = {}) {
  const on = lean(far, 0.2), patch = patchOf('panel', long, wide, { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] }), all = new Course(arm, patch, compose(invert(arm.base), on), finish, isClear);
  let moments = 0;
  for (; !all.isReady && moments < 1000; moments++) all.goesOn();
  return { all, patch, on, moments, n: all.rows.us.length * all.rows.vs.length };
}

describe('a course', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), { all, n, moments, patch, on } = course(arm);

  it('has a pose for every place of a part that is well within reach, found bit by bit', () => {
    expect([all.isReady, all.gets]).toEqual([true, n]);
    expect(moments).toBeGreaterThan(n / 60);
  });

  it('has the tool on the part there, and square to it', () => {
    for (let at = 0; at < n; at += 7) {
      const { p, n: out } = all.place(at), is = pointsAt(arm, all.pose(at)!);
      expect(norm(sub(is.p, p))).toBeLessThan(2e-3);
      expect(dot(is.way, out)).toBeLessThan(-0.999);
    }
    const { us, vs } = all.rows, { p } = patch.at(us[3], vs[1]);
    expect(norm(sub(applyTransform(arm.base, all.place(3 + us.length).p), applyTransform(on, p)))).toBeLessThan(1e-9);
  });

  it('goes on from place to place without a jump, all along a row', () => {
    const { us, vs } = all.rows;
    for (let row = 0; row < vs.length; row++) for (let i = 1; i < us.length; i++) expect(all.follows(row * us.length + i - 1, row * us.length + i)).toBe(true);
  });

  it('lifts a tool that lies on the part straight off it, and not one that doesn’t', () => {
    const out = all.out(20)!, { p, n: way } = all.place(20), far = out.map((q) => dot(sub(pointsAt(arm, q).p, p), way));
    expect(out[0]).toBe(all.pose(20));
    expect(far.map((d) => Math.round(1000 * d))).toEqual([0, 20, 50, 90]);
    const spray = course(arm, 0.8, { finish: PAINT }).all, at = Array.from({ length: n }, (_, k) => k).find((k) => spray.pose(k))!;
    expect(spray.out(at)).toEqual([spray.pose(at)]);
  });
});

it('leaves out what is too far off', () => {
  const { all, n } = course(armAt({ x: 0, y: 0, yaw: 0 }), 0.7, { long: 2.4 });
  expect(all.gets).toBeGreaterThan(0.2 * n);
  expect(all.gets).toBeLessThan(0.9 * n);
  const outside = Array.from({ length: n }, (_, at) => at).filter((at) => !all.pose(at));
  expect(outside.every((at) => all.far(at) === Infinity && all.out(at) === null)).toBe(true);
  expect(course(armAt({ x: 0, y: 0, yaw: 0 }), 3).all.gets).toBe(0);
});

it('leaves out where it would touch something, and goes round that', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), isClear = (q: readonly number[]) => Math.abs(pointsAt(arm, q).p[1]) > 0.05, { all } = course(arm, 0.7, { isClear }), { us, vs } = all.rows, middle = Math.floor(us.length / 2);
  expect(all.pose(middle)).toBeNull();
  for (const i of [0, us.length - 1]) for (let row = 0; row < vs.length; row++) expect(all.pose(row * us.length + i)).not.toBeNull();
});
