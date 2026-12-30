import { describe, expect, it } from 'vitest';
import { newGood, typeOf, wordsOf } from '@/core/site/goods';
import { hasFlaps, isAs, isDrum, isLoose, isOne, likeOf, looseIds, looseOf } from '@/core/site/loose/all';
import type { LooseData } from '@/core/site/loose/data';
import { GOODS } from '@/core/site/loose/ready';
import { ownGood } from '../../../support/site/made';

const CRATE: LooseData = { like: 'tote', name: 'Fruit crate', size: [0.4, 0.3, 0.2], mass: 9, color: '#d9822b' };

describe('a loose good of a stage’s own', () => {
  it('has the size, the weight and the name it is given, and is like one that comes with the studio in all else', () => {
    const crate = ownGood(CRATE);
    expect(looseOf(crate)).toEqual({ id: crate, like: 'tote', label: 'Fruit crate', one: 'fruit crate', many: 'fruit crates', size: [0.4, 0.3, 0.2], mass: 9, color: '#d9822b' });
    expect(newGood(crate)).toMatchObject({ what: crate, size: [0.4, 0.3, 0.2], mass: 9 });
    expect([isLoose(crate), likeOf(crate), wordsOf(crate)]).toEqual([true, 'tote', { one: 'fruit crate', many: 'fruit crates' }]);
  });

  it('weighs as much for its size as what it is like, where nobody says how much', () => {
    const mass = (data: LooseData) => typeOf(ownGood(data)).mass;
    expect([mass({ like: 'carton', size: [0.25, 0.4, 0.3] }), mass({ like: 'carton', name: 'Case' }), mass({ like: 'bar', size: [0.03, 0.03, 0.02] })]).toEqual([3, 6, 0.11]);
    // Never more than anything loose can.
    expect(mass({ like: 'blank', size: [0.6, 0.4, 0.3] })).toBe(50);
  });

  it('is held by a magnet if what it is like is, or as it says', () => {
    expect([ownGood({ like: 'bar', name: 'Tin' }), ownGood({ like: 'bar', name: 'Bottle', steel: false }), ownGood({ like: 'blank', name: 'Steel block', steel: true })].map((what) => typeOf(what).steel)).toEqual([true, undefined, true]);
  });

  it('is a parcel that comes in different heights only as long as nobody says how large it is', () => {
    expect([ownGood({ like: 'parcel', name: 'Letter box' }), ownGood({ like: 'parcel', size: [0.3, 0.2, 0.1] }), 'parcel', 'carton'].map((what) => looseOf(what)!.varies)).toEqual([true, undefined, true, undefined]);
  });

  it('goes where the one goes that it is like as long as it is as large', () => {
    const [heavy, long] = [ownGood({ like: 'blank', name: 'Cast block', mass: 2 }), ownGood({ like: 'blank', size: [0.2, 0.05, 0.06] })];
    expect([isAs(heavy, 'blank'), isAs(long, 'blank'), isAs('blank', 'blank'), isAs(heavy, 'bar')]).toEqual([true, false, true, false]);
  });

  it('is meant by its own name and by that of what it is like', () => {
    const crate = ownGood(CRATE);
    expect([isOne(crate, crate), isOne(crate, 'tote'), isOne('tote', crate), isOne(crate, 'carton'), isOne('tote', 'tote')]).toEqual([true, true, false, false, true]);
  });

  it('has flaps or is round like the one it is like', () => {
    const [box, can] = [ownGood({ like: 'box', name: 'Shoe box' }), ownGood({ like: 'bar', name: 'Can' })];
    expect([box, can, 'carton', 'bar', 'tote'].map((what) => [hasFlaps(what), isDrum(what)])).toEqual([[true, false], [false, true], [true, false], [false, true], [false, false]]);
  });
});

it('speaks of what comes with the studio as ever', () => {
  expect(looseIds().map((what) => wordsOf(what).many)).toEqual(['cartons', 'small boxes', 'totes', 'metal blocks', 'round bars', 'parcels']);
  expect(looseIds().map((what) => typeOf(what))).toEqual(Object.values(GOODS).map((is) => expect.objectContaining(is)));
  expect([wordsOf('car'), wordsOf('car/roof')]).toEqual([{ one: 'car', many: 'cars' }, { one: 'roof', many: 'roofs' }]);
});
