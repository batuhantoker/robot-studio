/** Boxes and drums that a product is written down with: how far off a place is, and what a line goes through. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { type Body, bodiesIn, bodiesOf, offFrom, within } from '@/core/site/products/made/body';

const [box] = bodiesOf({ box: [0.4, 0.2, 0.6], at: [0.1, 0, 0.5] }, [1, 2, 3]), lying = bodiesOf({ drum: [0.4, 1], axis: 'x' }, [0, 0, 0])[0];
const volume = (all: readonly Body[]) => all.reduce((sum, { lo, hi }) => sum + (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]), 0);
const lapped = (a: Body, b: Body) => [0, 1, 2].every((k) => Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k]) > 1e-9);
const round = (all: readonly Body[]) => [[0, 1, 2].map((k) => Math.min(...all.map((b) => b.lo[k]))), [0, 1, 2].map((k) => Math.max(...all.map((b) => b.hi[k])))].map((v) => v.map((x) => expect.closeTo(x, 9)));

describe('a shape', () => {
  it('stands with the middle of its underside where it is said, from that of its part', () => {
    expect([box.lo, box.hi].map((v) => v.map((x) => +x.toFixed(9)))).toEqual([[0.9, 1.9, 3.5], [1.3, 2.1, 4.1]]);
    expect(bodiesIn({ size: [1, 1, 1], at: [0, 0, 2], mass: 1 })).toEqual([{ lo: [-0.5, -0.5, 2], hi: [0.5, 0.5, 3] }]);
  });

  it('is so far off, and less than 0 inside', () => {
    expect([[1.4, 2, 3.8], [1.4, 2.2, 3.8], [1.1, 2.08, 3.8], [1.1, 2, 4.6]].map((p) => +offFrom(box, p as Vec3).toFixed(6))).toEqual([0.1, 0.141421, -0.02, 0.5]);
    expect([[0, 0, 0.2], [0, 0.15, 0.35], [0.6, 0, 0.2], [0.6, 0.3, 0.2]].map((p) => +offFrom(lying, p as Vec3).toFixed(6))).toEqual([-0.2, 0.012132, 0.1, 0.141421]);
  });

  it('is gone through by a line from here to there, or not at all', () => {
    expect(within(box, [0, 2, 3.8], [1, 0, 0])).toEqual([expect.closeTo(0.9, 9), expect.closeTo(1.3, 9)]);
    expect([within(box, [0, 2.2, 3.8], [1, 0, 0]), within(box, [0, 2, 3.4], [0, 1, 0])]).toEqual([null, null]);
    expect(within(lying, [0, -1, 0.2], [0, 2, 0])).toEqual([expect.closeTo(0.4, 9), expect.closeTo(0.6, 9)]);
    expect(within(lying, [0, -1, 0.35], [0, 1, 0])!.map((t) => +(t - 1).toFixed(6))).toEqual([-0.132288, 0.132288]);
    expect([within(lying, [0, -1, 0.45], [0, 1, 0]), within(lying, [-2, 0, 0.2], [1, 0, 0]), within(lying, [-2, 0, 0.45], [1, 0, 0])]).toEqual([null, [1.5, 2.5], null]);
  });

  it('may be the edges of a box as beams, or one that is open at its top: with nothing twice, and as large as the box', () => {
    for (const shape of [{ frame: [1, 0.6, 2] as Vec3, thick: 0.05 }, { tray: [1, 0.6, 2] as Vec3, thick: 0.01 }]) {
      const all = bodiesOf(shape, [0, 0, 0]);
      expect(all.length).toBe('frame' in shape ? 12 : 5);
      expect(all.flatMap((a, i) => all.slice(i + 1).filter((b) => lapped(a, b)))).toEqual([]);
      expect(round(all)).toEqual([[-0.5, -0.3, 0], [0.5, 0.3, 2]]);
    }
    expect(volume(bodiesOf({ frame: [1, 0.6, 2], thick: 0.05 }, [0, 0, 0]))).toBeCloseTo(0.0025 * (4 * 2 + 4 * 0.9 + 4 * 0.5), 9);
    const tray = bodiesOf({ tray: [1, 0.6, 0.2], thick: 0.01 }, [0, 0, 0]);
    expect([tray.some((b) => offFrom(b, [0, 0, 0.005]) < 0), tray.some((b) => offFrom(b, [0, 0, 0.1]) < 0.04)]).toEqual([true, false]);
  });

  it('is there twice, or once in every corner', () => {
    const at = (twice?: 'x' | 'y' | 'xy') => bodiesOf({ box: [0.2, 0.2, 0.2], at: [1, 2, 0], twice }, [0, 0, 0]).map(({ lo }) => lo.slice(0, 2).map((v) => Math.round(v + 0.1)).join());
    expect([at(), at('x'), at('y'), at('xy')]).toEqual([['1,2'], ['1,2', '-1,2'], ['1,2', '1,-2'], ['1,2', '-1,2', '1,-2', '-1,-2']]);
  });

  it('has the color and the look of its part, unless it has its own', () => {
    const looks = bodiesIn({ size: [1, 1, 1], at: [0, 0, 0], mass: 1, color: '#111111', look: 'metal', shapes: [{ box: [1, 1, 1] }, { box: [1, 1, 1], color: '#222222' }, { box: [1, 1, 1], look: 'glass' }] });
    expect(looks.map(({ color, look }) => [color, look])).toEqual([['#111111', 'metal'], ['#222222', undefined], ['#111111', 'glass']]);
  });
});
