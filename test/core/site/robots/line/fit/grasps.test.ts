/** Which panels a gripper with cups can hold, and that each cup is on the sheet then; and how jaws go round a wheel. */
import { describe, expect, it } from 'vitest';
import { add, cross, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { HOOKS } from '@/core/site/line/hangers/track';
import { WHEEL, outside } from '@/core/site/products/car/body/surface';
import { CAR } from '@/core/site/products/car/car';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';
import type { Grip } from '@/core/site/robots/arm/types';
import { graspsOf as graspsOn } from '@/core/site/robots/line/fit/grasps';
import { CUPS, JAWS } from '../../../../../support/site/car/big';

const ONE: Grip = { min: 0, max: 0.1, takes: 'top' }, PIECES = CAR.pieces as readonly PanelId[], isWheel = (what: string) => what.startsWith('wheel');
const graspsOf = (grip: Grip, what: PanelId) => graspsOn(grip, `car/${what}`);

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

describe('jaws round a wheel', () => {
  const WHEELS = PIECES.filter(isWheel), apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  it('hold all four, and nothing else', () => {
    expect(WHEELS).toHaveLength(4);
    expect(PIECES.filter((what) => graspsOf(JAWS, what).length)).toEqual(WHEELS);
    expect(PIECES.filter((what) => graspsOf(CUPS, what).length).filter(isWheel)).toEqual([]);
  });

  it('reach over its tread as deep as they are long, square to it', () => {
    for (const what of WHEELS) for (const { p, n, side } of graspsOf(JAWS, what)) {
      const [x, y, z] = add(PANELS[what].at, p);
      expect([Math.abs(x - PANELS[what].hold.p[0]), z - WHEEL.z, WHEEL.y + WHEEL.wide / 2 - Math.abs(y)]).toEqual([0, 0, JAWS.deep!].map((v) => expect.closeTo(v, 9)));
      expect([n[1] * Math.sign(y), dot(n, side), norm(side)]).toEqual([1, 0, 1].map((v) => expect.closeTo(v, 9)));
    }
  });

  it('have a nut runner on every nut, and none of the three where the wheel hangs on a hook', () => {
    const hooks = [1, -1].map((s) => s * Math.asin(HOOKS) - Math.PI / 2);
    for (const what of WHEELS) {
      const turns = graspsOf(JAWS, what).map(({ side }) => Math.atan2(side[2], side[0]));
      expect(turns).toHaveLength(2);
      for (const a of turns) {
        // The first nut is before the axle.
        expect(Math.abs(Math.round((5 * a) / (2 * Math.PI)) - (5 * a) / (2 * Math.PI))).toBeLessThan(1e-9);
        for (const by of [0, 1, 2]) for (const h of hooks) expect(apart(a + (by * 2 * Math.PI) / 3, h)).toBeGreaterThan(0.3);
      }
    }
  });
});
