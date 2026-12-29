import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { isInside, waysIn } from '@/core/site/people/walk/cells';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Item, Path } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const Q = Math.PI / 2, ring: Path = [[0, 0], [0, 4], [4, 4], [4, 0]];
const fence = (door: string, path: Path = ring) => item('fence-1', 0, 0, 0, { door }, path), light = (width: number) => item('curtain-1', 2, 0, -Q, { width });
/** Whether each of some places is inside. */
const inside = (items: Item[], ...at: [number, number][]) => { const on = layout(site(...items)); return at.map(([x, y]) => isInside(on, { x, y })); };

describe('a cell', () => {
  it('is what a fence and a light curtain shut in, from one end to the other', () => {
    expect(inside([fence('none'), light(3.8)], [2, 2], [0.5, 3.5], [3.5, 0.6], [2, -1], [5, 2], [-1, 5])).toEqual([true, true, true, false, false, false]);
  });

  it('is there with a door as its way in as well', () => {
    const shut: Path = [[0, 0], [0, 4], [4, 4], [4, 0], [0, 0]];
    expect(inside([fence('swing', shut)], [2, 2], [2, -1.5], [6, 2])).toEqual([true, false, false]);
  });

  it('isn’t there where one gets round the light, or where nobody has a way in', () => {
    expect(inside([light(2)], [2, 1], [2, -1])).toEqual([false, false]);
    expect(inside([fence('none'), light(2)], [2, 2], [2, -1])).toEqual([false, false]);
    expect(inside([fence('none', [...ring, [0, 0]])], [2, 2], [2, -1])).toEqual([false, false]);
    expect(waysIn(layout(site(fence('none'))))).toEqual([]);
  });

  it('has the things in it that are in it, and nothing of the floor under them', () => {
    expect(inside([fence('none'), light(3.8), item('bench-1', 2, 2.5)], [2, 2.5], [2, 1])).toEqual([false, true]);
  });

  it('holds the robots of the ready-made stages that have one, and none of their people', () => {
    for (const ready of READY) {
      const on = siteOf(ready, 'x'), all = layout(on), people = on.items.filter((i) => ['passer', 'operator', 'carrier', 'truck'].includes(i.kind));
      expect(people.filter((i) => isInside(all, i.at)).map((i) => i.id), ready.id).toEqual([]);
      if (waysIn(all).length) expect((on.robots ?? []).some(({ at }) => [0.9, -0.9].some((d) => isInside(all, { x: at.x + d, y: at.y }) || isInside(all, { x: at.x, y: at.y + d }))), ready.id).toBe(true);
    }
  });
});
