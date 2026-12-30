/** The cars that are on the line when a stage starts. */
import { describe, expect, it } from 'vitest';
import { doneAs } from '@/core/site/line/places/start';
import { CAR } from '@/core/site/products/car/car';
import { COLOURS } from '@/core/site/products/colours';
import { colourOf } from '@/core/site/products/steps';
import { Plant } from '@/core/site/run/plant';
import { chain, site } from '../../../../support/site/made';

describe('cars at the start', () => {
  it('have another colour at every place', () => {
    const cars = { car: 'painted' }, line = chain({ x: 0, y: 0, yaw: 0 }, ['carline-1', cars], ['cartunnel-2', { ...cars, type: 'oven' }], ['carline-3', cars], ['carline-4', cars], ['cartunnel-5', cars], ['carline-6', cars]);
    const plant = new Plant(site(...line)), seen = [...plant.goods.values()].map((g) => colourOf(g.done));
    expect(new Set(seen)).toEqual(new Set(Object.keys(COLOURS)));
  });

  it('have no colour before they are painted', () => {
    expect(doneAs(CAR, 'primed')).toContain('primed');
    expect(colourOf(doneAs(CAR, 'primed'))).toBeNull();
  });
});
