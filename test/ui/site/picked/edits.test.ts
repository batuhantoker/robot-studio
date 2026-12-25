import { describe, expect, it } from 'vitest';
import { flat } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { beforeGap, putAt } from '@/ui/site/picked/edits';
import { thing } from '../../../support/site/desk';
import { chain, item, site } from '../../../support/site/made';

describe('a spot that is typed', () => {
  const line = layout(site(...chain(flat(), ['belt-1'], ['belt-2']), item('bench-1', 0, 3)));

  it('is where the thing goes, off its line if it was in one', () => {
    const at = { x: 1.23, y: -4, yaw: 0.5 }, next = putAt(line, 'belt-2', at);
    expect(thing(next, 'belt-2').at).toEqual(at);
    expect(thing(next, 'belt-1')).toEqual(thing(line.site, 'belt-1'));
  });

  it('is no change when it stands there already, or isn’t there', () => {
    expect(putAt(line, 'bench-1', { x: 0, y: 3, yaw: 0 })).toBe(line.site);
    expect(putAt(line, 'gone', flat())).toBe(line.site);
  });

  it('is where a robot goes too', () => {
    const robots = [{ key: 'main', entry: 'a', at: flat() }, { key: 'r2', entry: 'a', at: flat(2) }];
    expect(putAt(layout({ ...line.site, robots }), 'r2', flat(3, 1)).robots!.map((r) => r.at.x)).toEqual([0, 3]);
  });
});

describe('the piece before a gap', () => {
  const line = layout(site(...chain(flat(), ['infeed-1'], ['belt-1'], ['belt-2'], ['belt-3']), item('bench-1', 0, 5)));

  it('is the one that led to what is taken out', () => {
    expect([beforeGap(line, ['belt-2']), beforeGap(line, ['belt-2', 'belt-1'])]).toEqual([['belt-1'], ['infeed-1']]);
  });

  it('is none before the first, or for what is in no line', () => {
    expect([beforeGap(line, ['infeed-1']), beforeGap(line, ['bench-1'])]).toEqual([[], []]);
  });
});
