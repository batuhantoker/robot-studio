/** Whether a stage counts parts or cars, and how things are said then. */
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { counted, inUnits, unitAt, unitOf } from '@/core/site/run/counts/units';
import type { Word } from '@/core/site/run/counts/verdict';
import type { Item } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

const CARS = chain({ x: 0, y: 0, yaw: 0 }, ['carsin-1'], ['carline-1'], ['carsout-1']), PARTS = chain({ x: 0, y: 20, yaw: 0 }, ['infeed-1'], ['belt-1'], ['outfeed-1']);
const POST = chain({ x: 0, y: 30, yaw: 0 }, ['infeed-2', { what: 'parcel' }], ['belt-2'], ['outfeed-2']);
const on = (...items: Item[]) => layout(site(...items));

describe('a stage', () => {
  it('counts cars where nothing else goes out', () => {
    expect([on(...CARS), on(...CARS.slice(0, 2)), on(...CARS, item('bench-1', 0, 9)), on(...CARS, ...PARTS.slice(0, 2))].map(unitOf)).toEqual(['car', 'car', 'car', 'car']);
  });

  it('counts parts wherever some do', () => {
    expect([on(), on(...PARTS), on(...POST, ...PARTS), on(...CARS, ...PARTS), on(...CARS, item('holder-1', 0, 9)), on(item('bench-1'))].map(unitOf)).toEqual(['part', 'part', 'part', 'part', 'part', 'part']);
  });

  it('counts parcels where nothing else comes in, on a belt or on what somebody takes them from', () => {
    const pallet = item('pallet-1', 0, 9, 0, { load: 'parcel' }), rack = item('rack-1', 9, 9), takes = (from: string) => item('carrier-1', 0, 7, 0, { from, to: 'belt-1' }), robot = (from: string) => ({ key: 'main', at: { x: 0, y: 5, yaw: 0 }, set: { from, to: 'belt-1' } });
    expect([on(...POST), on(...POST, rack), on(rack, pallet, takes('pallet-1')), layout({ ...site(rack, pallet), robots: [robot('pallet-1')] })].map(unitOf)).toEqual(['parcel', 'parcel', 'parcel', 'parcel']);
    expect([on(rack, pallet), on(rack, pallet, takes('rack-1')), layout({ ...site(...POST, rack), robots: [robot('rack-1')] })].map(unitOf)).toEqual(['part', 'part', 'part']);
  });
});

it('says of each thing and robot what it counts', () => {
  const set = { from: 'hangers-1', on: 'carline-1' }, there = layout({ ...site(...CARS, ...PARTS, item('hangers-1', 0, 9)), robots: [{ key: 'main', at: { x: 0, y: 5, yaw: 0 }, set }, { key: 'r2', at: { x: 0, y: 15, yaw: 0 } }] });
  expect(['carsin-1', 'carline-1', 'main', 'hangers-1', 'belt-1', 'r2', 'gone'].map((id) => unitAt(there, id))).toEqual(['car', 'car', 'car', 'panel', 'part', 'part', 'part']);
  expect([counted(1, 'car'), counted(0, 'part'), counted(20, 'panel')]).toEqual(['1 car', '0 parts', '20 panels']);
  expect(['belt-2', 'outfeed-2'].map((id) => unitAt(on(...POST), id))).toEqual(['parcel', 'parcel']);
});

describe('what is said of parts', () => {
  const WORDS: Word[] = ['Parts wait for ', { thing: 'carline-1' }, ': 97 s a part. Put ', { name: 'Parts in' }, ' at the start of a belt.'];

  it('is said of cars where they are counted', () => {
    expect(inUnits(on(...CARS), WORDS)).toEqual(['Cars wait for ', { thing: 'carline-1' }, ': 97 s a car. Put ', { name: 'Cars in' }, ' at the start of their line.']);
    expect(inUnits(on(...CARS), [{ thing: 'main' }, ' can’t reach the apartment.'])).toEqual([{ thing: 'main' }, ' can’t reach the apartment.']);
  });

  it('is said of parcels where these are counted, but for the names of where they come from and go to', () => {
    expect(inUnits(on(...POST), WORDS)).toEqual(['Parcels wait for ', { thing: 'carline-1' }, ': 97 s a parcel. Put ', { name: 'Parts in' }, ' at the start of a belt.']);
    expect(inUnits(on(...POST), ['More parts come in than go out. Put Parts out there.'])).toEqual(['More parcels come in than go out. Put Parts out there.']);
  });

  it('stays as it is where parts are counted, or a belt is meant', () => {
    expect(inUnits(on(...CARS, ...PARTS), WORDS)).toEqual(WORDS);
    const free: Word[] = ['Put Parts out at the free end of ', { thing: 'belt-1' }, '.'];
    expect(inUnits(on(...CARS, ...PARTS.slice(0, 2)), free)).toEqual(free);
  });
});
