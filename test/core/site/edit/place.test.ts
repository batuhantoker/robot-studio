import { describe, expect, it } from 'vitest';
import { clearAt, onFloor, roomFor } from '@/core/site/edit/place';
import { flat } from '@/core/site/frames';
import { kindOf } from '@/core/site/kinds';
import { layout } from '@/core/site/layout';

const belt = kindOf('belt')!, bench = kindOf('bench')!;
const place = layout({ id: 's', name: 'Test', items: [{ id: 'belt-1', kind: 'belt', at: flat(), set: { length: 4 } }] });

describe('a place for a new item', () => {
  it('is the wanted spot when that is free, on the grid', () => {
    expect(roomFor(place, bench, flat(0.02, 3.04), [])).toEqual({ x: 0, y: expect.closeTo(3, 9), yaw: 0 });
  });
  it('is the nearest one clear of other items and of robots', () => {
    const robot = { id: 'main', x: 0, y: 1.5, r: 0.5 }, at = roomFor(place, bench, flat(), [robot]);
    expect(clearAt(place, bench, at, [robot])).toBe(true);
    expect(Math.hypot(at.x, at.y)).toBeLessThan(1.7);
    expect(clearAt(place, belt, flat(0, 1.3), [robot])).toBe(false);
  });
  it('is on the floor under the middle of the view, not beyond the horizon', () => {
    expect(onFloor([0, 0, 2], [1, 0, -1])).toEqual({ x: 2, y: 0 });
    expect(onFloor([0, 0, 2], [1, 0, 0.1])).toBeNull();
    expect(onFloor([0, 0, 2], [1, 0, -0.001])).toBeNull();
  });
});

it('a gate can be put into a wall, but not where a post carries the roof, and a bench cannot', () => {
  const hall = layout({ id: 's', name: 'Test', items: [{ id: 'hall-1', kind: 'hall', at: flat(), set: { length: 24, width: 14 } }] });
  const clear = (kind: string, x: number, y: number, yaw = Math.PI / 2) => clearAt(hall, kindOf(kind)!, { x, y, yaw }, [], { stands: 'wall' });
  // At (12, 2) there is a post that makes room for a gate.
  expect([clear('gate', 3, 7), clear('gate', 12, 2, 0), clear('gate', 0, 7), clear('bench', 3, 7), clear('bench', 12, 2, 0)]).toEqual([true, true, false, false, false]);
});
