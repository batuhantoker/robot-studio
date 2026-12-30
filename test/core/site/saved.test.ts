import { describe, expect, it, vi } from 'vitest';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { LIMITS, readSite } from '@/core/site/saved';
import type { Site } from '@/core/site/types';

vi.mock('@/core/site/people/all', async () => ({ PEOPLE: [{ ...(await import('../../support/site/stages/walker')).walker, path: [[0, 0], [1, 0]] }] }));

const at = { x: 1, y: -2, yaw: 0.5 };

describe('a saved site', () => {
  it('comes back as it was', () => {
    const site: Site = { id: 'a1', name: 'Hall 3', items: [{ id: 'belt-4', kind: 'belt', at, set: { length: 3 }, name: 'Main line' }, { id: 'bench-1', kind: 'bench', at, set: {} }] };
    expect(readSite(JSON.parse(JSON.stringify(site)))).toEqual(site);
  });

  it('leaves out what it doesn’t know or can’t be', () => {
    const read = readSite({
      name: 7,
      items: [
        null, 'belt', { kind: 'teapot', at }, { kind: 'belt', at: { x: 'far', y: 0, yaw: 0 } }, { kind: 'belt', at: { x: 1e9, y: 0, yaw: 0 } }, { kind: 'constructor', at },
        { id: 'belt-1', kind: 'belt', at, set: { length: 1e6, speed: 'fast', extra: 1 }, path: [[0, 0], [1, 1]] },
        { id: 'belt-1', kind: 'belt', at }, { id: '<b>', kind: 'belt', at, set: [] },
      ],
    });
    expect(read).toEqual({
      id: 'stage', name: 'My stage',
      items: [{ id: 'belt-1', kind: 'belt', at, set: { length: 12 } }, { id: 'belt-2', kind: 'belt', at, set: {} }, { id: 'belt-3', kind: 'belt', at, set: {} }],
    });
  });

  it('has its robots, no more than a stage can hold, each with a key of its own', () => {
    const at = { x: 1, y: 2, yaw: 0 }, robots = [{ key: 'main', entry: 'cad:ur5e', at }, { key: 'r2', at }];
    expect(readSite({ items: [], robots })!.robots).toEqual(robots);
    expect(readSite({ items: [], robots: [...robots, { key: 'r2', at }, { key: 'belt-1', at }, { key: 'r3' }] })!.robots).toEqual(robots);
    const many = Array.from({ length: 20 }, (_, i) => ({ key: `r${i + 1}`, at }));
    expect(readSite({ items: [], robots: many })!.robots).toEqual(many.slice(0, 16));
    expect('robots' in readSite({ items: [], robots: [7, null] })!).toBe(false);
  });

  it('has what its robots do there, without what isn’t there or can’t be', () => {
    const items = [{ id: 'belt-1', kind: 'belt', at, set: {} }, { id: 'mill-1', kind: 'mill', at, set: {} }, { id: 'lathe-1', kind: 'lathe', at, set: {} }];
    const set = (v: unknown) => readSite({ items, robots: [{ key: 'main', at, set: v }] })!.robots![0].set;
    expect(set({ from: 'belt-1', at: 'mill-1', to: 'belt-1', stand: 0.4 })).toEqual({ from: 'belt-1', at: 'mill-1', to: 'belt-1', stand: 0.4 });
    expect(set({ from: 'belt-7', at: 'belt-1', to: 'lathe-1', stand: 99, extra: 1 })).toEqual({ stand: 1.2 });
    expect([set({ stand: 0, from: '' }), set(7), set(['belt-1'])]).toEqual([undefined, undefined, undefined]);
  });

  it('has the tool of a robot by its place, also where a link from before names it with the robot', () => {
    const robot = (its: object) => readSite({ items: [], robots: [{ key: 'main', at, ...its }] })!.robots![0], arm = { key: 'main', entry: 'cad:ur5e', at };
    expect(robot({ entry: 'cad:ur5e&tool=suction', set: { stand: 0.4 } })).toEqual({ ...arm, set: { tool: 'suction', stand: 0.4 } });
    expect([robot({ entry: 'cad:ur5e', set: { tool: 'none' } }), robot({ entry: 'cad:ur5e&tool=laser' })]).toEqual([{ ...arm, set: { tool: 'none' } }, arm]);
    // One built from parts has its tool among them, and can be called anything.
    expect(robot({ entry: 'build=cart.arm&name=A&tool=suction' })).toEqual({ ...arm, entry: 'build=cart.arm&name=A&tool=suction' });
  });

  it('names only items that are there and that the setting takes', () => {
    const goes = (to: unknown, ...others: unknown[]) => readSite({ items: [{ id: 'walker-1', kind: 'walker', at, set: { to } }, ...others] })!.items[0].set;
    const bench = { id: 'bench-4', kind: 'bench', at }, belt = { id: 'belt-2', kind: 'belt', at };
    expect([goes('bench-4', bench), goes('bench-4', belt), goes('belt-2', belt), goes('walker-1'), goes('x'.repeat(1e6)), goes({ id: 1 }, bench)]).toEqual([{ to: 'bench-4' }, {}, {}, {}, {}, {}]);
  });

  it('has corners only where it can have them, and no more fence than a site can hold', () => {
    const paths = (...all: unknown[]) => readSite({ items: all.map((path) => ({ kind: 'walker', at, path })) })!.items.map((i) => i.path);
    expect(paths([[0, 0], [2, 1]])).toEqual([[[0, 0], [2, 1]]]);
    expect(paths([[0, 0]], [[0, 0], [NaN, 1]], [[0, 0], [1, 1, 1]], [[0, 0], [1e9, 0]], Array.from({ length: 65 }, () => [0, 0]), 'abc')).toEqual(Array(6).fill(undefined));
    const zigzag = Array.from({ length: 60 }, (_, i) => [0, i % 2 ? 10 : 0]);
    expect(paths(zigzag, zigzag, zigzag).length).toBe(1);
  });

  it('is nothing when it isn’t a site, and never larger than a site can be', () => {
    for (const raw of [null, 3, 'x', [], {}, { items: {} }]) expect(readSite(raw)).toBeNull();
    expect(readSite({ items: Array.from({ length: 5000 }, () => ({ kind: 'bench', at })) })!.items.length).toBe(LIMITS.items);
  });
});

describe('what a saved site builds of its own', () => {
  const suv = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] } satisfies OwnData, id = idOf(suv), station = (n: number, product: string) => ({ id: `station-${n}`, kind: 'station', at, set: { product } });

  it('comes back as it was', () => {
    const site: Site = { id: 'a1', name: 'Hall 3', items: [station(1, id), station(2, 'cabinet')], products: { [id]: suv } };
    expect(readSite(JSON.parse(JSON.stringify(site)))).toEqual(site);
  });

  it('goes by what it is made of, whatever it was called there', () => {
    const other = { ...suv, name: 'Van' }, read = readSite({ items: [station(1, 'suv~0'), station(2, id)], products: { 'suv~0': suv, [id]: other } })!;
    expect([read.products, read.items.map((i) => i.set.product)]).toEqual([{ [id]: suv, [idOf(other)]: other }, [id, idOf(other)]]);
  });

  it('is left out where it can’t be, and what was to build it builds what lines do anyway', () => {
    const read = readSite({ items: [station(1, 'big~1'), station(2, 'gone~2'), station(3, id)], products: { 'big~1': { ...suv, size: [40, 2, 2] }, [id]: suv, 7: null } })!;
    expect([Object.keys(read.products!), read.items.map((i) => i.set)]).toEqual([[id], [{}, {}, { product: id }]]);
    // Another stage may have one of that name, which is nothing to this one.
    const other = { ...suv, name: 'Van' };
    readSite({ items: [], products: { van: other } });
    expect(readSite({ items: [station(1, idOf(other))] })!.items[0].set).toEqual({});
    for (const products of [undefined, null, 7, [], {}, { a: 5 }]) expect('products' in readSite({ items: [], products })!).toBe(false);
  });

  it('is no more than a stage can hold', () => {
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`x${i}`, { ...suv, name: `Car ${i}` }]));
    expect(Object.keys(readSite({ items: [], products: many })!.products!)).toHaveLength(LIMITS.products);
  });
});
