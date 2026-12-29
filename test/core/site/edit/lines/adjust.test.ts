import { describe, expect, it, vi } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { flat, out } from '@/core/site/frames';
import { type Layout, end, layout } from '@/core/site/layout';
import { floorOf, roomAt } from '@/core/site/people/ways/floor';
import type { Item, Path, Settings, Site } from '@/core/site/types';
import { chain, item, portsOf, site } from '../../../../support/site/made';

vi.mock('@/core/site/belts/all', async (real) => {
  const [{ BELTS }, { TURNS }] = await Promise.all([real<typeof import('@/core/site/belts/all')>(), import('../../../../support/site/stages/turns')]);
  return { BELTS: [...TURNS, ...BELTS] };
});

const start = { x: 0, y: 0, yaw: 0 };
const by = (s: Site, id: string): Item => s.items.find((i) => i.id === id)!;
const at = (s: Site, id: string) => { const { x, y, yaw } = by(s, id).at; return [x, y, yaw].map((v) => Math.round(v * 1e6) / 1e6 + 0); };
const port = (s: Site, id: string, p: string) => portsOf(by(s, id)).find((o) => o.id === p)!.at;
const sets = (s: Site) => Object.fromEntries(s.items.map((i) => [i.id, i.set]));
const change = (s: Site, id: string, set: Settings) => adjusted(layout(s), id, set);
/** What was joined before and isn't any more. */
const opened = (was: Layout, now: Site) => { const { next } = layout(now); return [...was.next].filter(([a, b]) => { const to = next.get(a); return !to || end(to.item, to.port) !== end(b.item, b.port); }).map(([a]) => a); };

const line = site(...chain(start, ['infeed-1'], ['belt-1'], ['curve-1'], ['belt-2'], ['outfeed-1']), item('bench-1', 0, 5));

it('is a robot’s job as well, and the same stage when nothing changes', () => {
  const works: Site = { ...line, robots: [{ key: 'main', at: start, set: { from: 'belt-1' } }] }, now = change(works, 'main', { to: 'bench-1' });
  expect([now.robots![0].set, now.items]).toEqual([{ from: 'belt-1', to: 'bench-1' }, works.items]);
  const all = layout(works);
  expect([adjusted(all, 'main', { from: 'belt-1' }), adjusted(all, 'r9', { from: 'belt-2' })]).toEqual([all.site, all.site]);
});

describe('a passer-by who is to walk a round', () => {
  const things = [item('bench-1', 2, 0), item('rack-1', -2, 3)], who = (set: Settings, path?: Path) => site(...things, item('passer-1', 1, -2, 0.5, set, path)), here = { x: 4, y: 4, yaw: 1 };

  it('gets one from where they are now, on free floor, and stands where they stood', () => {
    const s = who({ walks: 'about' }), all = layout(s), now = adjusted(all, 'passer-1', { walks: 'round' }, here), { at, path, set } = by(now, 'passer-1'), corners = path!.map(([x, y]) => out(at, flat(x, y)));
    expect([at, set]).toEqual([by(s, 'passer-1').at, { walks: 'round' }]);
    expect(corners.length).toBeGreaterThan(2);
    expect(Math.min(...corners.map(({ x, y }) => roomAt(floorOf(all), x, y)))).toBeGreaterThan(0.4);
    expect(Math.hypot(corners[0].x - here.x, corners[0].y - here.y)).toBeLessThan(0.5);
  });

  it('gets the one back that was laid out for them before', () => {
    const path: Path = [[0, 0], [3, 0], [3, 2]], was = who({}, path), free = change(was, 'passer-1', { walks: 'about' });
    expect([by(free, 'passer-1').path, layout(free).items.get('passer-1')!.it.path]).toEqual([path, []]);
    expect(by(change(free, 'passer-1', { walks: 'back' }), 'passer-1')).toEqual(by(was, 'passer-1'));
  });
});

describe('a new length', () => {
  it('moves all that is joined after the piece along, and nothing before it', () => {
    const now = change(line, 'belt-1', { length: 3.5 });
    expect(opened(layout(line), now)).toEqual([]);
    expect(at(now, 'infeed-1')).toEqual(at(line, 'infeed-1'));
    expect(at(now, 'bench-1')).toEqual(at(line, 'bench-1'));
    for (const id of ['curve-1', 'belt-2', 'outfeed-1']) expect(at(now, id)).toEqual(at(line, id).map((v, i) => (i ? v : Math.round((v + 1.5) * 1e6) / 1e6)));
  });
  it('swings the rest round when a curve turns less, or to the other side', () => {
    const all: Settings[] = [{ angle: '45' }, { side: 'right' }, { radius: 1.2 }, { width: 0.9 }];
    for (const set of all) {
      const now = change(line, 'curve-1', set);
      expect(opened(layout(line), now)).toEqual([]);
      expect(at(now, 'belt-1')).toEqual(at(line, 'belt-1'));
      expect(by(now, 'curve-1').set).toEqual(set);
    }
    expect(at(change(line, 'curve-1', { angle: '45' }), 'belt-2')[2]).toBeCloseTo(Math.PI / 4, 6);
  });
  it('is shorter again without a trace', () => {
    const back = change(change(line, 'belt-1', { length: 3.5 }), 'belt-1', { length: 2 });
    expect([sets(back), back.items.map((i) => at(back, i.id))]).toEqual([sets(line), line.items.map((i) => at(line, i.id))]);
    expect(change(line, 'belt-1', { length: 2 })).toBe(line);
    expect(change(line, 'gone', { length: 3 })).toBe(line);
  });
  it('lets goods come in where they did, also for a piece on its own', () => {
    const now = change(site(item('belt-1', 1, 0)), 'belt-1', { length: 3 });
    expect([port(now, 'belt-1', 'in').x, port(now, 'belt-1', 'out').x]).toEqual([0, 3]);
    expect(at(change(site(item('bench-1', 1, 0)), 'bench-1', { length: 1.8 }), 'bench-1')).toEqual([1, 0, 0]);
  });
  it('takes both arms behind a split along', () => {
    const [s, on] = chain(start, ['split-1'], ['belt-1']), side = port(site(s), 'split-1', 'side'), fork = site(...chain({ x: -1, y: 0, yaw: 0 }, ['belt-3', { length: 0.5 }]), s, on, ...chain(side, ['belt-2']));
    const before = chain({ x: port(fork, 'split-1', 'in').x - 2, y: 0, yaw: 0 }, ['belt-4']), all = { ...fork, items: [...before, ...fork.items.filter((i) => i.id !== 'belt-3')] };
    const now = change(all, 'belt-4', { length: 3 });
    expect(opened(layout(all), now)).toEqual([]);
    expect(at(now, 'belt-2')[0] - at(all, 'belt-2')[0]).toBeCloseTo(1, 6);
  });
});

describe('a ring', () => {
  const ring = site(...chain(start, ['belt-1', { length: 3 }], ['curve-1'], ['belt-2'], ['curve-2'], ['belt-3', { length: 3 }], ['curve-3'], ['belt-4'], ['curve-4']));

  it('opens in one place at the far side when a piece gets longer, and closes when it is as it was', () => {
    expect(layout(ring).next.size).toBe(8);
    const now = change(ring, 'belt-1', { length: 4 });
    expect(opened(layout(ring), now)).toEqual(['belt-3.out']);
    expect(at(now, 'curve-3')).toEqual(at(ring, 'curve-3'));
    expect(port(now, 'belt-3', 'out').x - port(ring, 'belt-3', 'out').x).toBeCloseTo(1, 9);
  });
  it('gets another height all the way round', () => {
    const now = change(ring, 'belt-2', { height: 0.6 });
    expect(opened(layout(ring), now)).toEqual([]);
    expect(Object.values(sets(now)).every((set) => set.height === 0.6)).toBe(true);
  });
});

describe('a new height', () => {
  const steps = site(...chain(start, ['infeed-1'], ['belt-1'], ['slope-1', { rise: 0.25 }], ['belt-2', { height: 1.1 }], ['outfeed-1', { height: 1.1 }]));

  it('goes for all on that level up to the next slope, which takes up the difference', () => {
    const now = change(steps, 'belt-1', { height: 0.95 });
    expect(opened(layout(steps), now)).toEqual([]);
    expect(sets(now)).toEqual({ 'infeed-1': { height: 0.95 }, 'belt-1': { height: 0.95 }, 'slope-1': { height: 0.95, rise: 0.15 }, 'belt-2': { height: 1.1 }, 'outfeed-1': { height: 1.1 } });
    // From the far side the slope keeps its foot where it is.
    expect(sets(change(steps, 'outfeed-1', { height: 1 }))).toMatchObject({ 'belt-1': {}, 'slope-1': { rise: 0.15 }, 'belt-2': { height: 1 }, 'outfeed-1': { height: 1 } });
  });
  it('of a slope itself lifts what is joined on both of its sides', () => {
    const now = change(steps, 'slope-1', { rise: 0.1 });
    expect(opened(layout(steps), now)).toEqual([]);
    expect(sets(now)).toMatchObject({ 'belt-1': {}, 'slope-1': { rise: 0.1 }, 'belt-2': { height: 0.95 }, 'outfeed-1': { height: 0.95 } });
  });
  it('leaves what is not joined, and the width and speed of the others', () => {
    const now = change(line, 'belt-1', { width: 0.8, speed: 0.5 });
    expect(sets(now)).toEqual({ ...sets(line), 'belt-1': { width: 0.8, speed: 0.5 } });
    expect(by(change(site(...line.items, item('belt-7', 0, 9)), 'belt-1', { height: 0.6 }), 'belt-7').set).toEqual({});
  });
});
