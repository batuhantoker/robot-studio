/** How a panel goes along with the arm that has it, whichever way that turns it. */
import { expect, it } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { out } from '@/core/site/frames';
import { carriedTo, fixedTo, frameOf, ridesAt } from '@/core/site/robots/moves/held';
import type { Pose } from '@/core/site/types';
import { armAt } from '../../../../support/site/arms';

const arm = armAt({ x: 1, y: 2, yaw: 0.7 }, { up: 0.4 }), HERE = [0.3, 0.5, 0.2, -1.2, 0.4, 0.9, -0.3], THERE = HERE.map((v, i) => v + 0.3 * Math.sin(i + 1));
const near = (a: Pose, b: Pose) => { for (const k of ['x', 'y', 'z', 'yaw', 'tilt', 'roll'] as const) expect(a[k] ?? 0, k).toBeCloseTo(b[k] ?? 0, 9); };

it('lies where it was taken for as long as the arm stays there, turned as it was', () => {
  for (const at of [{ x: 1.2, y: 2.4, z: 1, yaw: 0.4 }, { x: 0, y: 0, z: 0.3, yaw: -2, tilt: 0.5 }, { x: 1, y: 1, z: 2, yaw: 1, tilt: -0.3, roll: 1.2 }]) near(ridesAt(arm, HERE, fixedTo(arm, HERE, at)), at);
});

it('is a frame that any place on it goes along with', () => {
  const at: Pose = { x: 1.2, y: 2.4, z: 1, yaw: 0.4 }, p: Vec3 = [0.3, -0.2, 0.1], { x, y } = out(at, { x: p[0], y: p[1], yaw: 0 });
  expect(applyTransform(frameOf(at), p)).toEqual([x, y, at.z + p[2]].map((v) => expect.closeTo(v, 9)));
});

it('is as far from the last part of the arm wherever that has got to', () => {
  const fixed = fixedTo(arm, HERE, { x: 1.2, y: 2.4, z: 1, yaw: 0.4, roll: 0.3 }), [a, b] = [HERE, THERE].map((q) => carriedTo(arm, q, fixed));
  expect(Math.hypot(...a.p.map((v, i) => v - b.p[i]))).toBeGreaterThan(0.05);
  near(ridesAt(arm, THERE, fixedTo(arm, THERE, ridesAt(arm, THERE, fixed))), ridesAt(arm, THERE, fixed));
});
