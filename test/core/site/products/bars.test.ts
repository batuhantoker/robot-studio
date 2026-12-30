/** Panels as bars that lie on their sheets: all of the sheet, and little else. */
import { describe, expect, it } from 'vitest';
import { between } from '@/core/math/linear/segment';
import { type Vec3, add } from '@/core/math/linear/vec';
import { barsOf as barsOn } from '@/core/site/products/bars';
import { outside } from '@/core/site/products/car/body/surface';
import { past } from '@/core/site/products/car/lines/outlines';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';

const IDS = Object.keys(PANELS) as PanelId[], SHEETS = IDS.filter((id) => id !== 'floor' && !id.startsWith('wheel'));
const barsOf = (id: PanelId) => barsOn(`car/${id}`);
const offOf = (id: PanelId, p: Vec3): number => Math.min(...barsOf(id).all.map(({ from, to, wide }) => between(p, p, from, to) - wide));
/** Places all over the box of a panel, in its own frame. */
const inBox = (id: PanelId, n = 14): Vec3[] => {
  const { size: [l, w, h] } = PANELS[id], at = Array.from({ length: n + 1 }, (_, i) => i / n);
  return at.flatMap((i) => at.flatMap((j) => at.map((k): Vec3 => [(i - 0.5) * l, (j - 0.5) * w, k * h])));
};
const outOf = (id: PanelId, p: Vec3): number => outside(p.map((v, k) => v + PANELS[id].at[k]) as Vec3);

/** It has its box to itself but for what is past its outline: a rear door is cut out for the wheel. */
const isWithin = (id: PanelId, p: Vec3): boolean => (past(id, add(p, PANELS[id].at)) ?? 0) <= 0;

describe('the bars of a panel', () => {
  it('cover its sheet everywhere, but for a little at the corners', () => {
    for (const id of SHEETS) {
      const sheet = inBox(id).filter((p) => outOf(id, p) < 0.005 && outOf(id, p) > -0.015 && isWithin(id, p));
      expect(sheet.length, id).toBeGreaterThan(20);
      expect(Math.max(...sheet.map((p) => offOf(id, p))), id).toBeLessThan(0.05);
    }
  });

  it('leave out what of its box is empty', () => {
    const share = (id: PanelId) => { const all = inBox(id); return all.filter((p) => offOf(id, p) < 0).length / all.length; };
    expect([share('windscreen'), share('windows-left')].every((v) => v < 0.7)).toBe(true);
    expect(share('bumper-front')).toBeLessThan(0.9);
    for (const id of ['windscreen', 'windows-left'] as const) for (const p of inBox(id)) if (Math.abs(outOf(id, p)) > 0.25) expect(offOf(id, p), `${id} at ${p}`).toBeGreaterThan(0);
  });

  it('are thin, few, and all in the one that is looked at first', () => {
    for (const id of IDS) {
      const { one, all } = barsOf(id);
      for (const { from, to, wide } of all) for (const p of [from, to]) expect(between(p, p, one.from, one.to) + wide, id).toBeLessThan(one.wide + 1e-9);
      expect(all[0].wide, id).toBeLessThan(0.14);
      if (id !== 'floor') expect(all.length, id).toBeLessThan(id.startsWith('side') ? 30 : 20);
    }
  });

  it('are those of a round thing for a wheel', () => {
    const { size: [d, w] } = PANELS['wheel-front-left'], r = d / 2;
    for (let a = 0; a < 6.3; a += 0.4) for (const y of [-w / 2, 0, w / 2]) expect(offOf('wheel-front-left', [r * Math.cos(a), y, r + r * Math.sin(a)])).toBeLessThan(0.05);
    expect(offOf('wheel-front-left', [r, 0, 0])).toBeGreaterThan(0);
  });
});
