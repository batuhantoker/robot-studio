/** The poses of an arm on its way from one spot to another. */
import { describe, expect, it } from 'vitest';
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import { STEP, along, apart, joined, round, rounded, swung } from '@/core/site/robots/arm/path';
import type { Poses, Stop } from '@/core/site/robots/arm/types';
import { endOf, facing, pointed } from '@/core/site/robots/arm/upright';
import { armAt } from '../../../../support/site/arms';

const arm = armAt({ x: 0, y: 0, yaw: 0 });
const over = (p: Vec3, turn = 0) => pointed(arm, p, turn, facing(arm, arm.ready, p))!, stop = (p: Vec3): Stop => ({ out: [over(p)], lean: 0 });
const ends = (poses: Poses) => poses.map((q) => endOf(arm, q).p);

describe('along a line', () => {
  const line: Vec3[] = [[0.5, 0, 0.2], [0.5, 0, 0.35], [0.5, 0.2, 0.35]];

  it('its tool is on it, round the corner to the end, and turned the same way', () => {
    const poses = along(arm, line, 0, over(line[0]))!, all = ends(poses);
    for (const p of all) expect(Math.min(Math.hypot(p[0] - 0.5, p[1]), Math.hypot(p[0] - 0.5, p[2] - 0.35))).toBeLessThan(1e-3);
    expect(norm(sub(all.at(-1)!, line[2]))).toBeLessThan(1e-3);
    for (const q of poses) expect(Math.abs(endOf(arm, q).turn)).toBeLessThan(2e-3);
    all.slice(1).forEach((p, i) => expect(norm(sub(p, all[i]))).toBeLessThan(STEP + 1e-3));
  });

  it('there is none where it leads out of reach', () => {
    expect(along(arm, [line[0], [1.5, 0, 0.2]], 0, over(line[0]))).toBeNull();
  });
});

describe('from one side to the other', () => {
  const [a, b] = [stop([0.55, 0, 0.3]), stop([0, 0.55, 0.3])];

  it('it goes round its base as high as it is told, from one pose to the other', () => {
    const poses = round(arm, a, b, 0.45)!, all = ends(poses);
    expect([poses[0], poses.at(-1)]).toEqual([a.out[0], b.out[0]]);
    expect(Math.max(...all.map((p) => p[2]))).toBeCloseTo(0.45, 2);
    for (const p of all) expect(Math.hypot(p[0], p[1])).toBeCloseTo(0.55, 2);
  });

  it('its arm is pulled in on the way by the share it is told', () => {
    const all = ends(round(arm, a, b, 0.3, 0.3)!);
    expect(Math.min(...all.map((p) => Math.hypot(p[0], p[1])))).toBeCloseTo(0.55 * 0.7, 2);
  });
});

describe('by the joints', () => {
  const a = arm.ready, b = a.map((v, k) => (k ? v : v + 2)), folded = a.map((v, k) => (k === 3 ? v - 0.5 : v)), as = (q: number[]): Stop => ({ out: [[0], q], lean: 0 });

  it('it swings straight there in small steps, or folded up in between', () => {
    const straight = swung(a, b), all = swung(a, b, folded);
    for (const poses of [straight, all]) {
      expect([poses[0], poses.at(-1)]).toEqual([a, b]);
      expect(Math.max(...poses.slice(1).map((q, i) => apart(as(poses[i]), as(q))))).toBeLessThan(0.1);
    }
    for (const q of straight) expect(q.slice(1)).toEqual(a.slice(1));
    const half = all.filter((q) => Math.abs(q[0] - a[0] - 1) < 0.9);
    expect(half.length).toBeGreaterThan(20);
    for (const q of half) expect(q[3]).toBeCloseTo(folded[3], 9);
  });

  it('two poses are as far apart as the joint that turns the most', () => {
    expect(apart(as(a), as(b))).toBeCloseTo(2, 9);
  });
});

it('ways are put together without a pose twice, and their corners are rounded but not their ends', () => {
  expect(joined([[0], [1]], [[1], [2]], [[2], [3]])).toEqual([[0], [1], [2], [3]]);
  const corner = Array.from({ length: 21 }, (_, i) => [Math.min(i, 10), Math.max(i - 10, 0)]), soft = rounded(corner);
  expect([soft[0], soft.at(-1)]).toEqual([corner[0], corner.at(-1)]);
  expect(soft[10][0]).toBeLessThan(10);
  expect(soft[10][1]).toBeGreaterThan(0);
});
