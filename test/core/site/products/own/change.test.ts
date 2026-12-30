/** Another size and another name for a product, and back to how it came. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { productOf } from '@/core/site/products/all';
import { rangeOf, renamed, resized } from '@/core/site/products/own/change';
import type { OwnData } from '@/core/site/products/own/data';
import { CABINET } from '@/core/site/products/ready/cabinet';

const size = (data: OwnData, to: Vec3) => resized(data, to, productOf), name = (data: OwnData, to: string) => renamed(data, to, productOf);

describe('another size', () => {
  it('is kept to the millimetre, as far as it can be had', () => {
    expect(size({ like: 'car', name: 'SUV' }, [4.50004, 1.95, 1.65])).toEqual({ like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] });
    expect(size({ like: 'car' }, [9, 1, 1.3])).toEqual({ like: 'car', size: [5.9, 1.3, 1.3] });
    const { parts } = CABINET, own = { name: 'Rack', parts };
    expect(rangeOf(own, productOf).map((v) => v.map((n) => +n.toFixed(2)))).toEqual([[0.35, 0.3, 0.75], [2, 1.55, 2.4]]);
    expect(size(own, [1, 0.636, 9])).toEqual({ ...own, size: [1, 0.636, 2.4] });
  });

  it('isn’t mentioned where it is the one it comes with', () => {
    expect(size({ like: 'car', size: [4.5, 1.8, 1.3] }, [4, 1.8, 1.3])).toEqual({ like: 'car' });
    expect('size' in size({ ...CABINET, size: [1, 1, 1] }, [0.8, 0.636, 1.8])).toBe(false);
  });
});

describe('another name', () => {
  it('is what one and several of them are called by from then on', () => {
    expect(name({ like: 'car', size: [4.5, 1.8, 1.3], one: 'cab', many: 'cabs' }, 'Taxi')).toEqual({ like: 'car', size: [4.5, 1.8, 1.3], name: 'Taxi' });
    expect(name({ ...CABINET }, 'Rack')).toEqual({ ...CABINET, name: 'Rack', one: undefined, many: undefined });
  });

  it('is that of the ready-made one again when it is left out', () => {
    for (const to of ['', 'Car']) expect(name({ like: 'car', name: 'Taxi', colors: ['red'] }, to)).toEqual({ like: 'car', colors: ['red'] });
    // One of the stage's own has to have one.
    expect(name(CABINET, '')).toBe(CABINET);
  });
});
