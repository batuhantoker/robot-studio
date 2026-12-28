/** The pose an arm begins its work in. */
import { expect, it } from 'vitest';
import { norm, sub } from '@/core/math/linear/vec';
import { lengthOf, othersOf, readied } from '@/core/site/robots/arm/ready';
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

it('has other ways to stand with its tool in the same place, as with its wrist the other way round', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }, { preset: 'ur5e' }), { ready } = arm, all = othersOf(arm, ready, () => true), is = endOf(arm, ready);
  expect(all.length).toBeGreaterThan(1);
  for (const [i, q] of all.entries()) {
    const { p, lean } = endOf(arm, q);
    expect([norm(sub(p, is.p)) < 1e-3, Math.abs(lean) < 1e-3]).toEqual([true, true]);
    for (const o of [ready, ...all.slice(0, i)]) expect(Math.max(...q.map((v, k) => 1 - Math.cos(v - o[k])))).toBeGreaterThan(0.3);
  }
  expect(all.some((q) => Math.sin(q[4]) * Math.sin(ready[4]) < 0)).toBe(true);
  expect(othersOf(arm, ready, (q) => Math.sin(q[4]) * Math.sin(ready[4]) > 0).every((q) => Math.sin(q[4]) * Math.sin(ready[4]) > 0)).toBe(true);
  expect(othersOf(arm, ready, () => false)).toEqual([]);
});
