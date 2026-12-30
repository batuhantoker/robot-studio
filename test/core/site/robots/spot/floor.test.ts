/** Where on the floor there is room for a robot. */
import { describe, expect, it } from 'vitest';
import type { Solid } from '@/core/site/kind';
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

  it('isn’t where units of a line go by', () => {
    const way: Solid = { part: 'way', shape: 'box', at: { x: 0, y: 2, z: 0, yaw: 0 }, size: [9, 2, 2] }, f = new Floor(layout(site()), new Map(), at(0, 0), new Set(), [way]);
    expect([f.isFree(at(0, 0.6), FOOT, 0.5), f.isFree(at(0, 1.1), FOOT, 0.5), f.hasRoom([{ ...way, size: [1, 1, 1] }])]).toEqual([true, false, false]);
  });

  it('isn’t in another robot', () => {
    const others = new Map([['r2', { at: at(1, 1), solids: standSolids(FOOT, 0.5).map((s) => ({ ...s, at: { ...s.at, x: 1, y: 1 } })) }]]), f = floor([], [], at(0, 0), others);
    expect(f.isFree(at(1.1, 1), FOOT, 0.5)).toBe(false);
    expect(f.isFree(at(1, 0), FOOT, 0.5)).toBe(true);
  });
});

describe('room for a thing', () => {
  const long = (x: number, y: number, yaw = 0, more: Partial<Solid> = {}): Solid => ({ part: 'box', shape: 'box', at: { x, y, z: 0, yaw }, size: [4, 0.6, 1], ...more });

  it('is beside a wall whichever way it is turned, but not in it nor outside', () => {
    const f = floor([item('hall-1', 0, 0, 0, { length: 10, width: 8 })]);
    expect([long(4.5, 0, Math.PI / 2), long(4.8, 0, Math.PI / 2), long(2.8, 3.5), long(3.2, 3.5), long(0, 2.4, Math.PI / 2)].map((s) => f.hasRoom([s]))).toEqual([true, false, true, false, false]);
    // What is only marked on the floor takes no room.
    expect(f.hasRoom([long(4.8, 0, 0, { mark: true })])).toBe(true);
  });

  it('isn’t in a thing or a robot', () => {
    const others = new Map([['r2', { at: at(0, -3), solids: standSolids(FOOT, 0.5).map((s) => ({ ...s, at: { ...s.at, x: 0, y: -3 } })) }]]), f = floor([item('rack-1', 0, 3, Math.PI / 2)], [], at(0, 0), others);
    expect([long(0, 0), long(0, 3), long(0, -3)].map((s) => f.hasRoom([s]))).toEqual([true, false, false]);
  });

  it('is in a fence only for what that opens for', () => {
    const f = floor([item('fence-1', 0, 0, 0, { height: '2', door: 'none' }, [[-4, 0], [4, 0]])]), across = long(0, 0, Math.PI / 2);
    const opens = [long(0, 0, Math.PI / 2, { size: [4, 0.8, 1.2] })], way = long(0, 1.5, 0, { part: 'way' });
    expect([f.hasRoom([across]), f.hasRoom([across], opens)]).toEqual([false, true]);
    // What is kept free stays so for that as well.
    expect(new Floor(layout(site(item('fence-1', 0, 0, 0, { height: '2', door: 'none' }, [[-4, 0], [4, 0]]))), new Map(), at(0, 0), new Set(), [way]).hasRoom([across], opens)).toBe(false);
  });
});
