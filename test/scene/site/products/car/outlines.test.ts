/** The outlines of the car's panels, against those panels as they are drawn: there is sheet up to them, and none past them. */
import { describe, expect, it } from 'vitest';
import { type Vec3, sub } from '@/core/math/linear/vec';
import { through } from '@/core/site/products/car/body/cast';
import { behind, flank } from '@/core/site/products/car/body/path';
import { past } from '@/core/site/products/car/lines/outlines';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';
import { drawPart } from '@/scene/site/products/draw';
import { Sheets } from '../../../../support/site/sheets';

const ahead = (y: number, z: number): Vec3 => through([1.1, y, z], [1, 0, 0]), over = (x: number, y: number): Vec3 => through([x, y, 0.4], [0, 0, 1]);
/** Which way each is looked at, what of that counts, and where it is open or has something that sticks out. */
const LOOKS: Partial<Record<PanelId, { at: (u: number, v: number) => Vec3; by: readonly [number, number]; but?: (p: Vec3) => boolean }>> = {
  'door-front-left': { at: flank, by: [0, 2], but: ([, , z]) => z > 0.8 },
  'door-rear-left': { at: flank, by: [0, 2], but: ([, , z]) => z > 0.8 },
  'windows-left': { at: flank, by: [0, 2], but: ([x]) => x > 0.45 },
  roof: { at: over, by: [0, 1] },
  bonnet: { at: over, by: [0, 1] },
  tailgate: { at: behind, by: [1, 2], but: ([, , z]) => z > 0.86 },
  'bumper-front': { at: ahead, by: [1, 2] },
  'bumper-rear': { at: behind, by: [1, 2] },
};

describe('the outline of', () => {
  it.each(Object.entries(LOOKS))('the %s is where its sheet ends', (id, { at, by, but }) => {
    const panel = PANELS[id as PanelId], drawn = new Sheets(drawPart(`car/${id}`)), MANY = 28;
    let [within, beyond] = [0, 0];
    for (let i = 0; i <= MANY; i++) for (let j = 0; j <= MANY; j++) {
      const [u, v] = by.map((k, n) => { const half = panel.size[k] / 2 + 0.04; return panel.at[k] + (k === 2 ? panel.size[2] / 2 : 0) + ((n ? j : i) / MANY * 2 - 1) * half; }), p = at(u, v);
      if (!p.every(Number.isFinite) || but?.(p)) continue;
      const far = past(id, p)!, off = drawn.from(sub(p, panel.at), 0.1);
      if (far < -0.02 && ++within) expect(off, `inside at ${p.map((x) => x.toFixed(2))}`).toBeLessThan(0.03);
      if (far > 0.025 && ++beyond) expect(off, `past it at ${p.map((x) => x.toFixed(2))}`).toBeGreaterThan(0.008);
    }
    expect(Math.min(within, beyond)).toBeGreaterThan(40);
  });
});
