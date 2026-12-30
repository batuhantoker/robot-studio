/** Where a gripper's cups hold the panels of a car, against those panels as they are drawn, whatever size the car is. */
import { describe, expect, it } from 'vitest';
import { type Vec3, add, cross, scale } from '@/core/math/linear/vec';
import { knows, productOf, whatOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { elsewhereOf, graspsOf } from '@/core/site/robots/line/fit/grasps';
import { drawPart } from '@/scene/site/products/draw';
import { CUPS } from '../../../support/site/car/big';
import { Sheets } from '../../../support/site/sheets';

const LARGE: OwnData = { like: 'car', size: [5.2, 2, 1.9] }, SMALL: OwnData = { like: 'car', size: [3.6, 1.7, 1.35] }, TINY: OwnData = { like: 'car', size: [3.3, 1.65, 1.4] }, ALL = [LARGE, SMALL, TINY];
const own = (data: OwnData) => { knows(Object.fromEntries(ALL.map((d) => [idOf(d), d]))); return productOf(idOf(data)); };
/** What goes on once the body is welded; wheels are taken with jaws. */
const HELD = CAR.pieces.filter((part) => CAR.parts[part].after.includes('welded') && CAR.parts[part].by !== 'bolts');

/** Places round the rim of a cup, a little in from it. */
const RIM = Array.from({ length: 8 }, (_, i) => [0.8 * Math.cos((i * Math.PI) / 4), 0.8 * Math.sin((i * Math.PI) / 4)]);

describe.each([['car', CAR], ['larger car', own(LARGE)], ['smaller car', own(SMALL)], ['tiny car', own(TINY)]] as const)('the cups on a %s', (_, product) => {
  it.each(HELD)('that hold the %s have sheet under all of their rim, and are four at the least, also elsewhere on it', (part) => {
    const what = whatOf(product, part), drawn = new Sheets(drawPart(what)), best = graspsOf(CUPS, what), ways = [...best, ...elsewhereOf(CUPS, what)];
    expect(best.length).toBeGreaterThan(0);
    for (const { p, n, side, deep } of ways) {
      const at = (x: number, z: number, d: number): Vec3 => add(add(p, add(scale(side, x), scale(cross(n, side), z))), scale(n, -d));
      const isOn = CUPS.cups!.map(([x, z, r], i) => RIM.every(([a, b]) => drawn.from(at(x + r * a, z + r * b, deep[i]), 0.1) < 0.035));
      expect(isOn.filter(Boolean).length).toBeGreaterThanOrEqual(4);
      // The others stand out as far as they do when nothing is there.
      isOn.forEach((is, i) => is || expect(deep[i], `${part}, cup ${i}`).toBeCloseTo(0.22 * CUPS.gives!, 9));
    }
  });
});
