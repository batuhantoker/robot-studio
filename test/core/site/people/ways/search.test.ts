import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { LEAST, type Point, floorOf, roomAt, withMore } from '@/core/site/people/ways/floor';
import { cellAt, gridOf, isJoined, looksOut } from '@/core/site/people/ways/grid';
import { lineOf } from '@/core/site/people/ways/line';
import { search } from '@/core/site/people/ways/search';
import type { Item, Path } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const Q = Math.PI / 2;
const long = (line: readonly Point[]): number => line.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) : 0), 0);

/** The line somebody walks between two places; null when there is none. */
function way(items: readonly Item[], from: Point, [x, y]: Point): Point[] | null {
  const floor = floorOf(layout(site(...items))), found = search(floor, from, [{ x, y }]);
  return found && lineOf(floor, [found.points]);
}
/** How far it turns altogether (rad). */
function bends(line: readonly Point[]): number {
  const yaws = line.slice(1).map(([x, y], i) => Math.atan2(y - line[i][1], x - line[i][0]));
  return yaws.slice(1).reduce((sum, yaw, i) => sum + Math.abs(Math.atan2(Math.sin(yaw - yaws[i]), Math.cos(yaw - yaws[i]))), 0);
}

describe('a way', () => {
  it('over an empty floor is straight', () => {
    const line = way([], [0, 0], [7, 3.1])!;
    expect(long(line)).toBeCloseTo(Math.hypot(7, 3.1), 3);
    expect(bends(line)).toBeLessThan(1e-6);
  });

  it('round a thing keeps clear of it, isn’t much longer than it has to be, and has no needless bends', () => {
    const items = [item('bench-1', 4, 0, 0, { length: 3, depth: 1 })], floor = floorOf(layout(site(...items))), line = way(items, [0, 0], [8, 0.4])!;
    for (const [x, y] of line) expect(roomAt(floor, x, y)).toBeGreaterThanOrEqual(LEAST - 1e-6);
    expect(long(line)).toBeLessThan(9.4);
    expect(bends(line)).toBeLessThan(2);
  });

  it('leads through a gap that somebody fits in, and round one that is too narrow', () => {
    const wall = (gap: number) => [item('bench-1', 4, 1.5 + gap / 2, 0, { length: 3 }), item('bench-2', 4, -1.5 - gap / 2, 0, { length: 3 })];
    for (const gap of [0.6, 0.75, 0.9]) expect(long(way(wall(gap), [0, 0], [8, 0])!)).toBeLessThan(8.3);
    expect(long(way(wall(0.5), [0, 0], [8, 0])!)).toBeGreaterThan(9);
  });

  it('round whoever stands on it keeps clear of them, wherever they stand', () => {
    const floor = floorOf(layout(site(item('bench-1', 4, -3), item('bench-2', 4, 3)))), r = 0.55;
    for (let y = -0.6; y <= 0.6; y += 0.05) {
      const blocks = [{ x: 4 + 0.37 * y, y, r }], found = search(floor, [0, 0], [{ x: 8, y: 0 }], { blocks })!, line = lineOf(withMore(floor, blocks), [found.points]);
      const near = Math.min(...line.map(([u, v]) => Math.hypot(u - blocks[0].x, v - y)));
      expect([y, near > r, long(line) < 8.4]).toEqual([y, true, true]);
    }
  });

  it('never leads through a fence, however near to it one wants to stand', () => {
    const fence = [item('fence-1', 0, 0, 0, { door: 'none' }, [[2, -3], [2, 3]])], floor = floorOf(layout(site(...fence)));
    for (const x of [2.3, 2.4, 2.6]) {
      const line = way(fence, [1.6, 0], [x, 0])!;
      expect(long(line)).toBeGreaterThan(6);
      for (const [u, v] of line) expect(roomAt(floor, u, v)).toBeGreaterThan(0.2);
    }
  });

  it('is known to be open floor after one look round, also for everybody who is seen from there', () => {
    const floor = floorOf(layout(site(item('bench-1', 4, 0), item('bench-2', 34, 20)))), grid = gridOf(floor), [here, there] = [[0, 0], [2, 1.5]].map(([x, y]) => cellAt(grid, x, y)), asked = () => grid.free.reduce((n, v) => n + Number(!Number.isNaN(v)), 0);
    looksOut(floor, grid, [here]);
    expect(asked()).toBeGreaterThan(2000);
    grid.free.fill(NaN);
    for (const k of [here, there]) looksOut(floor, grid, [k]);
    expect(asked()).toBe(0);
  });

  it('is known not to be there without a search, from both sides of what shuts a place in', () => {
    const pen = (r: number): Path => [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]], floor = floorOf(layout(site(item('fence-1', 0, 0, 0, { door: 'none' }, pen(3)), item('bench-1', 8, 0))));
    const [inside, outside] = [[{ x: 0, y: 0 }, { x: 2, y: -2 }], [{ x: 5, y: 1 }, { x: -6, y: 0 }]], joined = (all: readonly { x: number; y: number }[], others: typeof all) => all.map((a) => others.map((b) => isJoined(floor, a, b)));
    const [yes, no] = [true, false].map((is) => [[is, is], [is, is]]);
    expect([joined(inside, outside), joined(outside, inside), joined(inside, inside), joined(outside, outside)]).toEqual([no, no, yes, yes]);
  });

  it('there is none to a place that is shut in, or inside a thing, however often one asks', () => {
    const shut = [[-1.1, 0, 0], [1.1, 0, 0], [0, 1.1, Q], [0, -1.1, Q]].map(([x, y, yaw], i) => item(`bench-${i + 1}`, x + 6, y, yaw, { length: 2.9 }));
    for (const ask of [1, 2, 3]) expect([ask, way(shut, [0, 0], [6, 0]), way(shut, [6, 0], [0, 0]), way(shut, [0, 0], [4.9, 0])]).toEqual([ask, null, null, null]);
    const floor = floorOf(layout(site(...shut)));
    for (let i = 0; i < 3; i++) expect([search(floor, [0, 0], [{ x: 6, y: 0 }]), search(floor, [6, 0], [{ x: 0, y: 0 }]), !!search(floor, [0, 0], [{ x: 0, y: 3 }])]).toEqual([null, null, true]);
  });
});
