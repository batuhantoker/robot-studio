/** How far out and how high an arm gets with its tool straight down. */
import { describe, expect, it } from 'vitest';
import { lengthOf } from '@/core/site/robots/arm/ready';
import { endOf } from '@/core/site/robots/arm/upright';
import { Reach } from '@/core/site/robots/spot/reach';
import { armAt } from '../../../../support/site/arms';

const arm = armAt({ x: 0, y: 0, yaw: 0 }), long = lengthOf(arm, arm.ready), reach = new Reach(arm, long);

describe('an arm over what is round it', () => {
  it('has its tool there, straight down, facing the way it is ready', () => {
    const front = endOf(arm, arm.ready).p;
    for (const [out, high] of [[0.45, 0.2], [0.6, 0.3], [0.5, 0.45]]) {
      const { q } = reach.at(out, high)!, { p, lean } = endOf(arm, q);
      expect(Math.abs(Math.hypot(p[0], p[1]) - out)).toBeLessThan(0.051);
      expect(p[2]).toBeCloseTo(high, 3);
      expect(lean).toBeCloseTo(0, 3);
      expect(Math.atan2(p[1], p[0])).toBeCloseTo(Math.atan2(front[1], front[0]), 3);
    }
  });

  it('but not further off than it is long, nor in itself, and less can happen in the middle than at the edge', () => {
    expect(reach.at(long + 0.1, 0.3)).toBeNull();
    expect(reach.at(0, 0.3)).toBeNull();
    const all = Array.from({ length: Math.ceil(long / 0.05) }, (_, i) => reach.at(i * 0.05, 0.3)?.spare ?? 0), ends = all.filter(Boolean);
    expect(ends[0]).toBeLessThan(Math.max(...ends));
    expect(ends.at(-1)).toBeLessThan(Math.max(...ends));
  });

  it('has its foot where its first joint is over a place and turns to all that is asked of it, square to the hall if it can be', () => {
    const { half, middle } = reach.turns!, off = (v: number) => Math.abs(Math.atan2(Math.sin(v), Math.cos(v)));
    for (const ways of [[0], [1, 2], [-2.8, 2.8, 3.1], [0.3, -1.9]]) {
      const all = reach.feet(0.4, -0.7, ways);
      expect(all.length).toBeGreaterThan(0);
      for (const { x, y, yaw } of all) {
        expect(Math.hypot(x - 0.4, y + 0.7)).toBeLessThan(1e-9);
        for (const way of ways) expect(off(way - yaw - middle)).toBeLessThan(half);
      }
    }
    expect(reach.feet(0, 0, [0.1])[0].yaw % (Math.PI / 2)).toBeCloseTo(0, 9);
    // It can't turn all the way round.
    expect(reach.feet(0, 0, Array.from({ length: 40 }, (_, i) => (i / 40) * 2 * Math.PI))).toEqual([]);
  });

  it('turns to both sides as far as its first joint goes', () => {
    const [lo, hi] = arm.chain.joints[0].limits, [x, y] = endOf(arm, arm.ready).p;
    expect(reach.turns!.half).toBeCloseTo((hi - lo) / 2, 6);
    expect(reach.turns!.middle).toBeCloseTo(Math.atan2(y, x) + (lo + hi) / 2 - arm.ready[0], 6);
    expect(reach.axis.slice(0, 2).map((v) => v + 0)).toEqual([0, 0]);
  });
});
