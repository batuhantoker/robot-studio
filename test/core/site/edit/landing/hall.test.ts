import '../../../../support/stand-ins/fill';
import { describe, expect, it } from 'vitest';
import { flat } from '@/core/site/frames';
import { indoors } from '@/core/site/edit/place';
import { boxOf } from '@/core/site/edit/landing/floor';
import { type Layout, layout } from '@/core/site/layout';
import type { Site } from '@/core/site/types';
import { arm, click, clicks } from '../../../../support/clicks';
import { clashes } from '../../../../support/joints';
import { item, site } from '../../../../support/site';

const hallOf = (s: Site) => s.items.find((i) => i.kind === 'hall')!;

/** How much room there is between the walls and all else. */
function spare(all: Layout, robots = arm()): number {
  const room = indoors(all)!, solids = [...[...all.items.values()].filter((p) => p.kind.id !== 'hall').flatMap((p) => p.solids), ...[...robots.values()].flatMap((r) => r.solids)];
  const { at, size: [l, w] } = room, boxes = solids.map((s) => boxOf({ ...s, at: { ...s.at, x: s.at.x - at.x, y: s.at.y - at.y } }, -at.yaw));
  return Math.min(...boxes.flatMap(([x0, x1, y0, y1]) => [l / 2 + x0, l / 2 - x1, w / 2 + y0, w / 2 - y1]));
}

describe('a new hall', () => {
  it('comes in its usual size round the middle of the view', () => {
    const { site: s } = click(site(), 'hall', { view: flat(3.04, -2, Math.PI / 2) });
    expect([hallOf(s).at, hallOf(s).set]).toEqual([{ x: 3, y: -2, yaw: Math.PI / 2 }, {}]);
  });

  it('goes round everything, robots too, with a metre to spare', () => {
    for (const [x, y] of [[0, 0], [30, 2], [25, 25], [2, 38]]) {
      const far = arm(flat(x, y), 1), s = click(site(item('bench-1', -4, 1), item('belt-1', 3, -5, 0.4)), 'hall', { robots: far }).site;
      expect(spare(layout(s), far)).toBeGreaterThan(0.999);
      expect(clashes(s, far)).toEqual([]);
    }
  });

  it('takes no more than it needs, and turns where that is smaller', () => {
    const across = click(site(item('bench-1'), item('bench-2', 0, 30)), 'hall').site, { set, at } = hallOf(across);
    expect([set.length, set.width, at.y]).toEqual([expect.closeTo(33.5, 9), undefined, 15]);
    expect(Math.abs(Math.sin(at.yaw))).toBeCloseTo(1, 9);
  });

  it('is higher where something tall stands', () => {
    const s = click(site(item('gate-1', 0, 0, 0, { height: 6 })), 'hall').site;
    expect(Number(hallOf(s).set.height)).toBeGreaterThan(6.9);
  });

  it('has all of a line in it that was put together first', () => {
    const { site: s } = clicks(['infeed', 'belt', 'mill', 'belt', 'curve', 'belt', 'outfeed', 'operator', 'hall'], { robots: arm() });
    expect([spare(layout(s)) > 0.999, clashes(s, arm())]).toEqual([true, []]);
  });
});
