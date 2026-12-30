/** A line while it runs, and something else is to be built on it. */
import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import type { PlaceMemory } from '@/core/site/line/places/place';
import type { Rides } from '@/core/site/line/places/rides';
import { productOf } from '@/core/site/products/all';
import { skidOf } from '@/core/site/products/ride';
import { colourOf } from '@/core/site/products/steps';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

const line = (set: Settings = {}, last: Settings = set) => site(...chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { ...set, what: 'welded' }], ['station-1', { ...set, wait: 5, first: 'painted' }], ['tunnel-1', { ...set, type: 'light', time: 5 }], ['station-2', { ...last, wait: 5 }], ['lineend-1', last]));

describe('another product', () => {
  it('takes the place of all units there, as far on and in the same color, and they go on', () => {
    const plant = new Plant(line());
    for (let i = 0; i < 40 * 60; i++) plant.advance(1 / 60);
    const seen = () => [...plant.goods.values()].map((g) => ({ at: +plant.poseOf(g).x.toFixed(2), what: g.what, long: g.size[0], colour: colourOf(g.done) })), was = seen();
    plant.refit(adjusted(plant.layout, 'station-1', { product: 'cabinet' }));
    expect(was.length).toBeGreaterThan(2);
    expect(seen()).toEqual(was.map((g) => ({ ...g, what: 'cabinet', long: skidOf(productOf('cabinet')).long })));
    expect([...plant.goods.values()].every((g) => g.mass < 300 && !g.begun)).toBe(true);
    const { went } = plant.tally;
    for (let i = 0; i < 90 * 60; i++) plant.advance(1 / 60);
    expect(plant.tally.went).toBeGreaterThan(went + 2);
  });

  it('has had what is done at a place that it only rolls on from', () => {
    const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { what: 'tailgate' }], ['tunnel-1', { time: 5 }], ['lineend-1'])));
    const last = (stop: number, product: string) => {
      while ((plant.memory('tunnel-1') as Rides).rides[0]?.stop !== stop) plant.advance(1 / 60);
      plant.refit(adjusted(plant.layout, 'tunnel-1', { product }));
      return plant.on('tunnel-1')[0].done.at(-1);
    };
    expect([last(0, 'cabinet'), last(1, 'car')]).toEqual(['welded', 'primed']);
  });

  it('never gets onto a place that is made for something else', () => {
    const plant = new Plant(line({}, { product: 'cabinet' }));
    for (let i = 0; i < 90 * 30; i++) plant.advance(1 / 30);
    expect([plant.says('tunnel-1')?.text, plant.on('station-2'), plant.tally.went]).toEqual(['Waits for room further on', [], 0]);
  });
});

it('every piece is made longer by its ends', () => {
  const ends = (id: string, set: Settings = {}) => new Plant(site(item(id, 0, 0, 0, set))).layout.items.get(id)!, long = (id: string, set?: Settings) => { const { kind, it } = ends(id, set); return kind.grips!(it).map((g) => [g.field, g.at.x]); };
  expect(['linestart-1', 'tunnel-1', 'lineend-1'].map((id) => long(id, { length: 8 }))).toEqual(Array(3).fill([['length', 4], ['length', -4]]));
  expect(long('station-1', { length: 8, stops: '2', apart: 2 })).toEqual([['length', 5], ['length', -5]]);
});

it('a longer place has its stop in its middle', () => {
  const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { length: 8 }], ['station-1', { length: 9, wait: 60 }], ['lineend-1']))), { x } = plant.layout.items.get('station-1')!.item.at;
  for (let i = 0; i < 60 * 30; i++) plant.advance(1 / 30);
  expect([x, (plant.memory('station-1') as PlaceMemory).stands, plant.on('station-1').map((g) => plant.poseOf(g).x)]).toEqual([4.5, true, [4.5]]);
});
