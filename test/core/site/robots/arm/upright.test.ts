/** Joints with which a tool holds things upright. */
import { expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { turned } from '@/core/site/frames';
import { endOf, facing, pointed } from '@/core/site/robots/arm/upright';
import { armAt } from '../../../../support/site/arms';

const arm = armAt({ x: 0, y: 0, yaw: 0 });

it('bring it to a spot, closing the way they are asked to, straight down or leaning', () => {
  for (const [p, turn, lean] of [[[0.5, 0.1, 0.2], 0.4, 0], [[0.45, -0.25, 0.4], -1.1, 0], [[0.1, 0.5, 0.3], 2, 0], [[0.5, 0, 0.3], 0.2, 0.75], [[0.5, 0, 0.3], 0.2, -0.75]] as [Vec3, number, number][]) {
    const q = pointed(arm, p, turn, facing(arm, arm.ready, p), lean)!, end = endOf(arm, q);
    p.forEach((v, k) => expect(end.p[k]).toBeCloseTo(v, 3));
    expect(Math.abs(turned(end.turn - turn))).toBeLessThan(2e-3);
    expect(end.lean).toBeCloseTo(lean, 2);
    arm.chain.joints.forEach(({ limits: [lo, hi] }, k) => { expect(q[k]).toBeGreaterThanOrEqual(lo); expect(q[k]).toBeLessThanOrEqual(hi); });
  }
});

it('are not there for a spot out of reach', () => {
  expect(pointed(arm, [1.6, 0, 0.3], 0, arm.ready)).toBeNull();
  expect(pointed(arm, [0.5, 0, 1.6], null, arm.ready)).toBeNull();
});

it('are turned round to the side a spot is on', () => {
  const [x, y] = endOf(arm, facing(arm, arm.ready, [-0.3, 0.5, 0])).p;
  expect(Math.atan2(y, x)).toBeCloseTo(Math.atan2(0.5, -0.3), 6);
});
