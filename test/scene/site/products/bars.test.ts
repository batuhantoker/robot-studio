/** What robots take a panel for, against that panel as it is drawn: all of it is in there, and not much else, whatever size the car is. */
import { describe, expect, it } from 'vitest';
import { between } from '@/core/math/linear/segment';
import type { Vec3 } from '@/core/math/linear/vec';
import { knows, productOf, whatOf } from '@/core/site/products/all';
import { barsOf } from '@/core/site/products/bars';
import { CAR } from '@/core/site/products/car/car';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import type { Product } from '@/core/site/products/product';
import { drawPart } from '@/scene/site/products/draw';
import { Sheets } from '../../../support/site/sheets';

const LARGE: OwnData = { like: 'car', size: [5.2, 2, 1.9] }, SMALL: OwnData = { like: 'car', size: [3.6, 1.7, 1.35] };
const own = (data: OwnData): Product => { knows({ [idOf(LARGE)]: LARGE, [idOf(SMALL)]: SMALL }); return productOf(idOf(data)); };

/** How far the middle of a bar is from the sheet at the most (m), by the size of the car; doors and tailgate are open where their window goes. */
const FAR = {
  windscreen: [0.16, 0.3, 0.15], 'window-rear': [0.13, 0.17, 0.13], 'windows-left': [0.14, 0.21, 0.14], 'door-front-left': [0.16, 0.21, 0.16], 'door-rear-left': [0.23, 0.21, 0.2],
  bonnet: [0.14, 0.27, 0.15], tailgate: [0.25, 0.32, 0.26], 'bumper-front': [0.21, 0.25, 0.2], 'bumper-rear': [0.23, 0.34, 0.19],
};

describe.each([['car', CAR, 0], ['larger car', own(LARGE), 1], ['smaller car', own(SMALL), 2]] as const)('the bars for the panels of a %s', (_, product, k) => {
  it('have all in them that is drawn, but for a little at the corners', () => {
    for (const part of product.pieces.filter((name) => name !== 'floor' && product.parts[name].by !== 'bolts')) {
      const { all } = barsOf(whatOf(product, part)), corners = new Sheets(drawPart(whatOf(product, part))).tris.flatMap(({ a, b, c }) => [a, b, c].map((v) => v.toArray() as Vec3));
      const off = Math.max(...corners.filter((_p, i) => i % 7 === 0).map((p) => Math.min(...all.map(({ from, to, wide }) => between(p, p, from, to) - wide))));
      expect(off, part).toBeLessThan(0.11);
    }
  });

  it.each(Object.entries(FAR))('stay by the sheet of the %s', (part, far) => {
    const { all } = barsOf(whatOf(product, part)), drawn = new Sheets(drawPart(whatOf(product, part)));
    expect(Math.max(...all.flatMap(({ from, to }) => [from, to]).map((p) => drawn.from(p, 1)))).toBeLessThan(far[k]);
  });
});
