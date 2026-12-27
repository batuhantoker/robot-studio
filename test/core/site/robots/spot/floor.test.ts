/** Where on the floor there is room for a robot. */
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { Floor } from '@/core/site/robots/spot/floor';
import { standSolids } from '@/core/site/robots/stand';
import type { Item, Spot } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const FOOT = { x: 0, y: 0, wide: 0.2 }, at = (x: number, y: number): Spot => ({ x, y, yaw: 0 });
const floor = (items: Item[], own: string[] = [], from = at(0, 0), others = new Map()) => new Floor(layout(site(...items)), others, from, new Set(own));

describe('room for a robot', () => {
  it('is where nothing stands, and its stand needs more of it than its foot', () => {
    const f = floor([item('belt-1', 2, 0, Math.PI / 2, { width: 0.4, height: 0.65, length: 2 })]);
    expect(f.isFree(at(0, 0), FOOT, 0.5)).toBe(true);
    expect(f.isFree(at(2, 0), FOOT, 0.5)).toBe(false);
    const near = [...Array(200)].map((_, i) => 2 - i / 200), last = (high: number) => near.find((x) => f.isFree(at(x, 0), FOOT, high))!;
    expect(last(0)).toBeGreaterThan(last(0.5) + 0.1);
  });

  it('isn’t in the hall’s walls, nor outside', () => {
    const f = floor([item('hall-1', 0, 0, 0, { length: 8, width: 6 })]);
    expect(f.isFree(at(3, 2), FOOT, 0.5)).toBe(true);
    expect(f.isFree(at(3.95, 0), FOOT, 0.5)).toBe(false);
    expect(f.isFree(at(9, 0), FOOT, 0.5)).toBe(false);
  });

  it('is on its side of a fence, and of the light where one is open', () => {
    const f = floor([item('fence-1', 0, 0, 0, { height: '2', door: 'none' }, [[-1.5, 1.5], [1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]), item('curtain-1', -1.5, 0, Math.PI, { width: 2.8 })]);
    expect(f.isFree(at(0.8, -0.8), FOOT, 0.5)).toBe(true);
    for (const [x, y] of [[0, 2.5], [2.5, 0], [-2.5, 0], [-1.5, 0]]) expect(f.isFree(at(x, y), FOOT, 0.5)).toBe(false);
  });

  it('isn’t where somebody works or walks, but where somebody would who does its own job', () => {
    const bench = item('bench-1', 0, 1.2, -Math.PI / 2, { length: 1.2 }), stands = [...Array(30)].map((_, i) => at(0, 0.9 - i / 20)), walks = item('passer-1', 0, 0, 0, {}, [[-3, -3], [3, -3]]);
    const free = (own: string[]) => stands.filter((s) => floor([bench, walks], own, at(3, 1)).isFree(s, FOOT, 0.5)).length;
    expect(free(['bench-1'])).toBeGreaterThan(free([]) + 5);
    expect(floor([bench, walks], [], at(3, 1)).isFree(at(0, -3), FOOT, 0.5)).toBe(false);
    const lane = floor([item('lane-1', 0, 0, 0, { width: 1 }, [[-3, 0], [3, 0]])], [], at(0, 2));
    expect([0, 0.4, 0.9].map((y) => lane.isFree(at(1, y), FOOT, 0))).toEqual([false, false, true]);
  });

  it('isn’t in another robot', () => {
    const others = new Map([['r2', { at: at(1, 1), solids: standSolids(FOOT, 0.5).map((s) => ({ ...s, at: { ...s.at, x: 1, y: 1 } })) }]]), f = floor([], [], at(0, 0), others);
    expect(f.isFree(at(1.1, 1), FOOT, 0.5)).toBe(false);
    expect(f.isFree(at(1, 0), FOOT, 0.5)).toBe(true);
  });
});
