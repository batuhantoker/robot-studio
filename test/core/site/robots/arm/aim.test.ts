/** Joints with which a tool points a given way at a given place. */
import { describe, expect, it } from 'vitest';
import { type Vec3, add, dot, norm, normalize, scale, sub } from '@/core/math/linear/vec';
import { aimed, pointsAt } from '@/core/site/robots/arm/aim';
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
