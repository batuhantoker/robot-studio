import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { dotsOn, knobOn, opensOn } from '@/ui/site/over/dots';
import { chain, item, site } from '../../../support/site/made';

const on = (...items: Item[]) => layout(site(...items)), keys = (l: ReturnType<typeof on>, ...ids: string[]) => dotsOn(l, ids).map((d) => d.key);

describe('the dots of a single thing', () => {
  it('are at the ends of a belt that are free, each with the way it is pulled', () => {
    const [a, b] = dotsOn(on(item('belt-1', 0, 0, 0, { length: 2 })), ['belt-1']);
    expect([a.handle.by, b.handle.by]).toEqual(['end', 'end']);
    expect([a, b].map(({ at, toward }) => Math.sign(toward![0] - at[0]) === Math.sign(at[0]))).toEqual([true, true]);
    expect(keys(on(...chain({ x: 0, y: 0, yaw: 0 }, ['belt-1'], ['belt-2'])), 'belt-1')).toHaveLength(1);
  });

  it('are the corners of a line on the floor and the middles of its sides, and a round one has no end twice', () => {
    expect(keys(on(item('lane-1', 0, 0, 0, {}, [[0, 0], [4, 0], [4, 3]])), 'lane-1')).toEqual(['side 0', 'side 1', 'corner 0', 'corner 1', 'corner 2']);
    expect(keys(on(item('lane-1', 0, 0, 0, {}, [[0, 0], [4, 0], [4, 3], [0, 0]])), 'lane-1')).toEqual(['side 0', 'side 1', 'side 2', 'corner 0', 'corner 1', 'corner 2']);
  });

  it('are at the round of a passer-by only while they walk it', () => {
    const walks = (how: string) => keys(on(item('passer-1', 0, 0, 0, { walks: how }, [[0, 0], [4, 0]])), 'passer-1');
    expect([walks('about'), walks('back')]).toEqual([[], ['side 0', 'corner 0', 'corner 1']]);
  });

  it('are nowhere for several things, for what has none, and for what is gone', () => {
    const l = on(item('belt-1'), item('belt-2', 0, 4), item('column-1', 0, 8));
    expect([keys(l, 'belt-1', 'belt-2'), keys(l, 'column-1'), keys(l, 'main'), keys(l)]).toEqual([[], [], [], []]);
  });
});

it('the knob has a corner round all that is picked, unless something joined is held in place', () => {
  const l = on(item('bench-1', 2, 0), item('bench-2', 6, 0), ...chain({ x: 0, y: 5, yaw: 0 }, ['belt-1'], ['belt-2'])), wide = (...ids: string[]) => { const xs = knobOn(l, ids, new Map()).map(([x]) => x); return Math.max(...xs) - Math.min(...xs); };
  expect(knobOn(l, ['bench-1'], new Map())).toHaveLength(4);
  expect(wide('bench-1', 'bench-2')).toBeCloseTo(wide('bench-1') + 4, 6);
  expect([knobOn(l, ['belt-1'], new Map()), knobOn(l, [], new Map())]).toEqual([[], []]);
  expect(knobOn(l, ['belt-1', 'belt-2'], new Map())).toHaveLength(4);
});

it('a line can go on at every end that is free, the way the parts go', () => {
  const ends = opensOn(on(item('belt-1', 0, 0, 0, { length: 2 })), ['belt-1']);
  expect(ends.map((e) => [e.end.way, Math.sign(e.toward[0] - e.at[0])]).sort()).toEqual([['in', -1], ['out', 1]]);
  expect(opensOn(on(item('bench-1')), ['bench-1'])).toEqual([]);
});
