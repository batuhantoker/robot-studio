import { describe, expect, it, vi } from 'vitest';
import { cornerAdded, cornerGone, cornerTo } from '@/core/site/edit/moves/corners';
import { layout } from '@/core/site/layout';
import type { Item, Path, Site } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

vi.mock('@/core/site/people/all', async () => ({ PEOPLE: [{ ...(await import('../../../../support/site/stages/walker')).walker, path: [[0, 0], [1, 0]] }] }));

const REACH = { ends: 0.6, edges: 0.15 }, ALT = { ends: 0, edges: 0 };
const OPEN: Path = [[0, 0], [3, 0], [3, 2], [0, 2]], ROUND: Path = [[-2, -2], [-2, 2], [2, 2], [2, -2], [-2, -2]];
const fence = (path: Path, yaw = 0): Item => item('fence-1', 0, 0, yaw, { door: 'none' }, path);
const path = (s: Site, id = 'fence-1') => (s.items.find((i) => i.id === id)!.path ?? []).map((p) => p.map((v) => Math.round(v * 1e4) / 1e4 + 0));
/** A corner of the first fence dragged to a place. */
const to = (of: Path | Item, i: number, x: number, y: number, { others = [], reach = REACH }: { others?: Item[]; reach?: typeof REACH } = {}) => {
  const first = 'id' in of ? of : fence(of), { site: s, hold } = cornerTo(layout(site(first, ...others)), first.id, i, { x, y }, reach);
  return { s, path: path(s, first.id), hold };
};

describe('a corner that is dragged', () => {
  it('goes to where its sides are in steps of 45 degrees, with a line along each', () => {
    // Straight on from (3, 2), and 45 degrees from it.
    expect(to(OPEN, 3, -0.43, 2.1)).toMatchObject({ path: [[0, 0], [3, 0], [3, 2], [-0.4, 2]], hold: { by: 'edge', lines: [{}] } });
    expect(to(OPEN, 3, 1.05, 3.88).path[3]).toEqual([1.1, 3.9]);
    // Both of its sides at once.
    expect(to([[0, 0], [1.5, 0.4], [3, 2]], 1, 2.92, 0.09)).toMatchObject({ path: [[0, 0], [3, 0], [3, 2]], hold: { by: 'edge', lines: [{}, {}] } });
  });
  it('else stands on the grid of the stage, or to 1 cm where nothing is to catch', () => {
    expect(to(OPEN, 3, -0.93, 3.32)).toMatchObject({ path: [[0, 0], [3, 0], [3, 2], [-0.9, 3.3]], hold: null });
    expect(to(OPEN, 3, -0.43, 2.107, { reach: ALT })).toMatchObject({ path: [[0, 0], [3, 0], [3, 2], [-0.43, 2.11]], hold: null });
    const off = { ...fence(OPEN), at: { x: 0.04, y: 0, yaw: 0 } };
    expect(to(off, 3, -0.93, 3.32).path[3]).toEqual([-0.94, 3.3]);
    // A fence that is turned has a grid of its own.
    const turned = to(fence(OPEN, 0.3), 3, -2.02, 2.93).path[3];
    expect(turned.map((v) => Math.round(v * 1000) % 100)).toEqual([0, 0].map((v) => expect.closeTo(v, 9)));
  });
  it('joins the end of another fence or of a rail, but not of a line on the floor', () => {
    const rail = item('rail-1', 5, 3, 0, {}, [[0, 0], [2, 0]]), at = { others: [rail] };
    expect(to(OPEN, 3, 4.8, 3.1, at)).toMatchObject({ path: [[0, 0], [3, 0], [3, 2], [5, 3]], hold: { by: 'end', at: { x: 5, y: 3 }, with: 'rail-1' } });
    expect(to(OPEN, 3, 4.65, 3.1, at).hold?.by).not.toBe('end');
    expect(to(OPEN, 3, 4.8, 3.1, { ...at, reach: ALT }).hold).toBeNull();
    expect(to(OPEN, 3, 4.8, 3.3, { others: [item('lane-1', 5, 3, 0, {}, [[0, 0], [2, 0]])] }).hold?.by).not.toBe('end');
    expect(to(OPEN, 3, -2.1, -1.9, { others: [{ ...fence(ROUND), id: 'fence-2' }] }).hold?.by).not.toBe('end');
  });
  it('closes the round when the last is dropped on the first, and the first on the last', () => {
    expect(to(OPEN, 3, 0.1, 0.2)).toMatchObject({ path: [[0, 0], [3, 0], [3, 2], [0, 0]], hold: { by: 'end', with: 'fence-1' } });
    expect(to(OPEN, 0, 0.1, 1.9).path).toEqual([[0, 2], [3, 0], [3, 2], [0, 2]]);
    // Of three it would be a line there and back.
    expect(to([[0, 0], [3, 0], [3, 2]], 2, 0.1, 0.2)).toMatchObject({ path: [[0, 0], [3, 0], [0.1, 0.2]], hold: null });
  });
  it('is gone when it is dropped on its neighbour, but two always stay', () => {
    expect(to(OPEN, 1, 2.95, 1.93)).toMatchObject({ path: [[0, 0], [3, 2], [0, 2]], hold: { by: 'end', with: 'fence-1' } });
    const [a, b] = to([[0, 0], [3, 0]], 1, 0.02, 0.01).path;
    expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(0.2, 3);
  });
  it('stays for a hand that shakes, and for a corner that is not there', () => {
    const s = site(fence(OPEN)), l = layout(s);
    expect(cornerTo(l, 'fence-1', 1, { x: 3.04, y: -0.04 }, REACH)).toEqual({ site: s, hold: null });
    for (const [id, i, x] of [['fence-1', 9, 1], ['gone', 0, 1], ['fence-1', 0, NaN]] as const) expect(cornerTo(l, id, i, { x, y: 1 }, REACH).site).toBe(s);
  });
});

describe('a round', () => {
  it('stays closed whichever corner moves, also the one it closes at', () => {
    expect(to(ROUND, 2, 3.04, 2.94).path).toEqual([[-2, -2], [-2, 2], [3, 2.9], [2, -2], [-2, -2]]);
    for (const i of [0, 4]) expect(to(ROUND, i, -3.02, -2.93).path).toEqual([[-3, -2.9], [-2, 2], [2, 2], [2, -2], [-3, -2.9]]);
  });
  it('stays closed when a corner goes, down to three', () => {
    const s = site(fence(ROUND)), less = cornerGone(layout(s), 'fence-1', 0);
    expect(path(less)).toEqual([[-2, 2], [2, 2], [2, -2], [-2, 2]]);
    expect(path(cornerGone(layout(s), 'fence-1', 4))).toEqual(path(less));
    expect(path(cornerGone(layout(less), 'fence-1', 1))).toEqual([[-2, 2], [2, -2]]);
  });
});

describe('corners come and go', () => {
  it('one more in the side after another, at a place on the stage', () => {
    const l = layout(site({ ...fence(OPEN), at: { x: 1, y: 1, yaw: Math.PI / 2 } }));
    expect(path(cornerAdded(l, 'fence-1', 0, { x: 1.5, y: 2.5 }))).toEqual([[0, 0], [1.5, -0.5], [3, 0], [3, 2], [0, 2]]);
    expect(cornerAdded(l, 'fence-1', 3, { x: 1, y: 1 })).toBe(l.site);
  });
  it('no more than a site can keep, and never fewer than two', () => {
    const many = layout(site(fence(Array.from({ length: 64 }, (_, i) => [i, i % 2] as const)))), two = layout(site(fence([[0, 0], [3, 0]])));
    expect(cornerAdded(many, 'fence-1', 5, { x: 5.5, y: 3 })).toBe(many.site);
    expect(path(cornerGone(many, 'fence-1', 63))).toHaveLength(63);
    expect(cornerGone(two, 'fence-1', 1)).toBe(two.site);
  });
  it('for someone who walks a round as well', () => {
    const walk = item('walker-1', 0, 0, 0, {}, [[0, 0], [4, 0], [4, 3], [0, 3]]);
    expect(to(walk, 3, 0.1, 0.1)).toMatchObject({ path: [[0, 0], [4, 0], [4, 3], [0, 0]], hold: { with: 'walker-1' } });
    expect(path(cornerAdded(layout(site(walk)), 'walker-1', 1, { x: 5, y: 1 }), 'walker-1')).toHaveLength(5);
  });
});
