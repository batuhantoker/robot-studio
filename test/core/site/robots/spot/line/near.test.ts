/** Where a better place is looked for first: near the one there is, and further out after that. */
import { describe, expect, it } from 'vitest';
import { type Off, round } from '@/core/site/robots/spot/line/near';

const far = ({ x, y, up }: Off) => Math.hypot(x, y, 0.7 * up);

describe('places round one', () => {
  it('are in even steps all over the range, the nearest first', () => {
    const all = round({ x: [-0.6, 0.6], y: [-0.3, 0.9], up: [-0.2, 0.2] }, 0.3, 0.1);
    expect(all).toHaveLength(5 * 5 * 5);
    expect(all[0]).toEqual({ x: 0, y: 0, up: 0 });
    expect(all.every((off, i) => !i || far(off) > far(all[i - 1]) - 1e-9)).toBe(true);
    expect(new Set(all.map((o) => JSON.stringify(o))).size).toBe(all.length);
  });

  it('leave the height alone where none is asked for, and never go past the range', () => {
    const all = round({ x: [-0.5, 0.5], y: [0, 0] }, 0.2);
    expect(all.map(({ x }) => x).sort((a, b) => a - b)).toEqual([-0.4, -0.2, 0, 0.2, 0.4]);
    expect(all.every(({ y, up }) => Object.is(y, 0) && Object.is(up, 0))).toBe(true);
  });

  it('count from another one where that was good', () => {
    const from = { x: 0.9, y: -0.3, up: 0.2 }, all = round({ x: [-0.15, 0.15], y: [-0.15, 0.15], up: [-0.1, 0.1] }, 0.15, 0.1, from);
    expect([all.length, all[0]]).toEqual([27, from]);
    for (const { x, y, up } of all) expect(Math.max(Math.abs(x - 0.9), Math.abs(y + 0.3), Math.abs(up - 0.2))).toBeLessThan(0.151);
  });

  it('are nearer on a stand than as far along the floor', () => {
    expect(round({ x: [0, 0.2], y: [0, 0], up: [0, 0.2] }, 0.2).slice(1, 3)).toEqual([{ x: 0, y: 0, up: 0.2 }, { x: 0.2, y: 0, up: 0 }]);
  });
});
