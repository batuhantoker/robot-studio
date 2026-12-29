import { describe, expect, it } from 'vitest';
import { end, layout } from '@/core/site/layout';
import { into, line, named, port, spot } from '@/core/site/ready/lay';
import { readSite } from '@/core/site/saved';
import type { Item } from '@/core/site/types';
import { site } from '../../../support/site/made';

const next = (items: Item[]) => { const there = layout(site(...items)); return (id: string, from = 'out') => there.next.get(end(id, from))?.item; };
const TURN = { side: 'right', radius: 0.7 };

describe('conveyors laid one behind the other', () => {
  it('join from end to end, round a curve and out of the side of a split', () => {
    const main = line(spot(1, 2, 30), ['infeed-1'], ['curve-1', TURN], ['split-1', { side: 'right' }], ['outfeed-1']), side = line(port(main, 'split-1', 'side'), ['belt-1'], ['outfeed-2']), to = next([...main, ...side]);
    expect([to('infeed-1'), to('curve-1'), to('split-1'), to('split-1', 'side'), to('belt-1')]).toEqual(['curve-1', 'split-1', 'outfeed-1', 'belt-1', 'outfeed-2']);
  });

  it('go on from the side when they are told to', () => {
    const to = next(line(spot(0, 0), ['infeed-1'], ['split-1', { side: 'left' }, 'side'], ['belt-1']));
    expect([to('split-1'), to('split-1', 'side')]).toEqual([undefined, 'belt-1']);
  });

  it('begin at the spot, or end there', () => {
    const [first] = line(spot(3, -1, 90), ['belt-1', { length: 2 }]), last = into(spot(3, -1, 90), ['infeed-1'], ['belt-1', { length: 2 }]);
    expect([port([first], 'belt-1', 'in'), port(last, 'belt-1', 'out')].map(({ x, y, yaw }) => [x, y, yaw].map((v) => +v.toFixed(9)))).toEqual(Array(2).fill([3, -1, +(Math.PI / 2).toFixed(9)]));
    expect(next(last)('infeed-1')).toBe('belt-1');
  });
});

it('gives some things names of their own, which they keep in a file', () => {
  const items = named({ 'belt-1': 'Welding' }, line(spot(0, 0), ['infeed-1'], ['belt-1']));
  expect(items.map((i) => i.name)).toEqual([undefined, 'Welding']);
  expect(readSite(JSON.parse(JSON.stringify({ items })))!.items.map((i) => i.name)).toEqual([undefined, 'Welding']);
});
