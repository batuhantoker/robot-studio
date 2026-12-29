import { describe, expect, it } from 'vitest';
import { mayTurn, turned } from '@/core/site/edit/moves/turn';
import { layout } from '@/core/site/layout';
import type { Site } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

const QUARTER = Math.PI / 2, start = { x: 0, y: 0, yaw: 0 };
const spots = (s: Site) => [...s.items, ...(s.robots ?? [])].map(({ at: { x, y, yaw } }) => [x, y, yaw].map((v) => Math.round(v * 1e6) / 1e6 + 0));

describe('turning', () => {
  it('goes round the middle of one thing, to the left, by any angle', () => {
    const s = site(item('bench-1', 2, 1), item('bench-2', 5, 5));
    expect(spots(turned(layout(s), ['bench-1'], QUARTER))).toEqual([[2, 1, 1.570796], [5, 5, 0]]);
    expect(turned(layout(s), ['bench-1'], 0.123).items[0].at).toEqual({ x: 2, y: 1, yaw: 0.123 });
  });
  it('goes round the middle of what is drawn by its corners, which is not where it has its origin', () => {
    const s = site(item('fence-1', 0, 0, 0, { door: 'none' }, [[0, 0], [4, 0], [4, 2]]));
    expect(spots(turned(layout(s), ['fence-1'], Math.PI))).toEqual([[4, 2, 3.141593]]);
  });
  it('goes round the spot of somebody who walks where they like, whatever round they had', () => {
    const at = (walks: string) => spots(turned(layout(site(item('passer-1', 1, 1, 0, { walks }, [[0, 0], [4, 0]]))), ['passer-1'], Math.PI));
    expect([at('about'), at('back')]).toEqual([[[1, 1, 3.141593]], [[5, 1, 3.141593]]]);
  });
  it('goes round the common middle of several, robots among them, and they keep their distances', () => {
    const s: Site = { ...site(item('bench-1', 0, 0)), robots: [{ key: 'a', entry: 'x', at: { x: 3.625, y: 0, yaw: 0 } }] };
    // From the back of the bench, at -0.375, to the robot it is 4 m.
    expect(spots(turned(layout(s), ['bench-1', 'a'], QUARTER))).toEqual([[1.625, -1.625, 1.570796], [1.625, 2, 1.570796]]);
  });
  it('gives round numbers for steps of 15 degrees, and leads back to where it began', () => {
    const s = site(item('bench-1', 1.3, 0.7), item('bench-2', 2.9, 4.1, QUARTER)), ids = ['bench-1', 'bench-2'];
    let now = s;
    for (let i = 0; i < 24; i++) now = turned(layout(now), ids, Math.PI / 12);
    expect(spots(now)).toEqual(spots(s));
    expect(turned(layout(s), ['bench-1'], 5 * (Math.PI / 12)).items[0].at.yaw).toBe((750 * Math.PI) / 1800);
  });
  it('is nothing for a joined piece, for what is not there and for no angle', () => {
    const row = chain(start, ['infeed-1'], ['belt-1'], ['belt-2']), s = site(...row, item('belt-3', 9, 9)), l = layout(s);
    expect([mayTurn(l, ['belt-1']), mayTurn(l, ['belt-3']), mayTurn(l, ['belt-3', 'belt-2']), mayTurn(l, ['gone']), mayTurn(l, [])]).toEqual([false, true, false, false, false]);
    for (const [ids, angle] of [[['belt-1'], 1], [['belt-3'], 0], [['belt-3'], NaN], [['gone'], 1]] as const) expect(turned(l, ids, angle)).toBe(s);
  });
  it('keeps a whole line together', () => {
    const row = chain(start, ['infeed-1'], ['belt-1'], ['belt-2']), s = site(...row), l = layout(s), ids = row.map((i) => i.id);
    expect(mayTurn(l, ids)).toBe(true);
    const now = layout(turned(l, [...ids, 'belt-1'], 0.7));
    expect([...now.next]).toEqual([...l.next]);
    expect(now.items.get('belt-2')!.item.at.yaw).toBeCloseTo(0.7, 12);
  });
});
