/** The pose an arm begins its work in. */
import { expect, it } from 'vitest';
import { lengthOf, readied } from '@/core/site/robots/arm/ready';
import { endOf } from '@/core/site/robots/arm/upright';
import { armAt } from '../../../../support/site/arms';

it.each(['iiwa14', 'ur5e', 'irb120', 'panda', 'stanford_arm'])('is bent over the place before it for %s, its tool straight down', (preset) => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }, { preset }), long = lengthOf(arm, arm.ready), { p, lean } = endOf(arm, arm.ready), far = Math.hypot(p[0], p[1]);
  expect(Math.abs(lean)).toBeLessThan(1e-3);
  expect(far / long).toBeGreaterThan(0.35);
  expect(far / long).toBeLessThan(0.75);
});

it('is one that is clear, or none', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), left = readied(arm, arm.ready, (q) => q[1] < arm.ready[1] - 0.05);
  expect(left![1]).toBeLessThan(arm.ready[1] - 0.05);
  expect(readied(arm, arm.ready, () => false)).toBeNull();
});
