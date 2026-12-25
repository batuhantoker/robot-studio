import { describe, expect, it, vi } from 'vitest';
import { dragged } from '@/core/site/edit/moves/drag';
import type { Robots } from '@/core/site/edit/snap/catches';
import { layout } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

vi.mock('@/core/site/people/all', async () => ({ PEOPLE: [(await import('../../../../support/site/stages/walker')).walker] }));

// A bench is 0.75 m deep, along x, and 1.5 m wide.
const REACH = { ends: 0.6, edges: 0.15 }, none: Robots = new Map();

/** Where something comes to stand when it is dragged to a place, and what it lines up with. */
function to(moving: Item, x: number, y: number, others: Item[], { robots = none, edges = 0.15 } = {}) {
  const { site: s, hold } = dragged(layout(site(moving, ...others)), [moving.id], { x: x - moving.at.x, y: y - moving.at.y }, { ...REACH, edges }, robots), { at } = s.items[0];
  return { at: [at.x, at.y].map((v) => Math.round(v * 1e6) / 1e6 + 0), hold: hold?.by === 'edge' ? hold : null, by: hold?.by };
}
const bench = item('bench-9', 20, 20), one = item('bench-1', 0, 0);

describe('edges and middles', () => {
  it('line up within reach, each direction by itself, with a line for each', () => {
    // Flush at the back, and 2 m further on the grid.
    const { at, hold } = to(bench, 0.12, 2.52, [one]);
    expect(at).toEqual([0, 2.5]);
    expect(hold!.lines).toHaveLength(1);
    expect(hold!.lines[0].from[0]).toBe(hold!.lines[0].to[0]);
    expect(hold!.gap).toMatchObject({ metres: 1 });
    // Side by side it is only what faces the other that can meet: they stand against each other.
    expect(to(bench, 0.1, 1.62, [one])).toMatchObject({ at: [0, 1.5], hold: { lines: [{}, {}] } });
    expect(to(bench, 0.1, 1.62, [one]).hold).not.toHaveProperty('gap');
  });
  it('let go outside of it, and catch nothing when they are switched off', () => {
    expect([to(bench, 0.15, 3, [one]).at, to(bench, 0.16, 3, [one]).at]).toEqual([[0, 3], [0.2, 3]]);
    expect(to(bench, 0.123, 3.004, [one], { edges: 0 })).toMatchObject({ at: [0.1, 3], by: undefined });
    expect(dragged(layout(site(bench, one)), ['bench-9'], { x: -19.877, y: -16.996 }, { ends: 0, edges: 0 }, none).site.items[0].at).toEqual({ x: 0.12, y: 3, yaw: 0 });
  });
  it('show the gap to the neighbour from 2 cm to 3 m, in the line of sight between the two', () => {
    const gap = (y: number) => to(bench, 0, y, [one]).hold?.gap;
    expect(gap(2.1)).toEqual({ from: [expect.any(Number), 0.75], to: [expect.any(Number), 1.35], metres: 0.6 });
    expect(gap(4.4)?.metres).toBeCloseTo(2.9, 9);
    expect(gap(4.6)).toBeUndefined();
  });
  it('show it right beside the two, on the side away from the line', () => {
    // Flush at the back, at -0.375, it is in front of them.
    expect(to(bench, 0, 2.1, [one]).hold!.gap!.from[0]).toBeCloseTo(0.375 + 0.15, 9);
    // In the middle of a long fence it is beside the bench, not at the end of the fence.
    const long = item('fence-1', 0, 0, 0, { door: 'none' }, [[-4, 0], [4, 0]]), { hold } = to(bench, 0.04, 1.7, [long]);
    expect(hold!.lines[0]).toEqual({ from: [0, expect.any(Number)], to: [0, expect.any(Number)] });
    expect([hold!.gap!.from[0], hold!.gap!.metres]).toEqual([expect.closeTo(0.525, 9), expect.closeTo(1.7 - 0.75 - 0.025, 2)]);
  });
  it('keep both lines when it is pushed a little into its neighbour', () => {
    // 1.5 m apart they touch, with their backs in line.
    for (const y of [1.55, 1.48, 1.42, 1.37]) expect(to(bench, 0.06, y, [one])).toMatchObject({ at: [0, 1.5], hold: { lines: [{}, {}] } });
  });
  it('take the nearest line, and of two things that line up alike the nearer one', () => {
    const far = item('bench-2', 0.2, 5);
    expect(to(bench, 0.08, 2.5, [one, far]).at[0]).toBe(0);
    expect(to(bench, 0.12, 2.5, [one, far]).at[0]).toBe(0.2);
    expect(to(bench, 0, 2.6, [item('bench-1', 0, 6), item('bench-2', 0, 0)]).hold!.gap!.metres).toBeCloseTo(1.1, 9);
  });
  it('count things up to 6 m away', () => {
    expect([to(bench, 0.1, 7.5, [one]).at, to(bench, 0.12, 7.6, [one]).at]).toEqual([[0, 7.5], [0.1, 7.6]]);
  });
  it('line up with what stands a quarter turn off, and not with anything between', () => {
    const across = item('bench-1', 0, 0, Math.PI / 2);
    // Its long side is 0.75 m from the middle now, and the other's short one is 0.375 m.
    expect(to(bench, 1.2, -0.3, [across]).at).toEqual([1.125, -0.375]);
    expect(to(bench, 0.1, 3, [item('bench-1', 0, 0, 0.3)])).toMatchObject({ by: undefined, at: [0.1, 3] });
  });
  it('work the same for two that are both turned', () => {
    const yaw = Math.PI / 6, c = Math.cos(yaw), s = Math.sin(yaw), place = (x: number, y: number) => [c * x - s * y, s * x + c * y] as const;
    const { at } = to({ ...bench, at: { x: 20, y: 20, yaw } }, ...place(0.09, 2.13), [item('bench-1', 0, 0, yaw)]), along = [c * at[0] + s * at[1], c * at[1] - s * at[0]];
    // Flush at the back, and so far on in steps of 10 cm from the middle of the other.
    expect(along.map((v) => Math.round(v * 1e5) / 1e5 + 0)).toEqual([0, 2.1]);
  });
  it('let things stand inside of a marked area, against its edge', () => {
    const area = item('area-1', 0, 0, 0, { length: 4, width: 4 });
    expect(to(bench, 1.55, 0.05, [area])).toMatchObject({ at: [1.625, 0], hold: { lines: [{}, {}] } });
  });
});

describe('others to line up with', () => {
  it('are robots too, and robots line up like things', () => {
    const foot = (x: number, y: number): Robots => new Map([['a', { at: { x, y, yaw: 0 }, solids: [{ part: 'foot', shape: 'box', at: { x, y, z: 0, yaw: 0 }, size: [0.4, 0.4, 0.3] }] }]]);
    expect(to(bench, 1.1, 0.06, [], { robots: foot(0, 0) })).toMatchObject({ at: [1.1, 0], by: 'edge' });
    const s = { ...site(one), robots: [{ key: 'a', entry: 'x', at: { x: 5, y: 5, yaw: 0 } }] };
    expect(dragged(layout(s), ['a'], { x: -4.1, y: -4.93 }, REACH, foot(5, 5)).site.robots![0].at).toEqual({ x: 0.9, y: 0, yaw: 0 });
  });
  it('are never people, who walk, nor what is dragged itself', () => {
    expect(to(bench, 0.12, 2, [item('walker-1', 0, 0)])).toMatchObject({ at: [0.1, 2], by: undefined });
    // Where a column of that size stands it does line up.
    expect(to(bench, 0.12, 2, [item('column-1', 0, 0)]).by).toBe('edge');
    expect(to(item('walker-1', 9, 9), 0.06, 2, [one])).toMatchObject({ at: [0.1, 2], by: undefined });
    const two = site(item('bench-1', 0, 0), item('bench-2', 0.07, 3));
    expect(dragged(layout(two), ['bench-1', 'bench-2'], { x: 1, y: 0 }, REACH, none).hold).toBeNull();
  });
  it('are none for a hall, which has everything in it', () => {
    // Its middle comes within 7 cm of the area's, with which a bench would line up.
    const s = site(item('hall-1', 0, 0, 0, { length: 10, width: 8 }), item('area-1', 0.37, 1.05));
    expect(dragged(layout(s), ['hall-1'], { x: 0.31, y: 1 }, REACH, none)).toMatchObject({ hold: null, site: { items: [{ at: { x: 0.3, y: 1 } }, {}] } });
  });
});
