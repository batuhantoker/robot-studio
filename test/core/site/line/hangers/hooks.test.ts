/** The two hooks that a panel stands in: they are where it has an edge, and a cup before one of them is told. */
import { describe, expect, it } from 'vitest';
import { applyTransform, invert } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { HOOK, hooksOf, isAtHook } from '@/core/site/line/hangers/hooks';
import { broughtBy } from '@/core/site/line/hangers/sets';
import { hungAs } from '@/core/site/line/hangers/track';
import { nameIn, partOf, productIn, products } from '@/core/site/products/all';
import { frameOf } from '@/core/site/robots/moves/held';

/** All that conveyors bring but wheels, which lie on bars. */
const PARTS = [...new Set(products().flatMap((product) => Object.keys(product.sets).flatMap((brings) => broughtBy({ product: product.id, brings }))))].filter((what) => partOf(what).by !== 'bolts');
/** Whether there is any sheet in a panel at a place along its hanger, so high. */
function isSheet(what: string, y: number, z: number): boolean {
  const { at, in: inner, out } = hungAs(what), own = invert(frameOf(at)), product = productIn(what);
  return Array.from({ length: 200 }, (_, i) => -inner + ((out + inner) * i) / 199).some((x) => product.fills(nameIn(what), applyTransform(own, [x, y, z]), 0.004));
}

describe('the hooks of a hanger', () => {
  it.each(PARTS)('are one ahead and one behind on a %s, and it has its edge there', (what) => {
    const { front, back, low } = hungAs(what), middle = (back - front) / 2, [first, last] = hooksOf(what);
    expect(first.y).toBeLessThan(middle);
    expect(last.y).toBeGreaterThan(middle);
    for (const { y, low: edge } of hooksOf(what)) {
      expect([y > -front, y < back]).toEqual([true, true]);
      expect(edge - low).toBeGreaterThan(-1e-9);
      expect(edge - low).toBeLessThan(0.06);
      expect([isSheet(what, y, edge + 0.004), isSheet(what, y, edge - 0.012)]).toEqual([true, false]);
    }
  });

  it('are further in where a rear door is cut out for the wheel', () => {
    const [door, front] = ['car/door-rear-left', 'car/door-front-left'].map((what) => { const { front: ahead, back } = hungAs(what), [first, last] = hooksOf(what); return { first: -first.y / ahead, last: last.y / back }; });
    expect(door.last).toBeLessThan(front.last - 0.1);
  });

  it('are found once for each panel', () => {
    expect(hooksOf('car/bonnet')).toBe(hooksOf('car/bonnet'));
  });
});

describe('a cup', () => {
  const what = 'car/door-front-left', R = 0.05, own = invert(frameOf(hungAs(what).at)), [{ y, low }] = hooksOf(what), is = (dy: number, dz: number) => isAtHook(what, applyTransform(own, [hungAs(what).out, y + dy, low + dz] as Vec3), R);

  it('is at a hook before its lip, and not beside it or above it', () => {
    expect([is(0, 0.03), is(0, HOOK.lip + R - 0.005), is(HOOK.wide / 2 + R - 0.005, 0.03), is(-HOOK.wide / 2 - R + 0.005, 0.03)]).toEqual([true, true, true, true]);
    expect([is(0, HOOK.lip + R + 0.02), is(HOOK.wide / 2 + R + 0.02, 0.03), is(-HOOK.wide / 2 - R - 0.02, 0.03)]).toEqual([false, false, false]);
  });

  it('is at none of them where the door is best held', () => {
    const { hold: { p }, at } = partOf(what);
    expect(isAtHook(what, [p[0] - at[0], p[1] - at[1], p[2] - at[2]], R)).toBe(false);
  });
});
