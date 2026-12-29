/** Which panels a gripper with cups can hold, and that each cup is on the sheet then. */
import { describe, expect, it } from 'vitest';
import { add, cross, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { outside } from '@/core/site/car/body/surface';
import { PIECES } from '@/core/site/car/crafts/fit';
import { PANELS, type PanelId } from '@/core/site/car/panels';
import type { Grip } from '@/core/site/robots/arm/types';
import { graspsOf } from '@/core/site/robots/car/fit/grasps';
import { CUPS } from '../../../../../support/site/car/big';

const ONE: Grip = { min: 0, max: 0.1, takes: 'top' };

describe('cups on a panel', () => {
  it('hold doors, hood, tailgate, roof, sides and glass, but nothing with holes where they would be', () => {
    const held = PIECES.filter((what) => graspsOf(CUPS, what).length);
    expect(held).toEqual(expect.arrayContaining(['door-front-left', 'door-rear-right', 'bonnet', 'tailgate', 'roof', 'side-left', 'windscreen']));
    for (const what of ['floor', 'wheel-front-left']) expect(held).not.toContain(what);
  });

  it('are all on the skin of the car, as deep as they are said to be', () => {
    for (const what of ['door-front-left', 'bonnet', 'tailgate'] as PanelId[]) for (const { p, n, side, deep } of graspsOf(CUPS, what)) {
      expect([norm(n), norm(side), dot(n, side)]).toEqual([1, 1, 0].map((v) => expect.closeTo(v, 9)));
      CUPS.cups!.forEach(([x, z], i) => {
        const on = add(add(PANELS[what].at, p), add(add(scale(side, x), scale(cross(n, side), z)), scale(n, -deep[i])));
        expect(Math.abs(outside(on)), what).toBeLessThan(5e-3);
      });
      expect(Math.max(...deep) - Math.min(...deep)).toBeLessThanOrEqual(CUPS.gives!);
      // No spring reaches further than it is long.
      expect(Math.max(...deep)).toBeLessThanOrEqual(0.22 * CUPS.gives! + 1e-9);
    }
  });

  it('keep below the windows of a door', () => {
    for (const { p, side, n } of graspsOf(CUPS, 'door-front-left')) for (const [x, z, r] of CUPS.cups!) expect((PANELS['door-front-left'].at[2] + p[2]) + side[2] * x + cross(n, side)[2] * z + r).toBeLessThan(0.86);
  });

  it('are turned by quarters where a panel has room for that', () => {
    const ways = graspsOf(ONE, 'roof');
    expect(ways).toHaveLength(4);
    expect(new Set(ways.map(({ side }) => side.map((v) => Math.round(v)).join())).size).toBe(4);
    expect(ways.every(({ p }) => norm(sub(p, ways[0].p)) < 1e-9)).toBe(true);
    // A frame this long only lies along a door.
    expect(graspsOf(CUPS, 'door-front-left').every(({ side }) => Math.abs(side[0]) > 0.9)).toBe(true);
  });

  it('don’t reach a panel that is more curved than they give way', () => {
    expect(graspsOf({ ...CUPS, gives: 1e-4 }, 'bonnet')).toEqual([]);
  });
});
