import { describe, expect, it } from 'vitest';
import { upon } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import { covers, firstHit, overlap, topOf, under } from '@/core/site/solids';

const box = (x: number, y: number, z: number, size: [number, number, number], yaw = 0, part = 'box'): Solid => ({ part, shape: 'box', at: upon(z, x, y, yaw), size });
const drum = (x: number, y: number, d: number, h: number): Solid => ({ part: 'drum', shape: 'drum', at: upon(0, x, y), size: [d, d, h] });

describe('what is under a point', () => {
  const table = box(1, 0, 0.7, [0.8, 1.6, 0.05], 0.3, 'top'), bin = box(1, 0, 0.75, [0.3, 0.3, 0.2], 0, 'bin');
  it('is the highest thing that ends there or below', () => {
    expect(under([table, bin], 1, 0, 2)?.part).toBe('bin');
    expect(under([table, bin], 1, 0, 0.8)?.part).toBe('top');
    expect(under([table, bin], 1.1, 0.5, 2)?.part).toBe('top');
    expect(under([table, bin], 1, 0, 0.5)).toBeNull();
    expect(under([table, bin], -1, 0, 2)).toBeNull();
  });
  it('knows a drum is round', () => {
    expect(covers(drum(0, 0, 1, 1), 0.4, 0.4)).toBe(false);
    expect(covers(drum(0, 0, 1, 1), 0.35, 0.35)).toBe(true);
  });
});

describe('what a ray meets first', () => {
  it('is a side, or a top seen from above', () => {
    const solids = [box(3, 0, 0, [1, 1, 1]), box(1.5, 0, 0, [0.2, 4, 0.4], 0.2)];
    const low = firstHit(solids, [0, 0, 0.2], [1, 0, 0]), high = firstHit(solids, [0, 0, 0.6], [1, 0, 0]);
    expect([low?.solid.size[1], low?.top]).toEqual([4, false]);
    expect([high?.t, high?.top]).toEqual([2.5, false]);
    const down = firstHit(solids, [3, 0.2, 5], [0, 0, -2]);
    expect([down?.t, down?.top]).toEqual([2, true]);
    expect(firstHit(solids, [0, 0, 0.2], [-1, 0, 0])).toBeNull();
  });
  it('meets a drum where its round side is', () => {
    const hit = firstHit([drum(2, 0, 1, 1)], [0, 0.3, 0.5], [1, 0, 0]);
    expect(hit?.t).toBeCloseTo(2 - 0.4, 12);
    expect(firstHit([drum(2, 0, 1, 1)], [0, 0.51, 0.5], [1, 0, 0])).toBeNull();
    expect(firstHit([drum(2, 0, 1, 1)], [2, 0, 3], [0, 0, -1])).toMatchObject({ t: 2, top: true });
  });
});

describe('two that stand in each other', () => {
  it('say how deep, turned as they are', () => {
    expect(overlap(box(0, 0, 0, [1, 1, 1]), box(0.9, 0, 0, [1, 1, 1]))).toBeCloseTo(0.1, 12);
    expect(overlap(box(0, 0, 0, [1, 1, 1]), box(1.1, 0, 0, [1, 1, 1], Math.PI / 4))).toBeCloseTo(0.5 + Math.SQRT1_2 - 1.1, 12);
    expect(overlap(box(0, 0, 0, [1, 1, 1]), box(1.3, 0, 0, [1, 1, 1], Math.PI / 4))).toBe(0);
  });
  it('do not when one is on or above the other', () => {
    const low = box(0, 0, 0, [1, 1, 0.7]);
    expect(topOf(low)).toBe(0.7);
    expect(overlap(low, box(0, 0, 0.7, [0.2, 0.2, 0.2]))).toBe(0);
  });
  it('do not when one is only a mark on the floor', () => {
    const lane: Solid = { ...box(0, 0, 0, [4, 1, 0.003]), mark: true };
    expect([overlap(lane, box(0, 0, 0, [1, 1, 1])), overlap(box(0, 0, 0, [1, 1, 1]), lane)]).toEqual([0, 0]);
    expect(firstHit([lane], [1, 0, 2], [0, 0, -1])?.top).toBe(true);
  });
});
