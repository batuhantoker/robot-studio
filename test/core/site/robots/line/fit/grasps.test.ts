/** Which panels a gripper with cups can hold, and that each cup is on the sheet then; and how jaws go round a wheel. */
import { describe, expect, it } from 'vitest';
import { type Vec3, add, cross, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { BARS } from '@/core/site/line/hangers/hooks';
import { knows } from '@/core/site/products/all';
import { WHEEL, outside } from '@/core/site/products/car/body/surface';
import { CAR } from '@/core/site/products/car/car';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import type { Grip } from '@/core/site/robots/arm/types';
import { type Grasp, elsewhereOf, graspsOf as graspsOn } from '@/core/site/robots/line/fit/grasps';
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
    expect(graspsOf({ ...CUPS, gives: 1e-6 }, 'bonnet')).toEqual([]);
  });
});

describe('cups where a panel has no room for them where it is best held', () => {
  /** So wide and high, upright and with its outside to the left; `hold` is where it is best held, from the middle of its lower edge. */
  const plate = (...shapes: { box: Vec3; at: Vec3 }[]): readonly Grasp[] => {
    const data: OwnData = { name: 'Plate', one: 'plate', many: 'plates', parts: { plate: { size: [1.6, 0.004, 1], at: [0, 0, 0], mass: 8, side: 'left', hold: [0, 0, 0.5], shapes } } };
    knows({ [idOf(data)]: data });
    return graspsOn(CUPS, `${idOf(data)}/plate`);
  };
  const at = (x: number, z: number, wide: number, high: number) => ({ box: [wide, 0.004, high] as Vec3, at: [x, 0, z] as Vec3 }), rest = 0.22 * CUPS.gives!;
  /** Where each cup is on it, along and up. */
  const cups = ({ p, n, side }: Grasp) => CUPS.cups!.map(([x, z]) => add(p, add(scale(side, x), scale(cross(n, side), z)))).map(([x, , z]) => [x, z]);

  it('move on to the nearest place that has sheet under all of them', () => {
    const [first, ...others] = plate(at(0, 0, 1.6, 0.42));
    expect(others).toHaveLength(1);
    expect([first.p[0], first.p[2] < 0.27 && first.p[2] > 0.15]).toEqual([expect.closeTo(0, 9), true]);
    for (const [x, z] of cups(first)) expect([Math.abs(x) + 0.048 <= 0.81, z - 0.048 > -0.0101, z + 0.048 < 0.4301]).toEqual([true, true, true]);
  });

  it('leave some off that find none, as long as four hold it, and those stand out as they do', () => {
    const ways = plate(at(0.1, 0.3, 0.5, 0.5));
    expect(ways.length).toBeGreaterThan(0);
    for (const way of ways) {
      const on = cups(way).map(([x, z]) => Math.abs(x - 0.1) < 0.22 && Math.abs(z - 0.55) < 0.22);
      expect(on.filter(Boolean)).toHaveLength(4);
      expect(way.deep).toEqual(on.map((is) => expect.closeTo(is ? 0 : rest, 9)));
    }
  });

  it('don’t hold what is too small for four, nor look for it all over the hall', () => {
    expect(plate(at(0, 0.35, 0.3, 0.3))).toEqual([]);
    expect(plate(at(0, 0, 1.6, 0.2))).toEqual([]);
  });

  it('are worked out once for each tool and panel', () => {
    expect(graspsOf(CUPS, 'bonnet')).toBe(graspsOf(CUPS, 'bonnet'));
    expect(graspsOf({ ...CUPS }, 'bonnet')).not.toBe(graspsOf(CUPS, 'bonnet'));
  });
});

describe('cups somewhere else on a panel', () => {
  const others = (what: PanelId) => elsewhereOf(CUPS, `car/${what}`), far = (what: PanelId, { p }: Grasp) => { const { at, hold } = PANELS[what], off = sub(add(at, p), hold.p); return norm(sub(off, scale(hold.n, dot(off, hold.n)))); };

  it('are as many as at the best place, the nearest to that first, and not at it', () => {
    for (const what of ['door-front-left', 'bonnet', 'windscreen', 'roof'] as PanelId[]) {
      const [best] = graspsOf(CUPS, what), all = others(what), holds = ({ p, n, side, deep }: Grasp) => CUPS.cups!.filter(([x, z], i) => Math.abs(outside(add(add(PANELS[what].at, p), add(add(scale(side, x), scale(cross(n, side), z)), scale(n, -deep[i]))))) < 5e-3).length, off = all.map((way) => far(what, way));
      expect(all.length, what).toBeGreaterThan(4);
      expect(Math.min(...off), what).toBeGreaterThan(0.05);
      expect(off.every((d, i) => !i || d > off[i - 1] - 0.03), what).toBe(true);
      expect(all.every((way) => holds(way) >= holds(best)), what).toBe(true);
    }
  });

  it('are not the same ones with the tool turned by half', () => {
    const all = others('bonnet');
    for (const [i, { p, side }] of all.entries()) expect(all.slice(i + 1).some((way) => norm(sub(way.p, p)) < 0.01 && dot(way.side, side) < -0.9)).toBe(false);
  });

  it('lie flat on the sheet there, though a bumper bends away', () => {
    let most = 0;
    for (const what of ['bumper-front', 'bumper-rear', 'bonnet', 'door-front-left'] as PanelId[]) for (const { p, n, side, deep } of others(what)) {
      expect([norm(n), norm(side), dot(n, side)]).toEqual([1, 1, 0].map((v) => expect.closeTo(v, 9)));
      const held = CUPS.cups!.flatMap(([x, z], i): [number, number, number][] => (Math.abs(deep[i] - 0.22 * CUPS.gives!) < 1e-9 ? [] : [[x, z, deep[i]]])), [up, down] = [1, -1].map((s) => held.filter(([, z]) => Math.sign(z) === s).map(([, , d]) => d));
      // Of a row above and one below it none is nearer all along.
      if (up.length === 3 && down.length === 3) expect(Math.abs(up.reduce((a, b) => a + b) - down.reduce((a, b) => a + b)) / 3, what).toBeLessThan(2e-3);
      for (const [x, z, d] of held) expect(Math.abs(outside(add(add(PANELS[what].at, p), add(add(scale(side, x), scale(cross(n, side), z)), scale(n, -d)))))).toBeLessThan(5e-3);
      most = Math.max(most, Math.acos(Math.min(1, dot(n, PANELS[what].hold.n))));
    }
    expect(most).toBeGreaterThan(0.1);
  });

  it('are none for a wheel, or where nothing holds it', () => {
    expect([elsewhereOf(JAWS, 'car/wheel-front-left'), elsewhereOf(CUPS, 'car/wheel-front-left'), elsewhereOf(JAWS, 'car/bonnet')]).toEqual([[], [], []]);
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
    const hooks = [1, -1].map((s) => s * Math.asin(BARS) - Math.PI / 2);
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
