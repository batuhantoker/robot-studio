/** Robots that paint cars: stroke by stroke, each in the colour that its place gives it. */
import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import type { Good } from '@/core/site/goods';
import { PAINT as CRAFT, strokes } from '@/core/site/line/crafts/paint';
import type { PlaceMemory } from '@/core/site/line/places/place';
import { colourOf } from '@/core/site/products/car/steps';
import type { Sprayer } from '@/core/site/robots/line/seams/sprayer';
import { Plant } from '@/core/site/run/plant';
import type { Settings, Site } from '@/core/site/types';
import { runs, staffed } from '../../../../../support/site/arms';
import { PAINT } from '../../../../../support/site/holder';
import { chain, site } from '../../../../../support/site/made';

const items = (set: Settings = {}) => chain({ x: -12, y: 0, yaw: 0 }, ['carsin-1', { what: 'primed' }], ['carline-1', { stops: '2', apart: 2, ...set }], ['carsout-1', {}]), X = items().find((i) => i.id === 'carline-1')!.at.x;
const beside = (side: number) => ({ x: X - 0.2, y: 2.5 * side, yaw: (-side * Math.PI) / 2 }), on = { on: 'carline-1' };
const line = (set: Settings, ...sides: number[]): Plant => staffed(items(set), ...sides.map((side) => ({ at: beside(side), set: on, arm: { big: true, covers: PAINT, up: 0.8 } })));

const robot = (plant: Plant, key = 'main') => plant.team.worker(key) as Sprayer;
const place = (plant: Plant) => plant.memory('carline-1') as PlaceMemory;
const car = (plant: Plant): Good | undefined => plant.goods.get(place(plant).rides.at(-1)?.good ?? '');
/** The colours of the cars that have gone on from there, the first one first. */
function painted(plant: Plant, seconds: number): (string | null)[] {
  const all = new Map<string, string | null>();
  runs(plant, seconds, () => { for (const [id, { done }] of plant.goods) if (colourOf(done)) all.set(id, colourOf(done)); });
  return [...all.values()];
}

describe('two robots that paint', () => {
  it('do every stroke with the gun on for all of it, and the place gives one colour after the other', () => {
    const plant = line({}, 1, -1), one = robot(plant), had = new Map<number, number>();
    let before = 0, isOn = 0;
    runs(plant, 60, () => {
      const so = car(plant)?.begun?.strokes ?? [];
      strokes().forEach(({ seam }, i) => {
        if (!seam.endsWith('left')) return;
        const by = (so[i] ?? 0) - (had.get(i) ?? 0);
        // Only what is being sprayed goes on, and never by a leap.
        if (by) expect([one.runs || so[i] === 1, by * strokes()[i].long < 0.03]).toEqual([true, true]);
        had.set(i, so[i] ?? 0);
      });
      if (one.runs) isOn++;
      before = so.reduce((a, b) => a + b, 0);
    });
    expect(before).toBeGreaterThan(20);
    expect(isOn / 60).toBeGreaterThan(20);
    expect(['main', 'r2'].map((key) => robot(plant, key).gets)).toEqual(Array(2).fill({ all: 26, some: 26 }));
    const colours = painted(plant, 200);
    expect(colours.length).toBeGreaterThan(1);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it('paint all in one colour where the place says so', () => {
    expect(new Set(painted(line({ colour: 'red' }, 1, -1), 230))).toEqual(new Set(['red']));
  });

  it('wait for each other over the middle of the roof', () => {
    const plant = line({}, 1, -1);
    let near = Infinity;
    runs(plant, 110, () => {
      const [a, b] = ['main', 'r2'].map((key) => { const { arm, q } = robot(plant, key); return arm.bars(q); });
      for (const { from, to } of a) for (const other of b) for (const u of [0, 0.5, 1]) for (const v of [0, 0.5, 1]) near = Math.min(near, Math.hypot(...from.map((p, k) => p + u * (to[k] - p) - other.from[k] - v * (other.to[k] - other.from[k]))));
    });
    expect(near).toBeGreaterThan(0.2);
  });
});

describe('one alone', () => {
  it('leaves what it doesn’t get to as it was, and the car goes on like that', () => {
    const plant = line({}, 1);
    let left: Good | undefined;
    runs(plant, 220, () => { const [first] = plant.goods.values(); if (first && place(plant).rides.every((r) => r.good !== first.id)) left ??= first.begun ? first : undefined; });
    const { all, some } = robot(plant).gets!, share = left!.begun!.strokes!.filter((s) => s === 1).length;
    expect([all, share]).toEqual([52, some]);
    expect(share).toBeLessThan(52);
    expect(colourOf(left!.done)).toBeNull();
  });

  it('stops spraying while it is steered, and does that stroke again', () => {
    const plant = line({}, 1), one = robot(plant), so = () => car(plant)?.begun?.strokes ?? [];
    for (let i = 0; i < 60 * 40 && !so().some((s) => s > 0.4 && s < 1); i++) plant.advance(1 / 60);
    const i = so().findIndex((s) => s > 0.4 && s < 1), was = so()[i];
    plant.team.leads('main', one.q);
    runs(plant, 5);
    expect([one.runs, so()[i]]).toEqual([false, was]);
    plant.team.leads('main', null);
    for (let k = 0; k < 60 * 30 && so()[i] < 1; k++) plant.advance(1 / 60);
    expect(so()[i]).toBe(1);
  });

  it('goes as fast as it is told to', () => {
    const takes = (speed: number): number => {
      const plant = line({}, 1);
      plant.refit(adjusted(plant.layout, 'main', { speed }));
      for (let i = 0; i < 60 * 90; i++) {
        plant.advance(1 / 60);
        if ((car(plant)?.begun?.strokes ?? []).filter((s) => s === 1).length === 6) return plant.time;
      }
      return Infinity;
    };
    expect(takes(50) - takes(150)).toBeGreaterThan(5);
  });
});

it('has somebody who stands in for it take about as long', () => {
  const robots = [1, -1].map((side, k) => ({ key: k ? 'r2' : 'main', at: beside(side), set: on })), plant = new Plant({ ...site(...items()), robots } as Site);
  plant.team.wears = () => PAINT;
  let n = 0;
  plant.team.standsIn(() => { for (let i = 0; i < 30 * 200; i++) { plant.advance(1 / 30); n = plant.tally.of('main').parts; } });
  const real = line({}, 1, -1);
  runs(real, 200);
  expect(n).toBe(real.tally.of('main').parts);
  expect(CRAFT.does).toBe('paint');
});
