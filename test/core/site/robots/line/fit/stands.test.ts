/** How an arm stands to hold a panel, and how it moves straight away from there. */
import { describe, expect, it } from 'vitest';
import { matVec } from '@/core/math/linear/mat3';
import { type Transform, applyTransform } from '@/core/math/linear/transform';
import { type Vec3, dot, norm, sub } from '@/core/math/linear/vec';
import { CAR } from '@/core/site/products/car/car';
import { PANELS } from '@/core/site/products/car/panels';
import { pointsAt } from '@/core/site/robots/arm/aim';
import { unitsAt } from '@/core/site/robots/line/units';
import { graspsOf } from '@/core/site/robots/line/fit/grasps';
import { leads, standsAt, unwound } from '@/core/site/robots/line/fit/stands';
import { CUPS, bigArm } from '../../../../../support/site/car/big';

const arm = bigArm({ x: 1.8, y: 2.2, yaw: -Math.PI / 2 }, 0.6, undefined, CUPS), [car] = unitsAt({ x: 0, y: 0, yaw: 0 }, [0], CAR);
const DOOR: Transform = { R: car.R, p: applyTransform(car, PANELS['door-front-left'].at) }, [grasp] = graspsOf(CUPS, 'car/door-front-left');
/** Where its tool ends on the stage, and which way that points. */
const tool = (q: readonly number[]) => { const { p, way, side } = pointsAt(arm, q), { R } = arm.base; return { p: applyTransform(arm.base, p), way: matVec(R, way), side: matVec(R, side) }; };

describe('an arm that holds a panel', () => {
  it('stands so in more than one way, each with its tool square on the panel', () => {
    const all = standsAt(arm, DOOR, grasp);
    expect(all.length).toBeGreaterThan(1);
    for (const q of all) {
      const { p, way, side } = tool(q);
      expect(norm(sub(p, applyTransform(DOOR, grasp.p)))).toBeLessThan(1e-3);
      expect([dot(way, matVec(DOOR.R, grasp.n)), dot(side, matVec(DOOR.R, grasp.side))]).toEqual([expect.closeTo(-1, 4), expect.closeTo(1, 4)]);
    }
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.max(...a.map((v, k) => Math.abs(Math.sin((v - b[k]) / 2))))).toBeGreaterThan(0.01)));
  });

  it('goes straight away from there, turned the same way, for as far as it gets', () => {
    const [q] = standsAt(arm, DOOR, grasp), n = matVec(DOOR.R, grasp.n), off = Array.from({ length: 10 }, (_, k) => n.map((v) => 0.03 * (k + 1) * v) as Vec3), poses = leads(arm, DOOR, grasp, off, q);
    expect(poses).toHaveLength(11);
    poses.forEach((pose, k) => {
      const { p, way } = tool(pose);
      expect(norm(sub(p, applyTransform(DOOR, grasp.p).map((v, i) => v + 0.03 * k * n[i]) as Vec3))).toBeLessThan(1e-3);
      expect(dot(way, n)).toBeCloseTo(-1, 4);
    });
    const far = off.map((v) => v.map((w) => 12 * w) as Vec3);
    expect(leads(arm, DOOR, grasp, far, q).length).toBeLessThan(11);
  });
});

describe('whole turns of a joint', () => {
  const chain = { joints: [{ type: 'hinge', limits: [-7, 7] }, { type: 'hinge', limits: [-3.2, 3.2] }, { type: 'slide', limits: [0, 9] }, { type: 'hinge', limits: [0, 0], continuous: true }] } as unknown as typeof arm.chain, turns = (poses: number[][], to: number[]) => unwound({ chain }, poses, to).map((v) => Math.round(v / (2 * Math.PI)) + 0);

  it('bring it near to how it is before, as far as its stops let it', () => {
    expect(turns([[0.1, 0.1, 8, 0.1]], [6, 6, 0, 20])).toEqual([1, 0, 0, 3]);
    expect(turns([[0.1, 0.1, 8, 0.1]], [-6, 0, 0, -6])).toEqual([-1, 0, 0, -1]);
    // All the way along, or not at all.
    expect(turns([[0.1, 0, 0, 0], [2, 0, 0, 0]], [6, 0, 0, 0])).toEqual([0, 0, 0, 0]);
  });
});
