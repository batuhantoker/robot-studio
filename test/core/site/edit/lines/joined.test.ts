import { describe, expect, it, vi } from 'vitest';
import { joined, lines, waysOn } from '@/core/site/edit/lines/joined';
import { layout } from '@/core/site/layout';
import { chain, item, site } from '../../../../support/site/made';

const { carrier, press } = vi.hoisted(() => ({
  carrier: { id: 'carrier', group: 'people', label: 'Carrier', hint: '', fields: Object.fromEntries(['from', 'at', 'to'].map((k) => [k, { type: 'item', label: k, start: '', takes: () => true }])), solids: () => [] },
  press: { id: 'press', group: 'machines', label: 'Press', hint: '', fields: {}, solids: () => [], stands: () => [{ x: 1, y: 0, yaw: Math.PI }] },
}));
vi.mock('@/core/site/people/all', () => ({ PEOPLE: [carrier] }));
vi.mock('@/core/site/machines/all', () => ({ MACHINES: [press] }));

const start = { x: 0, y: 0, yaw: 0 };
const row = chain(start, ['infeed-1'], ['belt-1'], ['belt-2'], ['outfeed-1']);

describe('things that belong together', () => {
  it('are those joined end to end, both ways', () => {
    const all = layout(site(...row, item('belt-3', 0, 5)));
    expect([...joined(all, ['belt-2'])].sort()).toEqual(['belt-1', 'belt-2', 'infeed-1', 'outfeed-1']);
    expect([...joined(all, ['belt-3', 'gone'])]).toEqual(['belt-3']);
  });

  it('make a line in the order goods go, over someone who carries between them', () => {
    const apart = chain({ x: 9, y: 0, yaw: 0 }, ['belt-3'], ['outfeed-2']), works = item('carrier-1', 5, 1, 0, { from: 'belt-2', at: 'press-1', to: 'belt-3' });
    const all = [works, item('bench-1', 0, 8), item('belt-9', 0, 5), ...apart, item('press-1', 8, 3), ...row.slice(0, 3)];
    expect(lines(layout(site(...all)))).toEqual([['infeed-1', 'belt-1', 'belt-2', 'press-1', 'belt-3', 'outfeed-2'], ['belt-9']]);
  });

  it('go round in a ring without end', () => {
    const ring = [item('belt-1', 0, 0), item('carrier-1', 0, 0, 0, { from: 'belt-1', to: 'belt-2' }), item('carrier-2', 0, 0, 0, { from: 'belt-2', to: 'belt-1' }), item('belt-2', 0, 2)];
    expect(lines(layout(site(...ring)))).toEqual([['belt-1', 'belt-2']]);
  });
});

describe('the way on', () => {
  it('is a free outlet', () => {
    const all = layout(site(...row.slice(0, 2)));
    expect(waysOn(all, 'infeed-1')).toEqual([]);
    expect(waysOn(all, 'belt-1')).toEqual([{ port: 'out', width: 0.6, at: { x: expect.closeTo(row[1].at.x + 1, 6), y: 0, z: 0.85, yaw: 0 } }]);
    expect(waysOn(layout(site(item('bench-1'))), 'bench-1')).toEqual([]);
  });

  it('leads past whoever works at a machine, the way the line runs or else to their right', () => {
    const at = (w: ReturnType<typeof waysOn>) => [w[0].at.x, w[0].at.y, w[0].at.yaw, w[0].at.z].map((v) => Math.round(v * 100) / 100 + 0);
    expect(at(waysOn(layout(site(item('press-1'))), 'press-1'))).toEqual([1, 0.6, 1.57, 0]);
    // The belt ends 0.6 m before the place to stand, and runs down past it.
    expect(at(waysOn(layout(site(item('press-1'), item('belt-1', 1, 1.6, -Math.PI / 2))), 'press-1'))).toEqual([1, -0.6, -1.57, 0.85]);
  });
});
