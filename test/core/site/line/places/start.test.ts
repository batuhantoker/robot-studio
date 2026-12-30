/** The cars that are on the line when a stage starts. */
import { describe, expect, it } from 'vitest';
import { startsAs } from '@/core/site/line/places/start';
import { CAR } from '@/core/site/products/car/car';
import { colourOf } from '@/core/site/products/steps';
import { Plant } from '@/core/site/run/plant';
import { chain, site } from '../../../../support/site/made';

describe('cars at the start', () => {
  it('have another colour at every place', () => {
    const cars = { first: 'painted' }, line = chain({ x: 0, y: 0, yaw: 0 }, ['station-1', cars], ['tunnel-2', { ...cars, type: 'oven' }], ['station-3', cars], ['station-4', cars], ['tunnel-5', cars], ['station-6', cars]);
    const plant = new Plant(site(...line)), seen = [...plant.goods.values()].map((g) => colourOf(g.done));
    expect(new Set(seen)).toEqual(new Set(CAR.colours));
  });

  it('have no colour before they are painted', () => {
    expect(startsAs(CAR, 'primed')).toContain('primed');
    expect(colourOf(startsAs(CAR, 'primed'))).toBeNull();
  });
});
