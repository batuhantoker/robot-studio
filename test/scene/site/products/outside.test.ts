/** How far off a unit robots take themselves to be, against that unit as it is drawn, whatever size it is. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { knows, productOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import type { Product } from '@/core/site/products/product';
import { upTo } from '@/core/site/products/steps';
import { drawWhole } from '@/scene/site/products/draw';
import { Sheets } from '../../../support/site/sheets';

const LARGE: OwnData = { like: 'car', size: [5.2, 2, 1.9] }, SMALL: OwnData = { like: 'car', size: [3.3, 1.65, 1.4] };
const own = (data: OwnData): Product => { knows({ [idOf(LARGE)]: LARGE, [idOf(SMALL)]: SMALL }); return productOf(idOf(data)); };

/** Places all round it, as near as arms come to its sides, its ends and its roof. */
function around({ box: [lo, hi] }: Product): Vec3[] {
  const along = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95], up = [0.15, 0.4, 0.65, 0.9], at = (k: 0 | 1 | 2, u: number) => lo[k] + u * (hi[k] - lo[k]);
  return [0.15, 0.35].flatMap((off) => [
    ...along.flatMap((u) => up.map((v): Vec3 => [at(0, u), hi[1] + off, at(2, v)])),
    ...along.flatMap((u) => [0.5, 0.75].map((v): Vec3 => [at(0, u), at(1, v), hi[2] + off])),
    ...up.flatMap((v) => [0.5, 0.75].flatMap((u): Vec3[] => [[hi[0] + off, at(1, u), at(2, v)], [lo[0] - off, at(1, u), at(2, v)]])),
  ]);
}

describe.each([['car', CAR], ['larger car', own(LARGE)], ['smaller car', own(SMALL)]] as const)('round a %s', (_, product) => {
  const drawn = new Sheets(drawWhole(product, upTo(product, 'tailgate'))), all = around(product).map((p) => ({ p, is: drawn.from(p, 2), said: product.off(p) }));

  it('nothing counts as further off than it is, but for a little', () => {
    expect(Math.max(...all.map(({ is, said }) => said - is))).toBeLessThan(0.05);
  });

  it('nor as nearer, but for where nothing is drawn', () => {
    expect(all.map(({ is, said }) => is - said).sort((a, b) => a - b)[Math.floor(0.8 * all.length)]).toBeLessThan(0.05);
  });
});
