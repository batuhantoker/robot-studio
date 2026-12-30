/** Another product for a line: everything that has to do with it changes with it, and nothing else does. */
import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { layout } from '@/core/site/layout';
import type { Site } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

const start = { x: 0, y: 0, yaw: 0 };
const LINE = chain(start, ['linestart-1', { what: 'roof', every: 60 }], ['station-1', { first: 'roof' }], ['tunnel-1', { first: 'tailgate' }], ['station-2', { first: 'bumper-rear', colour: 'red' }], ['lineend-1']), OTHER = chain({ ...start, y: 20 }, ['linestart-2'], ['station-3'], ['lineend-2']);
const works = (key: string, on: string, from: string) => ({ key, at: start, set: { on, from } });
const ALL: Site = {
  ...site(...LINE, ...OTHER, item('hangers-1', 9, 5, 0, { brings: 'left', speed: 0.3 }), item('hangers-2', 9, -5, 0, { brings: 'right' }), item('hangers-3', 9, 25), item('booth-1', 21, 0), item('booth-2', 9, 20), item('belt-1', 0, 10)),
  robots: [works('main', 'station-1', 'hangers-1'), works('r2', 'station-2', 'hangers-2'), works('r3', 'station-3', 'hangers-3')],
};
const change = (id: string, product: string, s = ALL): Site => adjusted(layout(s), id, { product });
const built = (s: Site, product = 'cabinet') => s.items.filter((i) => i.set.product === product).map((i) => i.id);
const OF_LINE = ['linestart-1', 'station-1', 'tunnel-1', 'station-2', 'lineend-1', 'hangers-1', 'hangers-2', 'booth-1'];

describe('what is built on a line', () => {
  it.each(OF_LINE)('changes on all of it, told to %s', (id) => {
    const now = change(id, 'cabinet');
    expect(built(now)).toEqual(OF_LINE);
    expect(now.items.filter((i) => !OF_LINE.includes(i.id)).every((i) => ALL.items.includes(i))).toBe(true);
    expect([now.robots, now.items.map((i) => i.at)]).toEqual([ALL.robots, ALL.items.map((i) => i.at)]);
  });

  it('is as far on at the start as it was, and all else that is set stays', () => {
    const now = Object.fromEntries(change('station-1', 'cabinet').items.map((i) => [i.id, i.set])), product = 'cabinet';
    expect([now['station-1'], now['tunnel-1'], now['station-2']]).toEqual([{ product, first: 'wall-right' }, { product, first: 'welded' }, { product, first: 'back', colour: 'red' }]);
    // At the first place its walls are on already, and all else goes on after the primer.
    expect([now['hangers-1'], now['hangers-2'], now['linestart-1']]).toEqual([{ product, speed: 0.3, brings: 'wall-left' }, { product }, { product, every: 60 }]);
  });

  it('is the same stage where nothing changes', () => {
    expect(change('station-1', 'car')).toBe(ALL);
    expect(built(change('hangers-2', 'car', change('station-1', 'cabinet')))).toEqual([]);
  });

  it('is changed on one thing alone that has nothing to do with a line', () => {
    const lone = site(item('hangers-1', 0, 0), item('booth-1', 9, 9), item('station-1', 20, 20));
    expect(['hangers-1', 'booth-1', 'station-1'].map((id) => built(change(id, 'cabinet', lone)))).toEqual([['hangers-1'], ['booth-1'], ['station-1']]);
  });
});
