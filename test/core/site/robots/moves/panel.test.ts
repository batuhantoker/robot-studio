/** The room that a panel in a robot's hand takes up, whichever way it is turned, and what it meets there. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { between } from '@/core/math/linear/segment';
import { type Transform, applyTransform } from '@/core/math/linear/transform';
import { normalize } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';
import type { Solid } from '@/core/site/kind';
import { barsOf } from '@/core/site/products/bars';
import type { PanelId } from '@/core/site/products/car/panels';
import type { Arm, Bar } from '@/core/site/robots/arm/types';
import { barOf, dots, isFree, offFrom } from '@/core/site/robots/moves/panel';

const TURNED: Transform = { R: rodrigues(normalize([1, 2, -1]), 1.1), p: [1, -2, 1.5] };
const IDS: PanelId[] = ['door-front-left', 'bonnet', 'tailgate', 'roof', 'side-left', 'windscreen'];

describe('the bars of a panel', () => {
  it('go with it, however it is turned', () => {
    for (const id of IDS) {
      const { all } = barsOf(id), bars = barOf(TURNED, id).fine!();
      expect(bars.map((b) => b.from), id).toEqual(all.map((b) => applyTransform(TURNED, b.from)));
    }
  });

  it('are all in the one that is looked at first', () => {
    for (const id of IDS) for (const more of [0, 0.03]) {
      const bar = barOf(TURNED, id, more);
      for (const { from, to, wide } of bar.fine!()) for (const p of [from, to]) expect(between(p, p, bar.from, bar.to) + wide, id).toBeLessThan(bar.wide + 1e-9);
    }
  });

  it('are thicker on demand', () => {
    const [thin, thick] = [0, 0.03].map((more) => barOf(TURNED, 'roof', more));
    expect(thick.wide - thin.wide).toBeCloseTo(0.03, 9);
    expect(thick.fine!()[0].wide - thin.fine!()[0].wide).toBeCloseTo(0.03, 9);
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

  it('is the same whether or not it is far off at first sight', () => {
    const next = rng(9), any = (lo: number, hi: number) => lo + (hi - lo) * next(), said = [0, 0];
    for (let i = 0; i < 1500; i++) {
      const at: Transform = { R: rodrigues(normalize([any(-1, 1), any(-1, 1), any(-1, 1)]), any(0, 3)), p: [any(-3, 3), any(-3, 3), any(0.3, 3)] }, bar = barOf(at, IDS[i % IDS.length]), all = bar.fine!();
      const post: Bar = { from: [0, 0, 0], to: [0.4, 0.3, 2], wide: 0.15 }, off: Bar = { from: [9, 9, 0], to: [9, 9, 1], wide: 0.1 }, is = isFree(bar, [box, drum], { bars: () => [post, off, off] } as unknown as Arm, []);
      const clear = (b: Bar) => dots(b, 0.12).every((p) => p[2] > b.wide && [box, drum].every((s) => offFrom(s, p) > b.wide));
      expect([i, is]).toEqual([i, (clear(bar) || all.every(clear)) && all.every((b) => between(post.from, post.to, b.from, b.to) > post.wide + b.wide + 0.02)]);
      said[Number(is)]++;
    }
    expect(Math.min(...said)).toBeGreaterThan(200);
  });

  it('are things, the floor and the arm itself, but not marks nor the last parts of the arm', () => {
    const arm = (...bars: Bar[]) => ({ bars: () => bars }) as unknown as Arm, away = arm(), at = (x: number, z = 1): Bar => barOf({ R: rodrigues([0, 0, 1], 0), p: [x, 0, z] }, 'roof');
    expect([isFree(at(0.5), [box], away, []), isFree(at(1), [box], away, []), isFree(at(1), [{ ...box, mark: true }], away, [])]).toEqual([true, false, true]);
    expect([isFree(at(0, 0.2), [], away, []), isFree(at(0, 0.02), [], away, [])]).toEqual([true, false]);
    const post: Bar = { from: [0, 0, 0], to: [0, 0, 2], wide: 0.1 }, off: Bar = { ...post, from: [3, 0, 0], to: [3, 0, 2] };
    expect(isFree(at(0), [], arm(post, off, off), [])).toBe(false);
    expect(isFree(at(0), [], arm(off, post, post), [])).toBe(true);
    expect(isFree(at(0), [], arm({ ...post, tool: true }, off, off), [])).toBe(true);
  });
});
