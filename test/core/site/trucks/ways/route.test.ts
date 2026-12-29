import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { hitIn } from '@/core/site/trucks/ways/along';
import { berthsAt } from '@/core/site/trucks/ways/berth';
import { nearTo, truckFloor } from '@/core/site/trucks/ways/fits';
import { routeTo } from '@/core/site/trucks/ways/route';
import type { Leg } from '@/core/site/trucks/ways/run';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const Q = Math.PI / 2, NOBODY = { blocks: [], others: [] };
const TRUCK = item('truck-1', 0, 0), PALLET = item('pallet-1', 6, 0);

/** The way from one item into the other, and whether all of the truck fits along it. */
function way(items: Item[], from = 'truck-1', to = 'pallet-1') {
  const on = layout(site(...items)), berths = berthsAt(on.items.get(to)!), [at] = berthsAt(on.items.get(from)!), floor = truckFloor(on);
  const route = routeTo(on, { at, berth: from.startsWith('truck') ? null : at }, berths, NOBODY);
  return route && { ...route, berths, hit: hitIn(floor, route.legs, { ...NOBODY, near: nearTo(floor, [], at, berths) }, [at, berths[route.goal]]) };
}
const long = (legs: readonly Leg[]) => legs.reduce((sum, { line }) => sum + line.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - line[i][0], y - line[i][1]), 0), 0);

describe('the way of a truck', () => {
  it('ends right under the pallet, and goes in there with the forks first', () => {
    const { legs, goal, berths, hit } = way([TRUCK, PALLET])!, last = legs.at(-1)!, end = last.line.at(-1)!;
    expect(hit).toBe(null);
    expect([legs[0].forks, last.forks, legs.length]).toEqual([false, true, 2]);
    expect([end[0], end[1]]).toEqual([expect.closeTo(berths[goal].x, 6), expect.closeTo(berths[goal].y, 6)]);
    expect(long(legs)).toBeLessThan(9.5);
  });

  it('leads round what stands there, and is as wide as the truck is', () => {
    const wall = (gap: number) => [item('bench-1', 3, 1.75 + gap / 2, 0, { length: 3.5 }), item('bench-2', 3, -1.75 - gap / 2, 0, { length: 3.5 })];
    const wide = way([TRUCK, PALLET, ...wall(1.3)])!, narrow = way([TRUCK, PALLET, ...wall(0.8)])!;
    expect([wide.hit, narrow.hit]).toEqual([null, null]);
    expect(Math.max(...wide.legs.flatMap(({ line }) => line.filter(([x]) => Math.abs(x - 3) < 0.3).map(([, y]) => Math.abs(y))))).toBeLessThan(0.3);
    expect(long(narrow.legs)).toBeGreaterThan(long(wide.legs) + 2);
  });

  it('takes the end of a pallet that is free', () => {
    const free = way([TRUCK, PALLET])!, other = way([TRUCK, PALLET, item('bench-1', 6, 1.6 * Math.sign(free.berths[free.goal].y), Q, { length: 2 })])!;
    expect([other.goal, other.hit]).toEqual([1 - free.goal, null]);
  });

  it('is none where a pallet stands too tight', () => {
    expect(way([TRUCK, PALLET, item('bench-1', 6, 1.6, Q, { length: 2 }), item('bench-2', 6, -1.6, Q, { length: 2 })])).toBe(null);
  });

  it('comes out of a blind lane with its head first, and goes back in with its forks', () => {
    const lane = [item('bench-1', 8.6, 1.1, Q, { length: 3 }), item('bench-2', 8.6, -1.1, Q, { length: 3 }), item('pallet-1', 8.6, 0, Q)];
    const into = way([TRUCK, ...lane])!, home = way([TRUCK, ...lane], 'pallet-1', 'truck-1')!;
    expect([into.hit, home.hit]).toEqual([null, null]);
    expect([into.legs.at(-1)!.forks, home.legs[0].forks]).toEqual([true, false]);
  });
});
