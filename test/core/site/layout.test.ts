import { describe, expect, it, vi } from 'vitest';
import { flat, into, leaning, out } from '@/core/site/frames';
import { GROUPS, kindOf, made } from '@/core/site/kinds';
import { end, layout, runningOrder } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { covers } from '@/core/site/solids';
import { item, site } from '../../support/site/made';

vi.mock('@/core/site/building/all', async () => { const { doorway, wall } = await import('../../support/site/stages/wall'); return { BUILDING: [wall, doorway] }; });

describe('frames', () => {
  it('go there and back', () => {
    const at = flat(1.2, -0.4, 2.1), p = { x: 0.3, y: 0.7, z: 0.9, yaw: -2 };
    const back = into(at, out(at, p));
    for (const k of ['x', 'y', 'z', 'yaw'] as const) expect(back[k]).toBeCloseTo(p[k], 12);
  });

  it('lean with what they stand on: along it, against it and across it', () => {
    expect(leaning(0.2, 0)).toEqual({ tilt: expect.closeTo(0.2, 12), roll: expect.closeTo(0, 12) });
    expect(leaning(0.2, Math.PI)).toEqual({ tilt: expect.closeTo(-0.2, 12), roll: expect.closeTo(0, 12) });
    expect(leaning(0.2, Math.PI / 2)).toEqual({ tilt: expect.closeTo(0, 12), roll: expect.closeTo(-0.2, 12) });
  });
});

describe('kinds', () => {
  it('have ids of their own', () => {
    const ids = GROUPS.flatMap((g) => g.kinds.map((k) => k.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('take what a saved item says as far as it fits', () => {
    const { set } = made(kindOf('belt')!, { set: { length: 99, width: 'wide', hold: true, colour: 'red' } });
    expect(set).toEqual({ length: 12, width: 0.6, height: 0.85, speed: 0.3, hold: true });
  });

  it('stay on whole steps where a field has them, and leave out corners that stand on the one before', () => {
    const levels = { type: 'number', label: 'Levels', min: 2, max: 6, step: 1, start: 3, unit: '' } as const, kind = { ...kindOf('bench')!, fields: { levels }, path: [[0, 0], [1, 0]] } as const;
    expect([2.4, 2.5, 99, -1, NaN].map((v) => made(kind, { set: { levels: v } }).set.levels)).toEqual([2, 3, 6, 2, 3]);
    expect(made(kind, { set: {}, path: [[0, 0], [0, 0], [0, 2], [0, 2.001], [3, 2]] }).path).toEqual([[0, 0], [0, 2], [3, 2]]);
    expect(made(kind, { set: {}, path: [[5, 5], [5, 5]] }).path).toBe(kind.path);
  });
});

describe('ends that meet', () => {
  it('join, however the two are turned', () => {
    const turn = 0.8, on = (x: number) => ({ x: x * Math.cos(turn), y: x * Math.sin(turn) });
    const l = layout(site(item('belt-1', 0, 0, turn), item('belt-2', on(2).x, on(2).y, turn), item('belt-3', on(4.1).x, on(4.1).y, turn)));
    expect(l.next.get(end('belt-1', 'out'))).toEqual({ item: 'belt-2', port: 'in' });
    expect(l.next.has(end('belt-2', 'out'))).toBe(false);
  });

  it('do not join at different heights, or head on', () => {
    expect(layout(site(item('belt-1'), item('belt-2', 2, 0, 0, { height: 0.8 }))).next.size).toBe(0);
    expect(layout(site(item('belt-1'), item('belt-2', 2, 0, Math.PI))).next.size).toBe(0);
  });

  it('join the nearest first, whatever the order of the items', () => {
    const [near, far, to] = [item('belt-2', -2), item('belt-1', -2.02), item('belt-3')];
    const next = (...items: Item[]) => [...layout(site(...items)).next];
    expect(next(near, far, to)).toEqual([['belt-2.out', { item: 'belt-3', port: 'in' }]]);
    expect(next(to, far, near)).toEqual(next(near, far, to));
    expect([...layout(site(near, far, to)).from]).toEqual([['belt-3.in', { item: 'belt-2', port: 'out' }]]);
  });

  it('are worked from the last conveyor to the first, also in a ring', () => {
    expect(runningOrder(layout(site(item('infeed-1', -1.45), item('belt-1'), item('belt-2', 2))))).toEqual(['belt-2', 'belt-1', 'infeed-1']);
    const ring = layout(site(item('belt-1', 0, 0, 0, { length: 1 })));
    expect(runningOrder({ ...ring, next: new Map([['belt-1.out', { item: 'belt-1', port: 'in' }]]) })).toEqual(['belt-1']);
  });

  it('are worked in the same order whichever way the items are listed', () => {
    const items = [item('infeed-1', -1.45), item('belt-1'), item('belt-2', 2), item('bench-1', 0, 5), item('belt-9', 0, 9)];
    expect(runningOrder(layout(site(...[...items].reverse())))).toEqual(runningOrder(layout(site(...items))));
  });

  it('leaves out what it has no kind for', () => {
    expect([...layout(site(item('teapot-1'), item('bench-1'))).items.keys()]).toEqual(['bench-1']);
  });
});

describe('a wall', () => {
  const at = (x: number, z: number, ...items: Item[]) => layout(site(...items)).items.get('wall-1')!.solids.some((s) => covers(s, x, 0) && z > s.at.z && z < s.at.z + s.size[2]);

  it('is open where a doorway stands in it, up to its top, and nowhere else', () => {
    const items = [item('wall-1'), item('doorway-1', 1)];
    expect([at(1, 1, ...items), at(1, 2.5, ...items), at(0, 1, ...items), at(2, 1, ...items)]).toEqual([false, true, true, true]);
  });

  it('is open where a belt goes through it, however the wall is turned and whichever comes first', () => {
    const belt = item('belt-1', -1, 0, Math.PI / 2), through = layout(site(item('wall-1', 0, 0, Math.PI), belt)).items.get('wall-1')!;
    expect(at(-1, 1, item('wall-1'), belt)).toBe(false);
    expect(at(-1, 1.5, item('wall-1'), belt)).toBe(true);
    expect(through.it.gaps.map((g) => g.at.x)).toEqual([expect.closeTo(1, 9)]);
    expect(through.solids.some((s) => covers(s, -1, 0) && s.at.z === 0)).toBe(false);
  });

  it('stays as it is while nothing opens it', () => {
    const { it: made } = layout(site(item('wall-1'), item('doorway-1', 0, 4), item('bench-1'))).items.get('wall-1')!;
    expect(made.gaps).toEqual([]);
  });
});
