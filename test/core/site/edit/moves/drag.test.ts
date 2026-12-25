import { describe, expect, it, vi } from 'vitest';
import { dragged, nudged } from '@/core/site/edit/moves/drag';
import type { Hold, Robots } from '@/core/site/edit/snap/catches';
import { layout } from '@/core/site/layout';
import type { Item, Site } from '@/core/site/types';
import { chain, item, portsOf, site } from '../../../../support/site/made';

vi.mock('@/core/site/belts/all', async (real) => {
  const [{ BELTS }, { TURNS }] = await Promise.all([real<typeof import('@/core/site/belts/all')>(), import('../../../../support/site/stages/turns')]);
  return { BELTS: [...TURNS, ...BELTS] };
});

// It stands in the line like a belt, but not lower than 0.7 m.
vi.mock('@/core/site/machines/all', async () => {
  const { belt } = await import('@/core/site/belts/belt');
  return { MACHINES: [{ ...belt, id: 'oven', group: 'machines', label: 'Oven', fields: { ...belt.fields, height: { ...belt.fields.height, min: 0.7 } } }] };
});

const REACH = { ends: 0.6, edges: 0.15 }, ALT = { ends: 0, edges: 0 }, none: Robots = new Map(), start = { x: 0, y: 0, yaw: 0 };
const DEGREE = Math.PI / 180;
const drag = (s: Site, ids: string | string[], x: number, y: number, reach = REACH, was?: Hold | null) => dragged(layout(s), [ids].flat(), { x, y }, reach, none, was);
const by = (s: Site, id: string): Item => s.items.find((i) => i.id === id)!;
const at = (s: Site, id: string) => { const { x, y, yaw } = by(s, id).at; return [x, y, yaw / DEGREE].map((v) => Math.round(v * 1e6) / 1e6 + 0); };
const joints = (s: Site) => [...layout(s).next].map(([a, b]) => `${a} ${b.item}.${b.port}`).sort();
/** How far two ends that join are from each other: over the floor, in height and in direction. */
const apart = (s: Site, [a, p]: [string, string], [b, q]: [string, string]) => {
  const [u, v] = [[a, p], [b, q]].map(([id, port]) => portsOf(by(s, id)).find((o) => o.id === port)!.at);
  return Math.max(Math.hypot(u.x - v.x, u.y - v.y), Math.abs(u.z - v.z), Math.abs(Math.sin(u.yaw - v.yaw)));
};
/** A line that ends at (2, 0). */
const line = chain(start, ['infeed-1'], ['belt-1']), row = chain(start, ['infeed-1'], ['belt-1'], ['belt-2'], ['outfeed-1']);

describe('something on its own', () => {
  const bench = site(item('bench-1', 3.04, 2));

  it('follows on a grid of 10 cm, and of 1 cm where nothing is to catch', () => {
    expect(at(drag(bench, 'bench-1', 0.52, -0.26).site, 'bench-1')).toEqual([3.6, 1.7, 0]);
    expect(at(drag(bench, 'bench-1', 0.527, -0.264, ALT).site, 'bench-1')).toEqual([3.57, 1.74, 0]);
  });
  it('stays exactly where it is for a hand that shakes', () => {
    const { site: same, hold } = drag(bench, 'bench-1', 0.04, -0.04);
    expect(same).toBe(bench);
    expect(hold).toBeNull();
    expect(at(drag(bench, 'bench-1', 0.04, 1).site, 'bench-1')).toEqual([3.04, 3, 0]);
  });
  it('is moved once, however often it was picked, and what is not there is no harm', () => {
    expect(at(drag(bench, ['gone', 'bench-1', 'bench-1'], 1, 0).site, 'bench-1')).toEqual([4, 2, 0]);
    expect(drag(bench, ['gone'], 1, 0).site).toBe(bench);
    expect(drag(bench, 'bench-1', NaN, 0).site).toBe(bench);
    expect(drag(bench, 'bench-1', 1e9, 0).site).toBe(bench);
  });
});

describe('an end near another', () => {
  const lone = (yaw = 0, y = 0.5, set = {}) => site(...line, item('belt-9', 3.6, y, yaw, set));

  it('joins it exactly, taking its turn and its height', () => {
    const { site: s, hold } = drag(lone(23 * DEGREE, 1, { height: 0.6 }), 'belt-9', -0.3, -0.7);
    expect(hold).toEqual({ by: 'end', at: { x: 2, y: 0, z: 0.85, yaw: 0 }, with: 'belt-1' });
    expect(at(s, 'belt-9')).toEqual([3, 0, 0]);
    expect(apart(s, ['belt-1', 'out'], ['belt-9', 'in'])).toBeLessThan(1e-9);
    expect(by(s, 'belt-9').set).toEqual({});
  });
  it('catches up to 0.6 m away and 35 degrees off, and no further', () => {
    // Its inlet is held 0.6 m beside the end, then a little further off, where it lines up with the belt instead.
    const near = (y: number) => drag(lone(), 'belt-9', -0.6, y).hold?.by;
    expect([near(0.1), near(0.11)]).toEqual(['end', 'edge']);
    const inlet = (yaw: number) => drag(site(...line, item('belt-9', 2 + Math.cos(yaw), 1 + Math.sin(yaw), yaw)), 'belt-9', 0, -0.9).hold?.by;
    expect([inlet(34.9 * DEGREE), inlet(35.1 * DEGREE), inlet(-34.9 * DEGREE)]).toEqual(['end', undefined, 'end']);
    expect(drag(lone(), 'belt-9', -0.6, -0.4, ALT).hold).toBeNull();
  });
  it('is turned round when only the other end of the piece fits', () => {
    const { site: s } = drag(site(...line, item('belt-9', 3.6, 1, Math.PI + 0.2)), 'belt-9', -0.4, -0.8);
    expect(at(s, 'belt-9')).toEqual([3, 0, 0]);
    expect(joints(s)).toContain('belt-1.out belt-9.in');
  });
  it('fits as it is before it is turned round, also when that end is nearer', () => {
    // Its inlet is 0.4 m from belt 1, and its outlet 0.1 m from the outlet of belt 2, which comes the other way.
    const { hold, site: s } = drag(site(...line, item('belt-2', 5.5, 0, Math.PI), item('belt-9', 3.4, 2)), 'belt-9', 0, -2);
    expect([hold, at(s, 'belt-9')]).toMatchObject([{ by: 'end', with: 'belt-1' }, [3, 0, 0]]);
  });
  it('passes by what it cannot take the height of, alone or with others', () => {
    const low = chain(start, ['belt-1', { height: 0.6 }]), pair = chain({ x: 2.1, y: 2, yaw: 0 }, ['belt-3'], ['oven-1']);
    expect(drag(site(...low, item('oven-1', 3.1, 2)), 'oven-1', 0, -2).hold?.by).not.toBe('end');
    const { site: s, hold } = drag(site(...low, ...pair), ['belt-3', 'oven-1'], 0, -2);
    expect([hold?.by === 'end', joints(s)]).toEqual([false, ['belt-3.out oven-1.in']]);
    expect(drag(site(...low, ...pair), ['belt-3'], 0, -2).hold).toMatchObject({ by: 'end', with: 'belt-1' });
  });
  it('never joins outlet to outlet: what has no inlet stands on the grid there', () => {
    const { site: s, hold } = drag(site(...line, item('infeed-2', 3, 1, Math.PI)), 'infeed-2', -0.4, -0.9);
    expect(hold?.by).not.toBe('end');
    expect(joints(s)).toEqual(joints(site(...line)));
  });
  it('takes the nearest, and of two as near always the same one', () => {
    const two = site(item('belt-1', 0, 0), item('belt-2', 0, 1), item('belt-3', 6, 0.5)), on = (y: number, was?: Hold | null) => drag(two, 'belt-3', -3.95, y, REACH, was).hold;
    expect([on(0.02), on(-0.02), on(0), on(0)]).toMatchObject([{ with: 'belt-2' }, { with: 'belt-1' }, { with: 'belt-1' }, { with: 'belt-1' }]);
    expect(on(-0.02, on(0.02))).toMatchObject({ with: 'belt-2' });
    expect(on(-0.04, on(0.02))).toMatchObject({ with: 'belt-1' });
  });
  it('lets go smoothly: from its reach on it follows again', () => {
    const s = lone(), x = (pull: number, was?: Hold | null) => at(drag(s, 'belt-9', pull, -0.5, REACH, was).site, 'belt-9')[0], held = drag(s, 'belt-9', -0.1, -0.5).hold;
    expect([x(-0.6), x(-0.01), x(0.04)]).toEqual([3, 3, 3.6]);
    expect([x(0.04, held), x(0.07, held)]).toEqual([3, 3.7]);
  });
  it('closes a gap that it all but fills, and else leaves the far end open', () => {
    const gap = (wide: number) => drag(site(...line, item('belt-2', 3 + wide, 0), item('belt-9', 3, 2)), 'belt-9', 0, -1.9).site;
    for (const wide of [1.98, 2.02]) {
      expect(joints(gap(wide))).toEqual(['belt-1.out belt-9.in', 'belt-9.out belt-2.in', 'infeed-1.out belt-1.in']);
      expect(Math.max(apart(gap(wide), ['belt-1', 'out'], ['belt-9', 'in']), apart(gap(wide), ['belt-9', 'out'], ['belt-2', 'in']))).toBeLessThan(1e-9);
      expect(by(gap(wide), 'belt-9').set).toEqual({ length: expect.closeTo(wide, 9) });
    }
    expect(joints(gap(2.3))).toEqual(['belt-1.out belt-9.in', 'infeed-1.out belt-1.in']);
  });
});

describe('what is joined', () => {
  it('stays in its line until it is pulled 0.2 m, and shows what holds it', () => {
    const s = site(...row), held = drag(s, 'belt-2', 0.1, 0.15);
    expect(held.site).toBe(s);
    expect(held.hold).toMatchObject({ by: 'end', with: 'belt-1' });
    const free = drag(s, 'belt-2', 0, 0.31).site;
    expect(at(free, 'belt-2')).toEqual([3, 0.3, 0]);
    expect(joints(free)).toEqual(['infeed-1.out belt-1.in']);
    expect(at(free, 'outfeed-1')).toEqual(at(s, 'outfeed-1'));
  });
  it('neither leaves nor comes back again and again for a hand that shakes', () => {
    const s = site(...row), go = (y: number, was?: Hold | null) => drag(s, 'belt-2', 0, y, REACH, was), held = go(0.19), out = go(0.21, held.hold);
    expect([held.site === s, out.site === s, go(0.19, out.hold).site === s, go(0.13, out.hold).site === s]).toEqual([true, false, false, true]);
  });
  it('keeps its joints when all of it is dragged, from the first step on, and what is named first stands on the grid', () => {
    const s = site(...row), { site: now } = drag(s, ['belt-1', 'infeed-1', 'belt-2', 'outfeed-1'], 0.1, 5);
    expect(joints(now)).toEqual(joints(s));
    expect(at(now, 'belt-2')).toEqual([3.1, 5, 0]);
  });
  it('goes to another line by its free end, and its level comes along up to a slope', () => {
    const low = chain({ x: 6, y: 2, yaw: 0 }, ['belt-3', { height: 0.6 }], ['slope-1', { height: 0.6, rise: 0.35 }], ['belt-4', { height: 0.95 }], ['outfeed-1', { height: 0.95 }]);
    const s = site(...line, ...low), { site: now, hold } = drag(s, low.map((i) => i.id), -3.8, -2.3);
    expect(hold).toMatchObject({ by: 'end', with: 'belt-1' });
    expect(joints(now)).toEqual([...joints(s), 'belt-1.out belt-3.in'].sort());
    expect(apart(now, ['belt-1', 'out'], ['belt-3', 'in'])).toBeLessThan(1e-9);
    // From 0.6 m up to 0.85 m; the slope takes up the difference, so that what follows it keeps its height.
    expect([by(now, 'belt-3').set, by(now, 'slope-1').set, by(now, 'belt-4').set]).toEqual([{}, { rise: 0.1 }, { height: 0.95 }]);
  });
  it('is not turned round as a whole', () => {
    // Its outlet comes to where belt 1 has its own.
    const back = chain({ x: 7, y: 2, yaw: Math.PI }, ['belt-3'], ['belt-4']), s = site(...line, ...back);
    expect(drag(site(...line, back[1]), 'belt-4', -0.9, -2).hold).toMatchObject({ by: 'end', with: 'belt-1' });
    expect(drag(s, ['belt-3', 'belt-4'], -0.9, -2).hold?.by).not.toBe('end');
  });
  it('is not torn apart by something that is dragged over it', () => {
    const s = site(...row, item('belt-9', 3, 3));
    for (const y of [-3, -2.96, -3.04]) expect(joints(drag(s, 'belt-9', 0, y).site)).toEqual(joints(s));
    // Also where no edges catch: it stands on the grid beside that place.
    const { site: aside } = drag(s, 'belt-9', 0, -3, ALT);
    expect([joints(aside), at(aside, 'belt-9')]).toEqual([joints(s), [2.9, 0, 0]]);
    // Joined to belt 5, belt 1 would end just where 6 and 7 are joined, and take the place of 6.
    const later = site(...chain(start, ['belt-5']), item('belt-6', 3.5, 0, 0, { length: 1 }), item('belt-7', 5, 0), item('belt-1', 3, 3));
    expect(joints(later)).toEqual(['belt-6.out belt-7.in']);
    expect(joints(drag(later, 'belt-1', 0, -2.9).site)).toContain('belt-6.out belt-7.in');
  });
});

describe('arrow keys', () => {
  it('move by exactly so much, and not a piece of a line without the rest', () => {
    const s = site(...row, item('bench-1', 0.33, 4)), all = row.map((i) => i.id), step = { x: 0.1, y: 0 };
    expect(at(nudged(layout(s), ['bench-1'], step), 'bench-1')).toEqual([0.43, 4, 0]);
    expect(nudged(layout(s), ['belt-2'], step)).toBe(s);
    const part = nudged(layout(s), ['belt-2', 'bench-1'], step);
    expect([at(part, 'belt-2'), at(part, 'bench-1')]).toEqual([at(s, 'belt-2'), [0.43, 4, 0]]);
    const whole = nudged(layout(s), all, step);
    expect(at(whole, 'belt-2')).toEqual([3.1, 0, 0]);
    expect(joints(whole)).toEqual(joints(s));
    // Over a joint of others it goes one step further.
    const over = site(...row, item('belt-0', 3, 1)), now = nudged(layout(over), ['belt-0'], { x: 0, y: -1 });
    expect([at(now, 'belt-0'), joints(now)]).toEqual([[3, -0.1, 0], joints(over)]);
  });
});

it('robots go along with what they are dragged with, and by themselves', () => {
  const s: Site = { ...site(item('bench-1', 0, 0)), robots: [{ key: 'a', entry: 'cad:ur5e', at: { x: 1, y: 1, yaw: 0 } }] };
  const robots: Robots = new Map([['a', { at: { x: 1, y: 1, yaw: 0 }, solids: [] }]]), go = (ids: string[]) => dragged(layout(s), ids, { x: 2, y: 0 }, REACH, robots).site;
  expect(go(['a']).robots).toEqual([{ key: 'a', entry: 'cad:ur5e', at: { x: 3, y: 1, yaw: 0 } }]);
  expect(go(['a']).items).toEqual(s.items);
  expect([go(['bench-1', 'a']).robots![0].at.x, at(go(['bench-1', 'a']), 'bench-1')[0]]).toEqual([3, 2]);
});
