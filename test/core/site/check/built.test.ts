/** What a stage says when its lines don't fit what is built on them. */
import { describe, expect, it } from 'vitest';
import type { Settings, Site } from '@/core/site/types';
import { pressed, wrongs } from '../../../support/site/checks';
import { chain, item, site } from '../../../support/site/made';

const start = { x: 0, y: 0, yaw: 0 }, line = (first: Settings, then: Settings) => chain(start, ['linestart-1', first], ['station-1', then], ['lineend-1', then]);

describe('two parts of a line for different products', () => {
  const s = site(...line({}, { product: 'cabinet' }));

  it('are told, and made for what comes', () => {
    expect(wrongs(s)).toEqual(['Line start sends cars, but Station is made for cabinets. [Build cars there too]']);
    const now = pressed(s)!;
    expect([wrongs(now), now.items.map((i) => i.set)]).toEqual([[], [{}, {}, {}]]);
  });

  it('are fine when they are for the same', () => {
    expect(wrongs(site(...line({ product: 'cabinet' }, { product: 'cabinet' })))).toEqual([]);
  });
});

it('a conveyor that brings parts of something else is told, and brings the right ones', () => {
  const s = (product: string): Site => ({ ...site(...line({}, {}), item('hangers-1', 9, 8, 0, { product })), robots: [{ key: 'main', at: { x: 9, y: 4, yaw: 0 }, set: { on: 'station-1', from: 'hangers-1' } }] });
  expect(wrongs(s('car'))).toEqual([]);
  expect(wrongs(s('cabinet'))).toEqual(['Overhead conveyor brings parts of a cabinet, but cars stop at Station. [Bring parts of a car]']);
  expect(pressed(s('cabinet'))!.items.at(-1)!.set).toEqual({});
});

describe('a place that is too short for what is built', () => {
  const of = (id: string, length: number, set: Settings = {}) => wrongs(site(item(id, 0, 0, 0, { length, ...set }))), says = (name: string, one: string, least: string) => `${name} is too short for ${one}. It takes ${least} m. [Make it longer]`;

  it('is told, and is made as long as it takes', () => {
    expect([of('station-1', 4.6), of('station-1', 4.7), of('station-1', 2.1, { product: 'cabinet' })]).toEqual([[says('Station', 'a car', '4.7')], [], []]);
    expect(pressed(site(item('station-1', 0, 0, 0, { length: 3 })))!.items[0].set).toEqual({ length: 4.7 });
  });

  it('is longer with doors that have to shut', () => {
    expect([of('tunnel-1', 5.4), of('tunnel-1', 5.5), of('tunnel-1', 5, { type: 'light' }), of('lineend-1', 5.4)]).toEqual([[says('Tunnel', 'a car', '5.5')], [], [], [says('Line end', 'a car', '5.5')]]);
  });
});
