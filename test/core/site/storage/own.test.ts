/** Loose goods of a stage's own on what holds goods. */
import { describe, expect, it } from 'vitest';
import type { LooseData } from '@/core/site/loose/data';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, ownGood, site } from '../../../support/site/made';
import { down, fill, layerOf, meet, up } from './handling';

const of = (id: string, set: Settings) => new Plant(site(item(id, 3, 1, 0.4, set)));
const CRATE = ownGood({ like: 'tote', name: 'Crate', size: [0.4, 0.3, 0.2], mass: 5 }), CASE = ownGood({ like: 'carton', name: 'Case', size: [0.5, 0.3, 0.25] });
const CAN = ownGood({ like: 'bar', name: 'Can', size: [0.08, 0.08, 0.12] }), POST = ownGood({ like: 'parcel', name: 'Bag' }), FLAT = ownGood({ like: 'parcel', name: 'Book', size: [0.35, 0.25, 0.05] });

describe('a pallet with goods of the stage’s own', () => {
  it('has as many layers of them as it is set to, as far as they fit under its height', () => {
    const says = (load: string, layers: number) => of('pallet-1', { load, layers }).says('pallet-1')!.text;
    expect([says(CRATE, 3), says(CRATE, 30), says(CASE, 1), says(CAN, 9), says(FLAT, 2)]).toEqual(['24 crates', '56 crates, full', '6 cases', '54 cans, full', '20 books']);
  });

  it.each([['crates', CRATE], ['cases', CASE], ['books', FLAT]])('is taken down and built up again with %s, a layer at a time', (_, load) => {
    const plant = of('pallet-1', { load, layers: 4 }), was = plant.on('pallet-1').length;
    expect(meet(plant, 'pallet-1')).toEqual([]);
    const gone = down(plant, 'pallet-1'), layers = gone.map(layerOf);
    expect(layers).toEqual([...layers].sort((a, b) => b - a));
    up(plant, 'pallet-1', gone);
    expect(plant.on('pallet-1')).toHaveLength(was);
  });

  it('is filled with them where it begins empty', () => {
    expect([CRATE, CASE, CAN].map((what) => fill(of('pallet-1', { load: 'none' }), 'pallet-1', what).length)).toEqual([56, 36, 54]);
  });

  it('has them taped shut where they have flaps', () => {
    const done = (load: string) => new Set(of('pallet-1', { load }).on('pallet-1').map((g) => g.done.join()));
    expect([done(CASE), done(CRATE)]).toEqual([new Set(['sealed']), new Set([''])]);
  });

  it('has parcels of different heights in columns where nobody says how large they are', () => {
    const heights = new Set(of('pallet-1', { load: POST, layers: 3 }).on('pallet-1').map((g) => g.size[2]));
    expect(heights.size).toBeGreaterThan(1);
    // Of heavier ones each is as much heavier.
    const [usual, twice] = ['parcel', ownGood({ like: 'parcel', name: 'Books', mass: 8 })].map((load) => of('pallet-1', { load, layers: 3, parcels: 3 }).on('pallet-1').map((g) => g.mass));
    expect(twice).toEqual(usual.map((m) => 2 * m));
    expect(new Set(of('pallet-1', { load: FLAT, layers: 3 }).on('pallet-1').map((g) => g.size[2]))).toEqual(new Set([0.05]));
  });
});

describe('other storage', () => {
  it('has them on boards, on trays and in lanes', () => {
    const on = (id: string, set: Settings) => { const goods = of(id, set).on(id); return [goods.length > 0, goods.every((g) => g.what === (set.load ?? set.boxes))]; };
    expect([on('shelf-1', { load: CRATE }), on('shelf-1', { load: CAN }), on('trolley-1', { load: CRATE }), on('shelf-1', { type: 'flow', boxes: CRATE })]).toEqual(Array(4).fill([true, true]));
  });

  it('lets only those into lanes that are wide enough for the rollers', () => {
    expect(of('shelf-1', { type: 'flow', boxes: CAN }).on('shelf-1').every((g) => g.what === 'carton')).toBe(true);
    expect(fill(of('shelf-1', { type: 'flow', boxes: 'none' }), 'shelf-1', CAN)).toEqual([]);
  });
});

it('knows goods by what they weigh: twice the size is twice the weight, unless it is told', () => {
  const mass = (data: LooseData) => of('pallet-1', { load: ownGood(data) }).on('pallet-1')[0].mass;
  expect([mass({ like: 'tote', size: [0.6, 0.4, 0.11] }), mass({ like: 'tote', size: [0.6, 0.4, 0.11], mass: 20 })]).toEqual([3, 20]);
});
