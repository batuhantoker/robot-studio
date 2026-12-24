import { describe, expect, it } from 'vitest';
import { flat, into, out } from '@/core/site/frames';
import { GROUPS, kindOf, made } from '@/core/site/kinds';
import { end, layout, runningOrder } from '@/core/site/layout';
import type { Item, Site } from '@/core/site/types';

const site = (...items: Item[]): Site => ({ id: 's', name: 'Test', items });
const item = (id: string, x = 0, y = 0, yaw = 0, set = {}): Item => ({ id, kind: id.split('-')[0], at: { x, y, yaw }, set });

describe('frames', () => {
  it('go there and back', () => {
    const at = flat(1.2, -0.4, 2.1), p = { x: 0.3, y: 0.7, z: 0.9, yaw: -2 };
    const back = into(at, out(at, p));
    for (const k of ['x', 'y', 'z', 'yaw'] as const) expect(back[k]).toBeCloseTo(p[k], 12);
  });
});

describe('kinds', () => {
  it('have ids of their own', () => {
    const ids = GROUPS.flatMap((g) => g.kinds.map((k) => k.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('take what a saved item says as far as it fits', () => {
    const { set } = made(kindOf('belt')!, { set: { length: 99, width: 'wide', hold: true, colour: 'red' } });
    expect(set).toEqual({ length: 12, width: 0.5, height: 0.75, speed: 0.25, hold: true });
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

  it('are worked from the last conveyor to the first, also in a ring', () => {
    expect(runningOrder(layout(site(item('infeed-1', -1.45), item('belt-1'), item('belt-2', 2))))).toEqual(['belt-2', 'belt-1', 'infeed-1']);
    const ring = layout(site(item('belt-1', 0, 0, 0, { length: 1 })));
    expect(runningOrder({ ...ring, next: new Map([['belt-1.out', { item: 'belt-1', port: 'in' }]]) })).toEqual(['belt-1']);
  });

  it('leaves out what it has no kind for', () => {
    expect([...layout(site(item('teapot-1'), item('bench-1'))).items.keys()]).toEqual(['bench-1']);
  });
});
