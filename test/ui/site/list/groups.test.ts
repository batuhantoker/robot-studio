import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { groupsOf, shapeOf, whoOf } from '@/ui/site/list/groups';
import { chain, item, site } from '../../../support/site/made';

const groups = (...items: Item[]) => Object.fromEntries(groupsOf(layout(site(...items))).map((g) => [g.title, g.ids]));
const shape = (...items: Item[]) => shapeOf(layout(site(...items)));
const [infeed, belt, outfeed] = chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1'], ['belt-1'], ['outfeed-1']);
const second = chain({ x: 0, y: 5, yaw: 0 }, ['infeed-2'], ['belt-2']);

describe('what stands on a stage', () => {
  it('is listed line by line, then by what it is, and last what stands alone', () => {
    const all = [item('bench-1', 0, 9), item('belt-3', 0, 12), outfeed, belt, infeed, item('column-1', 5, 9), ...second, item('bollard-1', 9, 9)];
    expect(Object.entries(groups(...all))).toEqual([
      ['Line', ['infeed-1', 'belt-1', 'outfeed-1']], ['Line 2', ['infeed-2', 'belt-2']],
      ['Storage', ['bench-1']], ['Building', ['column-1', 'bollard-1']], ['On their own', ['belt-3']],
    ]);
    expect(groups()).toEqual({});
  });

  it('keeps the number of a line that stood there first', () => {
    expect(Object.keys(groups(...second, infeed, belt))).toEqual(['Line', 'Line 2']);
    expect(groups(...second, infeed, belt).Line).toEqual(['infeed-2', 'belt-2']);
    // A line whose first belt is older stays before one that was finished sooner.
    expect(groups(belt, ...second, infeed).Line).toEqual(['infeed-1', 'belt-1']);
  });

  it('is one line where someone carries from one to the other', () => {
    const carries = item('operator-1', 3, 3, 0, { from: 'belt-1', at: 'mill-1', to: 'belt-2' });
    expect(groups(infeed, belt, item('mill-1', 9, 3), second[1], carries)).toEqual({ Line: ['infeed-1', 'belt-1', 'mill-1', 'belt-2'], People: ['operator-1'] });
  });
});

it('calls everyone else by what they are', () => {
  const on = layout(site(item('passer-1', 0, 4), item('truck-1', 0, 8))), all = ['passer-1', 'truck-1', 'main'];
  expect([all, all.slice(0, 2), all.slice(1), all.slice(2)].map((ids) => whoOf(on, ids))).toEqual(['People, trucks and robots', 'People and trucks', 'Trucks and robots', 'Robots']);
  expect(Object.keys(groups(item('truck-1')))).toEqual(['Trucks']);
});

describe('the shape of a stage', () => {
  it('stays while something is only moved about', () => {
    expect(shape(infeed, belt, item('bench-1', 0, 9))).toBe(shape(infeed, belt, item('bench-1', 4, 7, 1, { length: 2 })));
  });

  it('is another one once something is named, joined, let go or sent elsewhere', () => {
    const was = shape(infeed, belt);
    expect(shape(infeed, { ...belt, name: 'Slow one' })).not.toBe(was);
    expect(shape(infeed, { ...belt, at: { ...belt.at, y: 3 } })).not.toBe(was);
    expect(shape(item('operator-1', 0, 0, 0, { from: 'belt-1' }))).not.toBe(shape(item('operator-1', 0, 0, 0, { from: 'belt-2' })));
  });
});
