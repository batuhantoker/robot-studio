/** What is said of better places at a line: where they are, and what they cost. */
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import type { Found } from '@/core/site/robots/spot/line/station';
import { told, toldAll } from '@/core/site/robots/spot/line/told';
import type { Settings } from '@/core/site/types';
import { chain, site } from '../../../../../support/site/made';

const SUV: OwnData = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] }, product = idOf(SUV), NAMES: Record<string, string> = { 'station-1': 'Welding', 'station-2': 'Painting', 'station-3': 'Glass' };
const line = (sets: Settings[] = [{}, {}, {}]) => layout({ products: { [product]: SUV }, ...site(...chain({ x: 0, y: 0, yaw: 0 }, ...sets.map((set, i): [string, Settings] => [`station-${i + 1}`, { product, ...set }])).map((i) => ({ ...i, name: NAMES[i.id] }))) });
const found = (n: number, set: Settings = {}): Found => ({ on: `station-${n}`, set, robots: {}, had: 0.8, gets: 1 });

describe('what has come of looking for better places', () => {
  it('is said of the places where something is better, by their names as long as they are few', () => {
    expect(told(line(), [found(1)], true)).toBe('All of an SUV gets done on Welding now.');
    expect(told(line(), [found(1), found(3)], false)).toBe('More of an SUV gets done on Welding and Glass now.');
    expect(told(line(), [found(1), found(2), found(3)], true)).toBe('All of an SUV gets done at 3 places now.');
    expect([toldAll(line(), ['station-2']), toldAll(line(), ['station-1', 'station-2', 'station-3'])]).toEqual(['All of an SUV gets done on Painting already.', 'All of an SUV gets done at 3 places already.']);
  });

  it('says what it costs: a second stop, or room for a longer place', () => {
    expect(told(line(), [found(1, { stops: '2', apart: 2 }), found(3, { length: 7 })], true)).toBe('All of an SUV gets done on Welding and Glass now. Each one stops twice on Welding and Glass is 1 m longer.');
    expect(told(line([{ length: 6.5 }, {}, {}]), [found(1, { length: 8 })], true)).toBe('All of an SUV gets done on Welding now. Welding is 1.5 m longer.');
  });

  it('has nothing to say of two stops that are further apart, as that costs nothing', () => {
    expect(told(line([{}, { stops: '2' }, {}]), [found(2, { stops: '2', apart: 2.5 })], true)).toBe('All of an SUV gets done on Painting now.');
  });

  it('names no product where several are built', () => {
    expect(told(line([{}, { product: 'cabinet' }, {}]), [found(1), found(2)], false)).toBe('More of each one gets done on Welding and Painting now.');
  });
});
