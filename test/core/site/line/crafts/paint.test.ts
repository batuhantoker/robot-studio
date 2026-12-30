/** When a body can be painted, how far its paint has come, and when it has its colour. */
import { describe, expect, it } from 'vitest';
import type { Good } from '@/core/site/goods';
import { isUsed, kindOf } from '@/core/site/kinds';
import { craftOf } from '@/core/site/line/crafts/all';
import { sprayed } from '@/core/site/line/crafts/paint';
import { knows, productOf } from '@/core/site/products/all';
import { outside } from '@/core/site/products/car/body/surface';
import { CAR } from '@/core/site/products/car/car';
import type { Step } from '@/core/site/products/car/steps';
import type { ProductData } from '@/core/site/products/made/data';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { upTo } from '@/core/site/products/steps';

const PAINT = craftOf(CAR, 'paint'), { strokes } = CAR;
const car = (step: Step): Good => ({ id: 'g1', what: 'car', size: [4, 1.7, 1.4], mass: 200, done: upTo(CAR, step), on: 'station-1', by: null, at: { x: 0, y: 0, z: 0, yaw: 0 } });
const all = strokes().map((_, i) => i);

describe('painting a body', () => {
  it('goes over the same on both sides, close along the sheets', () => {
    const [left, right] = [all.slice(0, all.length / 2), all.slice(all.length / 2)];
    expect(new Set(left.map(PAINT.seam))).toEqual(new Set(['front-left', 'rear-left']));
    expect(right.map(PAINT.seam)).toEqual(left.map((i) => PAINT.seam(i).replace('left', 'right')));
    // The other way round there, so that two guns don't meet over the middle.
    const ways = (some: readonly number[]) => some.map((i) => strokes()[i].way.map(({ p: [x, y, z] }) => [x, Math.abs(y), z].join()));
    for (const half of ['front', 'rear']) expect(ways(right.filter((i) => PAINT.seam(i) === `${half}-right`)).map((w) => w.reverse()).reverse()).toEqual(ways(left.filter((i) => PAINT.seam(i) === `${half}-left`)));
    for (const { way } of strokes()) for (const { p } of way) expect(Math.abs(outside(p))).toBeLessThan(0.03);
    expect(PAINT.at).toHaveLength(all.length);
  });

  it('wants a primed one, and once only', () => {
    const wanted = (c: Good) => all.filter((i) => PAINT.wants(c, i)).length;
    expect([car('tailgate'), car('primed'), car('painted'), car('checked')].map(wanted)).toEqual([0, all.length, 0, 0]);
    // Also where a few of its welds are missing.
    expect(wanted({ ...car('primed'), done: car('primed').done.filter((step) => step !== 'welded') })).toBe(all.length);
  });

  it('goes on from how far each stroke has come, and never back', () => {
    const one = car('primed');
    sprayed(one, 2, 0.4);
    sprayed(one, 2, 0.1);
    expect([one.begun!.strokes![2], one.begun!.strokes![3], PAINT.wants(one, 2)]).toEqual([0.4, 0, true]);
    PAINT.did(one, 2);
    expect([one.begun!.strokes![2], PAINT.wants(one, 2), PAINT.wants(one, 3)]).toEqual([1, false, true]);
    expect([PAINT.has(one, 2), PAINT.has(one, 3), PAINT.has(car('painted'), 3)]).toEqual([true, false, true]);
  });

  it('is done with the last stroke, in the colour it was begun in', () => {
    const one = car('primed'), plain = car('primed');
    one.begun = { colour: 'green' };
    for (const i of all) [one, plain].forEach((c) => PAINT.did(c, i));
    expect([one.begun, one.done.at(-1), plain.done.at(-1)]).toEqual([undefined, 'painted-green', 'painted-blue']);
  });

  it('takes as long as the way is, and longer for one that goes slowly', () => {
    const long = all.reduce((a, b) => (strokes()[a].long > strokes()[b].long ? a : b));
    expect(PAINT.time(long, 1) - PAINT.time(long, 2)).toBeCloseTo(strokes()[long].long / 1.2, 9);
    expect(all.reduce((sum, i) => sum + PAINT.time(i, 1), 0) / 2).toBeLessThan(80);
  });

  it('says why cars want none of it', () => {
    expect([car('welded'), car('painted')].map((c) => PAINT.lacks(c, []))).toEqual(['Cars aren’t primed yet', 'Cars are painted already']);
    expect(PAINT.none).toBeUndefined();
  });

  it('waits for no primer where none is needed, and is nothing for what never gets any paint', () => {
    const parts = { base: { size: [1, 1, 1], at: [0, 0, 0], mass: 9 }, lid: { size: [1, 1, 0.1], at: [0, 0, 1], mass: 1 } } satisfies ProductData['parts'], welds = [{ part: 'lid', to: 'base', edges: ['left'] }] satisfies ProductData['welds'];
    const own = (name: string, steps: string[]): OwnData => ({ name, parts, ...(steps.includes('welded') && { welds }), steps }), all = [own('Crate', ['base', 'lid', 'welded', 'painted']), own('Box', ['base', 'lid'])], ids = all.map(idOf);
    knows(Object.fromEntries(all.map((data, i) => [ids[i], data])));
    const [crate, box] = ids.map((id) => craftOf(productOf(id), 'paint')), wants = (craft: typeof crate, what: string, ...done: string[]) => craft.wants({ ...car('floor'), what, done }, 0);
    expect([wants(crate, ids[0], 'base', 'lid'), wants(crate, ids[0], 'base', 'lid', 'welded'), wants(crate, ids[0], 'base', 'lid', 'welded', 'painted-red'), wants(box, ids[1], 'base', 'lid')]).toEqual([false, true, false, false]);
    expect([crate.none, box.none, crate.lacks({ ...car('floor'), done: ['base', 'lid'] }, [])]).toEqual([undefined, 'Boxes get no paint', 'Crates aren’t welded yet']);
    expect([craftOf(productOf(ids[1]), 'weld').none, craftOf(CAR, 'weld').none]).toEqual(['Boxes have nothing to weld', undefined]);
    // Nor is there a color to choose for it.
    expect(['car', ...ids].map((product) => isUsed(kindOf('station')!.fields.colour.when, { product }))).toEqual([true, true, false]);
  });
});
