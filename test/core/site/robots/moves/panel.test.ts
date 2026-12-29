/** The room that a panel in a robot's hand takes up, whichever way it is turned, and what it meets there. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { between } from '@/core/math/linear/segment';
import { type Transform, applyTransform } from '@/core/math/linear/transform';
import { type Vec3, normalize } from '@/core/math/linear/vec';
import { PANELS, type PanelId } from '@/core/site/car/panels';
import type { Solid } from '@/core/site/kind';
import type { Arm, Bar } from '@/core/site/robots/arm/types';
import { barOf, dots, isFree, offFrom } from '@/core/site/robots/moves/panel';

const TURNED: Transform = { R: rodrigues(normalize([1, 2, -1]), 1.1), p: [1, -2, 1.5] };
const IDS: PanelId[] = ['door-front-left', 'bonnet', 'tailgate', 'roof', 'side-left', 'windscreen'];
const offOf = (p: Vec3, { from, to, wide }: Bar): number => between(p, p, from, to) - wide;
/** Its box from corner to corner, and what is between them. */
const inside = ([l, w, h]: Vec3): Vec3[] => [-0.5, -0.2, 0, 0.3, 0.5].flatMap((i) => [-0.5, -0.2, 0, 0.3, 0.5].flatMap((j) => [0, 0.4, 1].map((k): Vec3 => [i * l, j * w, k * h])));

describe('the bars of a panel', () => {
  it('cover all of it, however it is turned', () => {
    for (const id of IDS) {
      const { size } = PANELS[id], bars = barOf(TURNED, size).fine!();
      for (const v of inside(size)) expect(Math.min(...bars.map((b) => offOf(applyTransform(TURNED, v), b))), `${id} at ${v}`).toBeLessThan(0.05);
    }
  });

  it('are all in the one that is looked at first', () => {
    for (const id of IDS) {
      const bar = barOf(TURNED, PANELS[id].size);
      for (const { from, to, wide } of bar.fine!()) for (const p of [from, to]) expect(between(p, p, bar.from, bar.to) + wide, id).toBeLessThan(bar.wide + 1e-9);
    }
  });

  it('are thin where the panel is, and few', () => {
    for (const id of IDS) {
      const bars = barOf(TURNED, PANELS[id].size).fine!(), thin = Math.min(...PANELS[id].size);
      expect(bars[0].wide, id).toBeLessThan(0.75 * Math.min(Math.max(thin, 0.2), 0.35));
      expect(bars.length, id).toBeLessThan(20);
    }
  });
});

describe('what a panel meets', () => {
  const box: Solid = { part: 'box', shape: 'box', at: { x: 2, y: 0, z: 0.5, yaw: Math.PI / 2 }, size: [2, 1, 1] }, drum: Solid = { ...box, shape: 'drum', size: [2, 2, 1] };

  it('is as far off as the nearest side of it', () => {
    expect([offFrom(box, [0.5, 0, 1]), offFrom(box, [2, 0, 1]), offFrom(box, [2, 0, 0]), offFrom(box, [2, 0, 2])]).toEqual([1, 0, 0.5, 0.5].map((v) => expect.closeTo(v, 9)));
    expect(offFrom(drum, [2 + Math.SQRT2, Math.SQRT2, 1])).toBeCloseTo(1, 9);
    expect(offFrom(box, [2.5 + 0.3, 1 + 0.4, 1])).toBeCloseTo(0.5, 9);
  });

  it('is looked at often enough on the way along a bar', () => {
    const all = dots({ from: [0, 0, 0], to: [1, 0, 0], wide: 0.1 }, 0.3);
    expect(all.map(([x]) => x)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(dots({ from: [1, 1, 1], to: [1, 1, 1], wide: 0.1 }, 0.3)).toHaveLength(2);
  });

  it('are things, the floor and the arm itself, but not marks nor the last parts of the arm', () => {
    const arm = (...bars: Bar[]) => ({ bars: () => bars }) as unknown as Arm, away = arm(), at = (x: number, z = 1): Bar => barOf({ R: rodrigues([0, 0, 1], 0), p: [x, 0, z] }, [1, 1, 0.1]);
    expect([isFree(at(0.5), [box], away, []), isFree(at(1), [box], away, []), isFree(at(1), [{ ...box, mark: true }], away, [])]).toEqual([true, false, true]);
    expect([isFree(at(0, 0.2), [], away, []), isFree(at(0, 0.02), [], away, [])]).toEqual([true, false]);
    const post: Bar = { from: [0, 0, 0], to: [0, 0, 2], wide: 0.1 }, off: Bar = { ...post, from: [3, 0, 0], to: [3, 0, 2] };
    expect(isFree(at(0), [], arm(post, off, off), [])).toBe(false);
    expect(isFree(at(0), [], arm(off, post, post), [])).toBe(true);
    expect(isFree(at(0), [], arm({ ...post, tool: true }, off, off), [])).toBe(true);
  });
});
