/** How fast an arm goes along its way. */
import { describe, expect, it } from 'vitest';
import { paced } from '@/core/site/robots/arm/pace';
import type { Leg } from '@/core/site/robots/arm/types';
import { endOf } from '@/core/site/robots/arm/upright';
import { armAt } from '../../../../support/site/arms';

const arm = armAt({ x: 0, y: 0, yaw: 0 }), DT = 0.004;
const poses = (n: number) => Array.from({ length: n + 1 }, (_, i) => arm.ready.map((v, k) => (k ? v : v + (1.8 * i) / n)));
/** The speed of a joint, every so often. */
const speeds = (leg: Leg, k = 0) => Array.from({ length: Math.floor(leg.time / DT) }, (_, i) => (leg.at((i + 1) * DT)[k] - leg.at(i * DT)[k]) / DT);

describe('on its way it', () => {
  const leg = paced(arm, poses(40)), v = speeds(leg);

  it('begins and ends at rest, where the way does', () => {
    expect(leg.at(0)).toEqual(poses(40)[0]);
    leg.at(leg.time).forEach((q, k) => expect(q).toBeCloseTo(poses(40)[40][k], 9));
    expect(leg.at(leg.time + 5)).toEqual(leg.at(leg.time));
    expect(v[0]).toBeLessThan(0.1);
    expect(v.at(-1)).toBeLessThan(0.1);
  });

  it('is never faster than a joint or its tool may be, and gets going without a jerk', () => {
    expect(Math.max(...v)).toBeLessThan(2.001);
    expect(Math.min(...v)).toBeGreaterThan(-1e-9);
    const reach = Math.hypot(...endOf(arm, arm.ready).p.slice(0, 2));
    expect(Math.max(...v) * reach).toBeLessThan(1.53);
    v.slice(1).forEach((s, i) => expect(Math.abs(s - v[i]) / DT).toBeLessThan(9));
  });

  it('tells how many of its poses are behind it', () => {
    expect([leg.passed(0), leg.passed(leg.time), leg.passed(leg.time + 1)]).toEqual([0, 40, 40]);
    for (let t = 0; t < leg.time; t += 0.05) expect((leg.passed(t) * 1.8) / 40).toBeCloseTo(leg.at(t)[0] - arm.ready[0], 9);
  });

  it('comes to rest where it is told to on the way', () => {
    const rests = paced(arm, poses(40), [20]), all = speeds(rests), middle = all.findIndex((_, i) => rests.at(i * DT)[0] >= poses(40)[20][0] - 1e-3);
    expect(rests.time).toBeGreaterThan(leg.time);
    expect(all[middle]).toBeLessThan(0.1);
  });
});

it('goes as fast as its maker says, but whirls nothing round, and no part of it is faster than it may be beside people', () => {
  const most = (fast: number, cobot = false, by = 0) => { const leg = paced({ ...arm, fast: arm.ready.map(() => fast), cobot }, Array.from({ length: 61 }, (_, i) => arm.ready.map((v, k) => (k === by ? v + (3 * i) / 60 : v)))); return Math.max(...speeds(leg, by)); };
  const wrist = arm.ready.length - 1, reach = Math.hypot(...endOf(arm, arm.ready).p.slice(0, 2));
  expect(most(0.5)).toBeCloseTo(0.5, 2);
  expect(most(20) * reach).toBeCloseTo(1.5, 1);
  expect(most(20, true) * reach).toBeCloseTo(1, 1);
  expect(most(4, false, wrist)).toBeCloseTo(4, 1);
  expect(most(20, false, wrist)).toBeCloseTo(2 * Math.PI, 1);
});

it('takes no time where it is already, and gets there between two poses', () => {
  expect(paced(arm, [arm.ready, [...arm.ready]]).time).toBe(0);
  const leg = paced(arm, [poses(1)[0], poses(1)[1]]);
  expect(leg.time).toBeGreaterThan(1);
  expect(leg.at(leg.time)[0]).toBeCloseTo(arm.ready[0] + 1.8, 9);
});

it('has its tool go no faster than it is told to, all the way but for its ends', () => {
  const tip = (leg: Leg, t: number) => endOf(arm, leg.at(t)).p, goes = (leg: Leg) => Array.from({ length: Math.floor(leg.time / 0.02) }, (_, i) => Math.hypot(...tip(leg, (i + 1) * 0.02).map((v, k) => v - tip(leg, i * 0.02)[k])) / 0.02);
  const slow = paced(arm, poses(90), [], 0.1), all = goes(slow);
  expect(Math.max(...all)).toBeLessThan(0.102);
  expect(all.filter((v) => v > 0.095).length / all.length).toBeGreaterThan(0.9);
  expect([slow.pace, paced(arm, poses(90), [], 50).time]).toEqual([0.1, expect.closeTo(paced(arm, poses(90)).time, 9)]);
  // Poses that are nearer to each other here and there change nothing.
  const all90 = poses(90), uneven = paced(arm, all90.flatMap((q, i) => (i > 20 && i < 30 ? [q, ...[1, 2, 3].map((n) => q.map((v, k) => v + (n / 4) * (all90[i + 1][k] - v)))] : [q])), [], 0.1);
  expect(uneven.time).toBeCloseTo(slow.time, 2);
  expect(Math.max(...goes(uneven))).toBeLessThan(0.102);
});
