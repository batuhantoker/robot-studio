import { describe, expect, it } from 'vitest';
import { roundFrom } from '@/core/site/edit/landing/round';
import { out } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { isInside, waysIn } from '@/core/site/people/walk/cells';
import { floorOf, roomAt } from '@/core/site/people/ways/floor';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Item, Spot } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const spot = (x: number, y: number, yaw = 0): Spot => ({ x, y, yaw });
/** Where the corners are on the stage. */
const corners = (items: Item[], from: Spot, at = from) => roundFrom(layout(site(...items)), from, at)?.map(([x, y]) => { const p = out(at, spot(x, y)); return [p.x, p.y].map((v) => Math.round(v * 100) / 100 + 0); });

describe('a round for somebody who walks about', () => {
  it('is four by three metres where nothing is in the way', () => {
    expect(corners([], spot(1, 2))).toEqual([[1, 2], [5, 2], [5, 5], [1, 5]]);
  });

  it('lies on the stage as it does, wherever they started from', () => {
    const [here, turned] = [corners([], spot(1, 2)), corners([], spot(1, 2), spot(-3, 4, 1))];
    expect(turned).toEqual(here);
  });

  it('keeps to the hall, on the side where there is room', () => {
    const all = corners([item('hall-1', 0, 0, 0, { length: 12, width: 10 })], spot(4, 3))!;
    expect(all).toHaveLength(4);
    expect(all.every(([x, y]) => Math.abs(x) < 5.7 && Math.abs(y) < 4.7)).toBe(true);
  });

  it('has no corner on or near anything', () => {
    const items = [item('bench-1', 4, 0, 0, { length: 3 }), item('shelf-1', 0, 3)], floor = floorOf(layout(site(...items))), all = corners(items, spot(0, 0))!;
    expect(all).toHaveLength(4);
    expect(all.every(([x, y]) => roomAt(floor, x, y) >= 0.449)).toBe(true);
  });

  it('is on free floor on every ready-made stage, off robots, lights and cells', () => {
    let rounds = 0;
    for (const ready of READY) {
      const on = siteOf(ready, 'x'), all = layout(on), floor = floorOf(all), who = on.items.find((i) => i.kind === 'passer');
      if (!who) continue;
      const path = roundFrom(all, who.at, who.at)!.map(([x, y]) => out(who.at, spot(x, y)));
      rounds++;
      expect(path.length, ready.id).toBeGreaterThan(2);
      for (const { x, y } of path) {
        expect(roomAt(floor, x, y), ready.id).toBeGreaterThan(0.44);
        expect([isInside(all, { x, y }), waysIn(all).some((d) => Math.hypot(d.x - x, d.y - y) < d.r + 0.35), (on.robots ?? []).some(({ at }) => Math.hypot(at.x - x, at.y - y) < 1.55)], ready.id).toEqual([false, false, false]);
      }
    }
    expect(rounds).toBeGreaterThan(3);
  });

  it('isn’t there where there is hardly any room', () => {
    const wall = [item('fence-1', 0, 0, 0, { door: 'none' }, [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8], [-0.8, -0.8]])];
    expect(corners(wall, spot(0, 0))).toBeUndefined();
  });
});
