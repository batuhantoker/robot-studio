/** The poses of an arm all over a part that it works on. */
import { describe, expect, it } from 'vitest';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { rodrigues } from '@/core/math/linear/mat3';
import { applyTransform, compose, invert } from '@/core/math/linear/transform';
import { type Vec3, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { aimed, pointsAt } from '@/core/site/robots/arm/aim';
import type { Arm, Poses } from '@/core/site/robots/arm/types';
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

  it('lifts a tool that lies on the part straight off it, and not one that doesn’t; and takes both back further from there', () => {
    const stop = all.stop(60)!, { p, n: way } = all.place(60), far = (poses: Poses) => poses.map((q) => Math.round(1000 * dot(sub(pointsAt(arm, q).p, p), way)) + 0);
    expect(stop.out[0]).toBe(all.pose(60));
    // Then its elbow is bent as far as it goes.
    expect([stop.out, stop.further!].map(far)).toEqual([[0, 20, 50, 90], [130, 170]]);
    const spray = course(arm, 0.95, { finish: PAINT }).all, at = Array.from({ length: spray.rows.of.length }, (_, k) => k).find((k) => spray.stop(k)?.further?.length)!, off = spray.stop(at)!, { p: from, n: back } = spray.place(at);
    expect(off.out).toEqual([spray.pose(at)]);
    expect(dot(sub(pointsAt(arm, off.further![0]).p, from), back)).toBeCloseTo(PAINT.off + 0.13, 3);
  });
});

it('leaves out what is too far off', () => {
  const { all, n } = course(armAt({ x: 0, y: 0, yaw: 0 }), 0.7, { long: 2.4 });
  expect(all.gets).toBeGreaterThan(0.2 * n);
  expect(all.gets).toBeLessThan(0.9 * n);
  const outside = Array.from({ length: n }, (_, at) => at).filter((at) => !all.pose(at));
  expect(outside.every((at) => all.far(at) === Infinity && all.stop(at) === null)).toBe(true);
  expect(course(armAt({ x: 0, y: 0, yaw: 0 }), 3).all.gets).toBe(0);
});

it('tries a place again from every other one beside it where it touched something', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), elbow = (q: readonly number[]) => chainFrames(arm.chain, q).origins[3], isClear = (q: readonly number[]) => elbow(q)[1] < 0.12, { all } = course(arm, 0.6, { long: 0.9, isClear }), { us, vs } = all.rows, n = us.length;
  let shut = 0;
  for (let at = 0; at < n * vs.length; at++) if (!all.pose(at)) {
    const { p, n: out } = all.place(at);
    shut++;
    for (const j of [at % n ? at - 1 : -1, (at + 1) % n ? at + 1 : -1, at - n, at + n]) {
      const from = j >= 0 && j < n * vs.length ? all.pose(j) : null, q = from && aimed(arm, p, scale(out, -1), 0, from, arm.ready);
      expect(q && isClear(q)).toBeFalsy();
    }
  }
  expect(shut).toBeGreaterThan(0);
  expect(all.gets).toBeGreaterThan(0.5 * n * vs.length);
});

it('goes on along a row to where it can lift off, and has no way out where that is nowhere', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), isOn = (q: readonly number[]) => Math.abs(applyTransform(invert(lean(0.7, 0.2)), pointsAt(arm, q).p)[2]) < 0.005;
  /** Nothing gets off the part before it is so far to the side. */
  const beyond = (far: number) => course(arm, 0.7, { isClear: (q) => isOn(q) || Math.abs(pointsAt(arm, q).p[1]) > far }).all, { rows: { us } } = beyond(0.1), middle = Math.floor(us.length / 2);
  const { out } = beyond(0.1).stop(middle)!, ys = out.map((q) => Math.abs(pointsAt(arm, q).p[1]));
  expect(out.length).toBeGreaterThan(6);
  expect([ys[0] < 0.02, ys.at(-1)! > 0.1, isOn(out.at(-4)!), isOn(out.at(-1)!)]).toEqual([true, true, true, false]);
  expect(beyond(1).stop(middle)).toBeNull();
});

it('leaves out where it would touch something, and goes round that', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), isClear = (q: readonly number[]) => Math.abs(pointsAt(arm, q).p[1]) > 0.05, { all } = course(arm, 0.7, { isClear }), { us, vs } = all.rows, middle = Math.floor(us.length / 2);
  expect(all.pose(middle)).toBeNull();
  for (const i of [0, us.length - 1]) for (let row = 0; row < vs.length; row++) expect(all.pose(row * us.length + i)).not.toBeNull();
});
