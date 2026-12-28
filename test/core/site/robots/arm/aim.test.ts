/** Joints with which a tool points a given way at a given place. */
import { describe, expect, it } from 'vitest';
import { type Vec3, add, dot, norm, normalize, scale, sub } from '@/core/math/linear/vec';
import { aimed, led, pointsAt } from '@/core/site/robots/arm/aim';
import { othersOf } from '@/core/site/robots/arm/ready';
import { endOf } from '@/core/site/robots/arm/upright';
import { armAt } from '../../../../support/site/arms';

const arm = armAt({ x: 0, y: 0, yaw: 0 }), start = pointsAt(arm, arm.ready);

describe('a tool', () => {
  it('points along its own axis, from its working end', () => {
    expect(norm(start.way)).toBeCloseTo(1, 12);
    expect(start.way[2]).toBeLessThan(-0.999);
    expect(norm(sub(start.p, endOf(arm, arm.ready).p))).toBeLessThan(1e-9);
  });

  it('gets to a place and points the way it is told, or stays before it', () => {
    for (const [way, off] of [[[0.6, 0, -0.8], 0], [[0, 0.5, -1], 0.2], [[0.3, -0.3, -1], 0]] as const) {
      const p = add(start.p, [0.03, 0.05, 0.02]), to = normalize([...way] as Vec3), q = aimed(arm, p, to, off, arm.ready, arm.ready)!, is = pointsAt(arm, q);
      expect(norm(sub(add(is.p, scale(is.way, off)), p))).toBeLessThan(2e-3);
      expect(dot(is.way, to)).toBeGreaterThan(0.99999);
    }
  });

  it('doesn’t where that is out of reach, or the other way round', () => {
    expect(aimed(arm, [3, 0, 0.3], [1, 0, 0], 0, arm.ready, arm.ready)).toBeNull();
    expect(aimed(arm, start.p, [0, 0, 1], 0, arm.ready, arm.ready)).toBeNull();
  });

  it('is turned about itself however its arm likes it best', () => {
    const last = arm.ready.length - 1, from = arm.ready.map((v, k) => (k === last ? v + 1 : v)), q = aimed(arm, start.p, start.way, 0, from, arm.ready)!;
    expect(q[last]).toBeCloseTo(from[last], 6);
    // Once it has to move at all it comes back to where it works best.
    const near = aimed(arm, add(start.p, [0.1, 0.1, 0]), start.way, 0, from, arm.ready)!;
    expect(Math.abs(near[last] - arm.ready[last])).toBeLessThan(1);
  });
});

describe('led along a line', () => {
  /** Straight to the side, with the tool pointing down. */
  const line = (long: number) => (on: number) => ({ p: add(start.p, [0, on * long, 0]), n: [0, 0, 1] as Vec3 }), to = (long: number) => aimed(arm, line(long)(1).p, [0, 0, -1], 0, arm.ready, arm.ready)!;
  const off = (q: readonly number[], long: number) => { const { p } = pointsAt(arm, q), y = Math.min(Math.max(p[1] - start.p[1], 0), long); return norm(sub(p, add(start.p, [0, y, 0]))); };

  it('a tool is on it all the way, in pieces where its joints turn far, while straight by the joints it leaves it', () => {
    const b = to(0.4), all = [arm.ready, ...led(arm, line(0.4), 0, arm.ready, b)!, b], half = arm.ready.map((v, k) => (v + b[k]) / 2);
    const between = all.slice(1).map((q, i) => q.map((v, k) => (v + all[i][k]) / 2));
    expect(off(half, 0.4)).toBeGreaterThan(0.01);
    expect(Math.max(...[...all, ...between].map((q) => off(q, 0.4)))).toBeLessThan(1e-3);
    expect(Math.max(...all.slice(1).flatMap((q, i) => q.map((v, k) => Math.abs(v - all[i][k]))))).toBeLessThan(0.081);
  });

  it('takes no pieces where that is a small step, and at least as many as asked', () => {
    const b = to(0.02);
    expect([led(arm, line(0.02), 0, arm.ready, b), led(arm, line(0.02), 0, arm.ready, b, 2)!.length]).toEqual([[], 3]);
  });

  it('is no way where the arm can’t follow, or would have to stand another way all at once', () => {
    expect(led(arm, (on) => ({ p: add(start.p, [0, 0.02 * on, on === 0.5 ? 5 : 0]), n: [0, 0, 1] }), 0, arm.ready, to(0.02), 1)).toBeNull();
    const ur = armAt({ x: 0, y: 0, yaw: 0 }, { preset: 'ur5e' }), { p } = pointsAt(ur, ur.ready), [other] = othersOf(ur, ur.ready, () => true);
    expect(led(ur, () => ({ p, n: [0, 0, 1] }), 0, ur.ready, other)).toBeNull();
  });
});
