/** What an arm can't get to, known from its lengths alone: that must never leave out a pose that there is. */
import { describe, expect, it, vi } from 'vitest';
import type { Chain, ChainJoint } from '@/core/chain/model/types';
import { rodrigues } from '@/core/math/linear/mat3';
import { identityTransform } from '@/core/math/linear/transform';
import { type Vec3, add, scale } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';
import { aimed, pointsAt } from '@/core/site/robots/arm/aim';
import { isBeyond } from '@/core/site/robots/arm/bounds';
import { fixed } from '@/core/site/robots/arm/fixed';
import { endOf, pointed } from '@/core/site/robots/arm/upright';
import { bigArm } from '../../../../support/site/car/big';

const steps = vi.hoisted(() => ({ n: 0 }));
vi.mock('@/core/chain/kinematics/jacobian', async (real) => {
  const all = await real<typeof import('@/core/chain/kinematics/jacobian')>();
  return { ...all, jacobianAt: (...of: Parameters<typeof all.jacobianAt>) => { steps.n++; return all.jacobianAt(...of); } };
});

const I = identityTransform(), joint = (p: Vec3, axis: Vec3, more: Partial<ChainJoint> = {}): ChainJoint => ({ name: 'j', type: 'hinge', fixed: { ...I, p }, axis, limits: [-3, 3], q0: 0, ...more });
const chain = (tip: Vec3, ...joints: ChainJoint[]): Chain => ({ name: 'c', base: I, joints, tip: { ...I, p: tip }, masses: [], gravity: [0, 0, -9.81] });
/** How far out along x a tool can be that points there and reaches 0.1 m beyond the last frame (m). */
const outOf = (c: Chain) => { let [near, far] = [0, 10]; for (let i = 0; i < 40; i++) { const x = (near + far) / 2; if (isBeyond(c, [x, 0, 0], [1, 0, 0], 0.1)) far = x; else near = x; } return near; };

describe('how far an arm gets', () => {
  it('is all of its links stretched out, from its first joint on', () => {
    expect(outOf(chain([0.5, 0, 0], joint([0, 0, 0], [0, 0, 1]), joint([1, 0, 0], [0, 0, 1])))).toBeCloseTo(1.6, 2);
    expect(outOf(chain([0.5, 0, 0], joint([0.3, 0, 0], [0, 0, 1]), joint([1, 0, 0], [0, 0, 1])))).toBeCloseTo(1.9, 2);
  });

  it('counts what turns about itself as one with the link before, whichever way its frame is turned', () => {
    // Up 0.3, then along 0.4 with a roll in it: 0.5 however that is turned.
    const roll = (more: Partial<ChainJoint>, tip: Vec3) => chain(tip, joint([0, 0, 0], [0, 1, 0]), joint([0, 0, 0.3], [1, 0, 0], more));
    expect(outOf(roll({}, [0.4, 0, 0]))).toBeCloseTo(0.6, 2);
    expect(outOf(roll({ axis: [0, 0, 1], fixed: { R: rodrigues([0, 1, 0], Math.PI / 2), p: [0, 0, 0.3] } }, [0, 0, 0.4]))).toBeCloseTo(0.6, 2);
    expect(outOf(roll({ axis: [0, 0, 1] }, [0.4, 0, 0]))).toBeCloseTo(0.8, 2);
  });

  it('is further by all that a slide goes, on the longer side', () => {
    expect(outOf(chain([0.2, 0, 0], joint([0, 0, 0], [0, 0, 1]), joint([0.5, 0, 0], [1, 0, 0], { type: 'slide', limits: [-0.1, 0.7], q0: 0.1 })))).toBeCloseTo(1.4, 2);
  });
});

describe('an arm that is large enough for a car', () => {
  const arm = bigArm({ x: 0, y: 0, yaw: 0 }), chance = rng(5), { joints } = arm.chain, poses = Array.from({ length: 3000 }, () => joints.map(({ limits: [lo, hi] }) => { const u = chance(); return u < 0.15 ? Math.min(Math.max(0, lo), hi) : lo + (hi - lo) * chance(); }));

  it('is never told that it can’t be where it is', () => {
    expect(poses.filter((q) => { const { p, way } = pointsAt(arm, q); return isBeyond(arm.chain, p, way, arm.tool.beyond); })).toEqual([]);
  });

  it('doesn’t look for a pose where there is none, but still does where there may be one', () => {
    const { ready } = arm, tries = (x: number) => { steps.n = 0; const got = [fixed(arm, [x, 0, 1], [1, 0, 0], [0, 0, 1], ready), aimed(arm, [x, 0, 1], [1, 0, 0], 0.1, ready, ready), pointed(arm, [x, 0, 1], null, ready), pointed(arm, [x, 0, 1], 0.4, ready, 0.3)].map((q) => q !== null); return { got, looked: steps.n > 0 }; };
    expect(tries(5)).toEqual({ got: [false, false, false, false], looked: false });
    expect(tries(2).got).toEqual([true, true, true, true]);
  });

  it('finds what it is at with all of it stretched out, its tool straight on, held off or leaning outwards', () => {
    const out = [0, 76, 80, 0, 0, 0].map((v) => (v * Math.PI) / 180), { p, way, side } = pointsAt(arm, out), off = add(p, scale(way, 0.3));
    expect([fixed(arm, p, way, side, out), aimed(arm, off, way, 0.3, out, out)]).toEqual([out, out]);
    const over = [0, 76, 80, 0, -59.6, 90].map((v) => (v * Math.PI) / 180), at = endOf(arm, over);
    expect(Math.abs(at.lean)).toBeCloseTo(0.6, 2);
    expect([pointed(arm, at.p, at.turn, over, at.lean), pointed(arm, at.p, null, over, at.lean)]).toEqual([over, over]);
  });
});
