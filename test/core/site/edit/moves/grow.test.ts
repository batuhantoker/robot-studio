import { describe, expect, it, vi } from 'vitest';
import { handles, pulled } from '@/core/site/edit/moves/grow';
import { JOIN, layout } from '@/core/site/layout';
import type { Kind } from '@/core/site/kind';
import type { Settings, Site } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

const { rack } = vi.hoisted(() => {
  /** Whole bays of 1.4 m, side by side along y. */
  const made: Kind = {
    id: 'rack', group: 'storage', label: 'Rack', hint: '', solids: () => [],
    fields: { bays: { type: 'number', label: 'Bays', min: 1, max: 6, step: 1, start: 2, unit: '' } },
    grips: ({ set: { bays } }) => [1, -1].map((s, i) => ({ field: 'bays', per: 1 / 1.4, at: { x: 0, y: s * bays * 0.7, yaw: (s * Math.PI) / 2 }, across: 1 - i })),
  };
  return { rack: made };
});
vi.mock('@/core/site/storage/all', async (real) => ({ STORAGE: [...(await real<typeof import('@/core/site/storage/all')>()).STORAGE, rack] }));

const REACH = { ends: 0.6, edges: 0.15 }, ALT = { ends: 0, edges: 0 }, start = { x: 0, y: 0, yaw: 0 };
const at = (s: Site, id: string) => { const { x, y } = s.items.find((i) => i.id === id)!.at; return [x, y].map((v) => Math.round(v * 1e6) / 1e6 + 0); };
const set = (s: Site, id: string): Settings => s.items.find((i) => i.id === id)!.set;
/** A belt from x = 0 to 2, after an infeed, and what else stands there. Its outlet is the only end with a handle. */
const first = chain(start, ['infeed-1'], ['belt-1']);
const belt = (...more: Parameters<typeof site>) => site(...first, ...more);
const pull = (s: Site, by: number, reach = REACH) => pulled(layout(s), 'belt-1', handles(layout(s), 'belt-1')[0].grip, by, reach);

describe('handles', () => {
  it('are at the ends that are free, at the height of the belt, and look the way they are pulled', () => {
    expect(handles(layout(belt()), 'belt-1')).toEqual([{ grip: expect.any(Number), at: { x: 2, y: 0, z: 0.85, yaw: 0 } }]);
    const alone = handles(layout(site(item('belt-1', 0, 0))), 'belt-1');
    expect(alone.map((h) => [h.at.x, Math.abs(Math.round(h.at.yaw * 1e4) / 1e4)]).sort()).toEqual([[-1, 3.1416], [1, 0]]);
    expect(handles(layout(belt(item('belt-2', 3, 0))), 'belt-1')).toEqual([]);
    expect(handles(layout(site(item('area-1'))), 'area-1')).toHaveLength(4);
    expect(handles(layout(belt()), 'gone')).toEqual([]);
  });
});

describe('an end that is pulled', () => {
  it('goes in the steps of its field, and the other end stays', () => {
    const { site: s, value, hold } = pull(belt(), 1.23);
    expect([value, hold, at(s, 'belt-1'), at(s, 'infeed-1')]).toEqual([3.2, null, [1.6, 0], at(belt(), 'infeed-1')]);
    expect(layout(s).next.size).toBe(1);
    expect(pull(belt(), 0.123, ALT).value).toBe(2.12);
  });
  it('stays as it is for a hand that shakes, and within what the field can be', () => {
    const s = belt();
    expect(pull(s, 0.04).site).toBe(s);
    expect([pull(s, -9).value, pull(s, 900).value]).toEqual([0.5, 12]);
    expect(pull(s, NaN)).toEqual({ site: s, hold: null, value: 2 });
    expect(pulled(layout(s), 'gone', 0, 1, REACH)).toEqual({ site: s, hold: null, value: 0 });
    expect(pulled(layout(s), 'belt-1', 7, 1, REACH).site).toBe(s);
  });
  it('snaps to an inlet ahead and joins it exactly, from 0.6 m before it to 0.6 m past it', () => {
    const s = belt(item('belt-2', 4.533, 0)), by = (v: number) => pull(s, v);
    expect(by(1).hold).toEqual({ by: 'end', at: { x: expect.closeTo(3.533, 9), y: 0, z: 0.85, yaw: 0 }, with: 'belt-2' });
    expect([by(0.94), by(2.13)].map((d) => d.value)).toEqual([3.533, 3.533]);
    expect([by(0.92), by(2.14)].map((d) => [d.value, d.hold])).toEqual([[2.9, null], [4.1, null]]);
    expect([...layout(by(1).site).next.keys()]).toEqual(['infeed-1.out', 'belt-1.out']);
    expect(pull(s, 1.5, ALT)).toMatchObject({ hold: null, value: 3.5 });
  });
  it('takes no notice of an outlet ahead, or of an inlet that is not quite in line', () => {
    expect(pull(belt(item('belt-2', 4.533, 0, Math.PI)), 1.5)).toMatchObject({ hold: null, value: 3.5 });
    const aside = pull(belt(item('belt-2', 4.5, JOIN.gap * 0.7)), 1.5);
    expect(aside.hold).toBeNull();
    // At 3.5 m the two would count as joined without meeting: it stops a step before.
    expect([aside.value, layout(aside.site).next.size]).toEqual([3.4, 1]);
  });
  it('takes over a height by itself, but not when that would lift its line', () => {
    const high = item('belt-9', 4.5, 0, 0, { height: 0.95 }), alone = site(item('belt-1', 1, 0), high);
    expect(pulled(layout(alone), 'belt-1', handles(layout(alone), 'belt-1').find((h) => h.at.x > 1)!.grip, 1.4, REACH)).toMatchObject({ value: 3.5, hold: { with: 'belt-9' } });
    expect(pull(belt(high), 1.4)).toMatchObject({ value: 3.4, hold: null });
  });
  it('keeps to whole numbers where the field has them', () => {
    const s = site(item('rack-1', 0, 0)), l = layout(s), go = (by: number, reach = REACH) => pulled(l, 'rack-1', 0, by, reach);
    expect([go(0.6).value, go(0.8).value, go(0.8, ALT).value, go(99).value]).toEqual([2, 3, 3, 6]);
    // The other end stays at -1.4.
    expect([at(go(1.5).site, 'rack-1'), set(go(1.5).site, 'rack-1')]).toEqual([[0, 0.7], { bays: 3 }]);
  });
});
