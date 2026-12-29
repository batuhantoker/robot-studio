/** A tool that is held one way and no other: where it is, where it points, and how it is turned about that. */
import { describe, expect, it } from 'vitest';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { matVec, rodrigues } from '@/core/math/linear/mat3';
import { type Vec3, cross, normalize } from '@/core/math/linear/vec';
import { fixed, turnTo } from '@/core/site/robots/arm/fixed';
import { endOf } from '@/core/site/robots/arm/upright';
import { bigArm } from '../../../../support/site/car/big';

const arm = bigArm({ x: 0, y: 0, yaw: 0 });

function held(q: readonly number[]): { p: Vec3; way: Vec3; side: Vec3 } {
  const { tip } = chainFrames(arm.chain, q);
  return { p: endOf(arm, q).p, way: matVec(tip.R, arm.tool.approach), side: matVec(tip.R, arm.tool.side) };
}
const off = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('an arm that holds its tool one way', () => {
  it.each<[string, Vec3, Vec3, Vec3]>([
    ['down', [1.8, 0.4, 0.9], [0, 0, -1], [0, 1, 0]],
    ['ahead', [2, -0.5, 0.6], [1, 0, 0], [0, 0, 1]],
    ['aslant', [1.7, 0.3, 1.3], normalize([0.6, 0.2, -0.7]), normalize(cross([0.6, 0.2, -0.7], [0, 1, 0.3]))],
  ])('gets there pointing %s', (_, p, way, side) => {
    const q = fixed(arm, p, way, side, arm.ready)!, now = held(q);
    expect(off(now.p, p)).toBeLessThan(1e-4);
    expect(off(now.way, way)).toBeLessThan(1e-3);
    expect(off(now.side, side)).toBeLessThan(1e-3);
    arm.chain.joints.forEach(({ limits: [lo, hi] }, k) => { expect(q[k]).toBeGreaterThanOrEqual(lo); expect(q[k]).toBeLessThanOrEqual(hi); });
  });

  it('has no pose where it doesn’t reach', () => {
    expect(fixed(arm, [4, 0, 1], [1, 0, 0], [0, 0, 1], arm.ready)).toBeNull();
  });

  it('is turned about any axis at once, the short way', () => {
    const by: Vec3 = [0.2, -0.3, 0.4], R = rodrigues(normalize(by), Math.hypot(...by)), [way, side]: Vec3[] = [[0, 0, -1], [1, 0, 0]];
    turnTo(way, side, matVec(R, way), matVec(R, side)).forEach((v, i) => expect(v).toBeCloseTo(by[i], 6));
    expect(turnTo(way, side, way, side).map((v) => v + 0)).toEqual([0, 0, 0]);
  });
});
