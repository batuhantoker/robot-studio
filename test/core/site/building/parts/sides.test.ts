import { describe, expect, it } from 'vitest';
import { corners, isClosed, sidesOf, winding } from '@/core/site/building/parts/sides';
import { upon } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import type { Path } from '@/core/site/types';

const WIDE = 0.05, SQUARE: Path = [[0, 0], [3, 0], [3, 3], [0, 3], [0, 0]];
const gap = (x: number, y: number, long: number, wide: number, high = 1.25): Solid => ({ part: 'gap', shape: 'box', at: upon(0, x, y), size: [long, wide, high] });
const at = (path: Path, gaps: Solid[] = []) => sidesOf(path, WIDE, gaps).posts.map(({ x, y }) => [Number(x.toFixed(3)), Number(y.toFixed(3))]);

describe('corners', () => {
  it('that are nearly in one place are one, and a round is closed when it ends where it began', () => {
    expect(corners([[0, 0], [0.05, 0], [2, 0], [2, 0.09]])).toEqual([[0, 0], [2, 0]]);
    expect(isClosed(corners(SQUARE))).toBe(true);
    expect(isClosed(corners([...SQUARE.slice(0, 4), [0.04, 0.04]]))).toBe(true);
    expect(isClosed(corners(SQUARE.slice(0, 4)))).toBe(false);
    expect(isClosed(corners([[0, 0], [2, 0], [0, 0]]))).toBe(false);
  });

  it('know which way round they go', () => {
    expect(winding(SQUARE)).toBeCloseTo(18);
    expect(winding([...SQUARE].reverse())).toBeCloseTo(-18);
  });
});

describe('sides', () => {
  it('have one post at each corner, and one where they cross', () => {
    expect(at(SQUARE)).toEqual([[0, 0], [3, 0], [3, 3], [0, 3]]);
    expect(at([[0, 0], [2, 2], [2, 0], [0, 2]])).toEqual([[0, 0], [1, 1], [2, 2], [2, 0], [0, 2]]);
    expect(at([[0, 0], [4, 0], [2, 0], [2, 3]])).toContainEqual([2, 3]);
  });

  it('give way to those before them, so that nothing stands twice in one place', () => {
    const [first, second] = sidesOf([[0, 0], [2, 0], [0, 0.4]], WIDE, []).sides;
    expect(first.own).toEqual([[-0.025, 2.025]]);
    expect(second.own).toHaveLength(1);
    expect(second.own[0][0]).toBeGreaterThan(0.2);
    expect(sidesOf([[0, 0], [2, 0], [0.5, 0]], WIDE, []).sides[1].own).toEqual([]);
  });

  it('are open from post to post where something goes through, up to where that ends', () => {
    const { sides: [side], posts } = sidesOf([[0, 0], [4, 0]], WIDE, [gap(2, 0, 0.8, 2)]);
    expect(side.own).toEqual([[-0.025, 1.6], [2.4, 4.025]]);
    expect(side.open).toEqual([{ span: [1.6, 2.4], low: 0, high: 1.25 }]);
    expect(posts.map((p) => Number(p.x.toFixed(3)))).toEqual([0, 4, 1.575, 2.425]);
  });

  it('are open together where two go through side by side, as high as the higher', () => {
    const { sides: [side] } = sidesOf([[0, 0], [4, 0]], WIDE, [gap(1.5, 0, 0.6, 2), gap(2.02, 0, 0.4, 2, 1.5)]);
    expect(side.open).toEqual([{ span: [1.2, expect.closeTo(2.22, 9)], low: 0, high: 1.5 }]);
  });

  it('have no post in what goes through at a corner', () => {
    const { posts, sides } = sidesOf(SQUARE, WIDE, [gap(3, 0, 1, 1)]);
    expect(posts.some((p) => Math.abs(p.x - 3) < 0.5 && Math.abs(p.y) < 0.5)).toBe(false);
    expect(sides.flatMap((s) => s.open)).toEqual([]);
  });

  it('stay as they are when what stands near doesn\'t reach them', () => {
    expect(sidesOf(SQUARE, WIDE, [gap(1.5, 1.5, 2.9, 1)])).toEqual(sidesOf(SQUARE, WIDE, []));
  });
});
