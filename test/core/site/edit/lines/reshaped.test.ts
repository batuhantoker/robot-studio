/** Another size, name or color for what a line builds: the ready-made one stays as it is, and the stage has one of its own. */
import { describe, expect, it } from 'vitest';
import { changed } from '@/core/site/edit/change';
import { builds, dataOf, reshaped, withOwns } from '@/core/site/edit/lines/built';
import { layout } from '@/core/site/layout';
import { productOf } from '@/core/site/products/all';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { sizeOf } from '@/core/site/products/own/make';
import { LIMITS } from '@/core/site/saved';
import type { Site } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

const line = (n: number, y: number) => chain({ x: 0, y, yaw: 0 }, [`linestart-${n}`], [`station-${n}`, { first: 'welded', colour: 'red' }], [`lineend-${n}`]);
const ALL = site(...line(1, 0), ...line(2, 20)), SUV: OwnData = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] };
const shape = (s: Site, id: string, data: OwnData) => reshaped(layout(s), id, data);
const built = (s: Site) => s.items.map((i) => i.set.product ?? 'car'), three = (p: string) => [p, p, p];

describe('a line that builds something of the stage’s own', () => {
  const first = shape(ALL, 'station-1', SUV), suv = idOf(SUV);

  it('builds it all along, and other lines go on as they were', () => {
    expect([built(first), first.products]).toEqual([[...three(suv), ...three('car')], { [suv]: SUV }]);
    expect(first.items[1].set).toEqual({ first: 'welded', colour: 'red', product: suv });
    expect(sizeOf(productOf(suv))).toEqual([4.5, 1.95, 1.65]);
    expect([dataOf(first, suv), dataOf(first, 'car')]).toEqual([SUV, { like: 'car' }]);
  });

  it('changes it wherever that is built, without leaving the old one behind', () => {
    const both = builds(layout(first), 'station-2', suv), van: OwnData = { ...SUV, name: 'Van' }, next = shape(both, 'linestart-2', van);
    expect([built(both), built(next), next.products]).toEqual([[...three(suv), ...three(suv)], [...three(idOf(van)), ...three(idOf(van))], { [idOf(van)]: van }]);
    expect(next.items[1].set).toEqual({ first: 'welded', colour: 'red', product: idOf(van) });
  });

  it('builds the ready-made one again once there is nothing different about it', () => {
    const back = shape(first, 'station-1', { like: 'car' });
    expect([built(back), 'products' in back]).toEqual([[...three('car'), ...three('car')], false]);
    expect(back.items).toEqual(ALL.items);
  });

  it('stays the same stage where nothing changes, or where it can’t be', () => {
    expect([shape(first, 'station-1', SUV), shape(first, 'station-1', { like: 'car', size: [40, 2, 2] }), shape(first, 'station-1', { like: 'bike' })].map((s) => s === first)).toEqual([true, true, true]);
    expect(shape(ALL, 'station-1', { like: 'car' })).toBe(ALL);
  });
});

it('hands out its pieces anew where it is made of others from now on, on every line that builds it', () => {
  const mass = 5, tray = { size: [1, 1, 0.1], at: [0, 0, 0], mass } as const, pack = (...pieces: [string, number][]): OwnData =>
    ({ name: 'Pack', parts: { tray: { ...tray, size: [...tray.size], at: [...tray.at] }, ...Object.fromEntries(pieces.map(([k, y]) => [k, { size: [0.4, 0.4, 0.1], at: [0, y, 0.1], mass }])) } });
  const works = (n: number) => ({ key: `r${n}`, at: { x: 9, y: 20 * (n - 1) + 2, yaw: 0 }, set: { on: `station-${n}`, from: `hangers-${n}`, tool: 'panel_gripper' } });
  const base = site(...line(1, 0), ...line(2, 20), item('hangers-1', 9, 5), item('hangers-2', 9, 25)), one = pack(['cell-1', 0.25]), two = pack(['cell-1', 0.25], ['cell-2', -0.25], ['lid', 0]);
  const was = [1, 2].reduce((s, n) => shape(s, `station-${n}`, one), { ...base, robots: [works(1), works(2)] } as Site), now = shape(changed(was, 'linestart-1', { set: { what: 'cell-1' } }), 'station-1', two);
  const set = (s: Site, id: string) => { const { product: _, ...rest } = s.items.find((i) => i.id === id)!.set; return rest; };
  expect([new Set(built(was)), new Set(built(now)), Object.keys(now.products!)]).toEqual([new Set([idOf(one)]), new Set([idOf(two)]), [idOf(two)]]);
  expect([productOf(idOf(one)).sets, productOf(idOf(two)).sets].map((sets) => Object.keys(sets))).toEqual([['cell-1'], ['left', 'right', 'cell-1', 'cell-2', 'lid']]);
  expect(['hangers-1', 'hangers-2', 'station-2', 'linestart-1', 'linestart-2'].map((id) => set(now, id))).toEqual([{ brings: 'lid' }, {}, { first: 'tray', colour: 'red' }, { what: 'cell-1' }, {}]);
});

it('keeps only so many: what nothing builds goes first, the oldest before the others', () => {
  const data = (i: number): OwnData => ({ like: 'car', name: `Car ${i}` }), ids = Array.from({ length: LIMITS.products + 3 }, (_, i) => idOf(data(i)));
  let now = builds(layout(shape(ALL, 'station-1', data(0))), 'station-2', 'car');
  for (let i = 1; i < ids.length; i++) now = shape(builds(layout(now), 'station-2', 'car'), 'station-2', data(i));
  expect(Object.keys(now.products!)).toEqual([ids[0], ...ids.slice(4)]);
  expect(new Set(built(now))).toEqual(new Set([ids[0], ids.at(-1)]));
  expect(withOwns(now, {})).not.toHaveProperty('products');
  // What is about to be built stays, even where everything else is built somewhere.
  const each = ids.slice(0, LIMITS.products), full = { ...site(...each.map((product, i) => item(`station-${i + 1}`, 0, 20 * i, 0, { product })), item('station-99', 0, -20)), products: Object.fromEntries(each.map((id, i) => [id, data(i)])) };
  expect(shape(full, 'station-99', data(99)).products).toHaveProperty([idOf(data(99))]);
});
