import { describe, expect, it } from 'vitest';
import { GROUPS } from '@/core/site/kinds';
import type { Site } from '@/core/site/types';
import { planOf } from '@/ui/site/stages/plan';
import { chain, item, site } from '../../../support/site/made';

const paths = (s: Site, wide?: number, high?: number) => [...planOf(s, wide, high).matchAll(/<path d="([^"]*)" fill="([^"]*)"/g)].map(([, d, fill]) => ({ d, fill }));
/** Where corners of what is drawn come to lie, without the arcs of round things. */
const spots = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);

describe('the little plan of a stage', () => {
  it('shows it from above, as large as it fits, with the far side at the top', () => {
    const [near, far] = [item('bench-1', 0, 0), item('belt-1', 0, 6)], [table, belt] = paths(site(near, far));
    expect(Math.min(...spots(table.d).map(([, y]) => y))).toBeGreaterThan(Math.max(...spots(belt.d).map(([, y]) => y)));
    const all = [...spots(table.d), ...spots(belt.d)].map(([, y]) => y);
    expect([Math.min(...all), Math.max(...all)]).toEqual([5, 47]);
  });

  it('leaves out what is hidden under something else of the same thing', () => {
    expect(paths(site(item('bench-1')))[0].d.match(/M/g)).toHaveLength(1);
  });

  it('gives a door as the gap it is', () => {
    const hall = item('hall-1'), gate = item('gate-1', 0, -6, 0, { stands: 'wall' }), pieces = (s: Site) => paths(s).find((p) => p.fill === '#9aa4af')!.d.match(/M/g)!.length;
    expect(paths(site(hall))[0].fill).toBe('#fff');
    expect(pieces(site(hall))).toBeGreaterThan(3);
    expect(pieces(site(hall, gate))).toBeGreaterThanOrEqual(pieces(site(hall)));
  });

  it('marks people and robots, and draws the line in its own colours', () => {
    const line = chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1'], ['belt-1'], ['outfeed-1']);
    const svg = planOf({ ...site(...line, item('operator-1', 0, 3)), robots: [{ key: 'main', entry: 'cad:ur5e', at: { x: 0, y: -2, yaw: 0 } }] });
    expect(svg.match(/<circle/g)).toHaveLength(2);
    expect(svg).toContain('#d6182b');
    expect(paths(site(...line)).map((p) => p.fill)).toEqual(['#3b444e', '#8d97a3']);
  });

  it('shows a truck as large as it is, and a dock without the lorry outside', () => {
    const [truck] = paths(site(item('truck-1'))), dock = paths(site(item('dock-1'))).flatMap((p) => spots(p.d));
    expect([planOf(site(item('truck-1'))).includes('<circle'), truck.fill]).toEqual([false, '#e07b2c']);
    // Its door is far wider than the wall is thick.
    const [wide, high] = [0, 1].map((i) => Math.max(...dock.map((p) => p[i])) - Math.min(...dock.map((p) => p[i])));
    expect(high).toBeGreaterThan(3 * wide);
  });

  it('draws every kind within its frame, and one small thing small', () => {
    for (const { id } of GROUPS.flatMap((g) => g.kinds)) for (const s of [site(item(`${id}-1`, 3, 4, 0.7)), site(item(`${id}-1`), item('hall-9'))]) {
      const svg = planOf(s, 118, 62);
      expect(svg, id).not.toMatch(/NaN|Infinity/);
      for (const [x, y] of paths(s, 118, 62).flatMap((p) => spots(p.d))) expect(x >= 0 && x <= 118 && y >= 0 && y <= 62, `${id} at ${x} ${y}`).toBe(true);
    }
    const [bollard] = paths(site(item('bollard-1')));
    expect(Number(/a([\d.]+)/.exec(bollard.d)![1])).toBeLessThan(5);
  });

  it('has nothing to show of an empty one', () => {
    expect(planOf(site())).toBe('<svg class="site-plan" viewBox="0 0 76 52" aria-hidden="true"></svg>');
  });
});
