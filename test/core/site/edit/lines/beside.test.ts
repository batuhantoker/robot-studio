/** What stands beside a line goes along when one of its places gets longer. */
import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { pulled } from '@/core/site/edit/moves/grow';
import { withWalls } from '@/core/site/edit/walls/held';
import { layout } from '@/core/site/layout';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Placement, Settings, Site } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

const CARS = siteOf(READY.find((r) => r.id === 'cars')!, 's', 'Cars'), PLANT: Site = { ...CARS, robots: CARS.robots!.filter((r) => r.entry) };
const round = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const change = (s: Site, id: string, set: Settings) => adjusted(layout(s), id, set);
/** How far each thing and robot has gone along the line, by how far. */
function gone(was: Site, now: Site): Record<string, string[]> {
  const far: Record<string, string[]> = {}, spots = ({ items, robots = [] }: Site) => new Map([...items.map((i) => [i.id, i.at] as const), ...robots.map((r) => [r.key, r.at] as const)]), before = spots(was);
  for (const [id, { x, y, yaw }] of spots(now)) {
    const at = before.get(id)!;
    expect([y, yaw], id).toEqual([at.y, at.yaw]);
    (far[round(x - at.x)] ??= []).push(id);
  }
  return Object.fromEntries(Object.entries(far).map(([k, ids]) => [k, ids.sort()]));
}
const corners = (s: Site, id: string) => s.items.find((i) => i.id === id)!.path!.map(([x]) => round(x));

describe('a longer place in the car plant', () => {
  const now = change(PLANT, 'station-2', { length: 7 }), far = gone(PLANT, now);

  it('takes its robots along with its middle, and what they work with', () => {
    expect(far['0.5']).toEqual(['hangers-1', 'hangers-2', 'r3', 'r4', 'station-2']);
  });

  it('takes along all that comes after it, but nothing before it nor what is far off', () => {
    expect(far['1']).toEqual(['booth-1', 'gluer-1', 'gluer-2', 'hangers-3', 'hangers-4', 'hangers-5', 'hangers-6', 'lineend-1', 'passer-2', 'r10', 'r5', 'r6', 'r7', 'r8', 'r9', 'station-3', 'station-4', 'station-5', 'tunnel-1', 'tunnel-2', 'tunnel-3']);
    expect(far['0']).toEqual(['fence-1', 'fence-2', 'fence-3', 'fence-4', 'gate-1', 'hall-1', 'lane-1', 'lane-2', 'linestart-1', 'main', 'passer-1', 'passer-3', 'r2', 'station-1']);
  });

  it('moves the corners of fences one by one', () => {
    expect([corners(now, 'fence-1'), corners(now, 'fence-3')]).toEqual([[-25.8, -25.8, -10.2, -10.2], [5.6, 5.6, 26.8, 26.8]]);
    expect(now.items.find((i) => i.id === 'lane-1')).toBe(PLANT.items.find((i) => i.id === 'lane-1'));
  });

  it('is shorter again without a trace', () => {
    expect(change(now, 'station-2', { length: 6 })).toEqual(PLANT);
  });

  it('is one also where units stop twice, or where its end is pulled', () => {
    expect(gone(PLANT, change(PLANT, 'station-4', { stops: '2', apart: 1 }))).toMatchObject({ '0.5': ['gluer-1', 'gluer-2', 'hangers-3', 'hangers-4', 'r5', 'r6', 'station-4'] });
    // With its other end free it can be pulled there, and everything before it stays.
    const start = pulled(layout(PLANT), 'linestart-1', 1, 1, { ends: 0, edges: 0 }).site;
    expect(gone(PLANT, start)).toMatchObject({ '-0.5': ['linestart-1'] });
  });
});

describe('beside a line', () => {
  const line = chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1'], ['station-1'], ['station-2'], ['lineend-1']), robot = (key: string, x: number, y: number, set?: Settings): Placement => ({ key, at: { x, y, yaw: 0 }, ...(set && { set }) });
  const [, one, two] = line, by = (id: string, x: number, y: number) => item(id, two.at.x + x, y);

  it('things go with the robot that works with them, though another place is nearer', () => {
    const s: Site = { ...site(...line, by('bench-1', -4, 4), by('bench-2', -4, -4)), robots: [robot('main', two.at.x, 2, { from: 'bench-1', on: 'station-2' })] };
    expect(gone(s, change(s, 'station-1', { length: 8 }))).toEqual({ '0': ['linestart-1'], '1': ['bench-2', 'station-1'], '2': ['bench-1', 'lineend-1', 'main', 'station-2'] });
  });

  it('robots go with the place they work at, else with the nearest one, and not from far off', () => {
    const s: Site = { ...site(...line), robots: [robot('main', two.at.x - 4, 2, { on: 'station-2' }), robot('r2', two.at.x - 4, -2), robot('r3', two.at.x, 9)] };
    expect(gone(s, change(s, 'station-1', { length: 8 }))).toEqual({ '0': ['linestart-1', 'r3'], '1': ['r2', 'station-1'], '2': ['lineend-1', 'main', 'station-2'] });
  });

  it('what conveyors join stays joined', () => {
    const belts = chain({ x: one.at.x + 1, y: 5, yaw: 0 }, ['infeed-1'], ['belt-1', { length: 6 }], ['outfeed-1']), s = site(...line, ...belts), now = change(s, 'station-1', { length: 8 });
    expect(layout(now).next.size).toBe(layout(s).next.size);
    expect(Object.values(gone(s, now)).filter((ids) => ids.some((id) => /belt|feed/.test(id)))).toHaveLength(1);
  });

  it('someone who walks a round goes with their corners', () => {
    const s = site(...line, item('passer-1', two.at.x, 3, 0, { walks: 'round' }, [[0, 0], [-6, 0], [-6, 2], [0, 2]])), now = change(s, 'station-1', { length: 8 }), { at, path } = now.items.find((i) => i.id === 'passer-1')!;
    expect([round(at.x - two.at.x), path]).toEqual([2, [[0, 0], [-8, 0], [-8, 2], [0, 2]]]);
  });

  it('a fence round the place itself gets longer with it', () => {
    const s = site(...line, item('fence-1', 0, 0, 0, {}, [[one.at.x - 2, 3], [one.at.x + 2, 3]])), now = change(s, 'station-1', { length: 8 });
    expect(now.items.find((i) => i.id === 'fence-1')!.path).toEqual([[one.at.x - 2, 3], [one.at.x + 4, 3]]);
  });

  it('a sign goes along with the side of a fence it hangs on', () => {
    const x = two.at.x + 2, s = site(...line, item('fence-1', 0, 0, 0, { door: 'none' }, [[x, 2], [x, 6]]), item('sign-1', x + 0.025, 4, 0, { on: 'wall' })), now = change(s, 'station-1', { length: 8 }), sign = (o: Site) => o.items.find((i) => i.id === 'sign-1')!.at;
    expect(withWalls(layout(s), ['fence-1']).has('sign-1')).toBe(true);
    expect(round(sign(now).x - sign(s).x)).toBe(2);
  });

  it('what stands in a fence or hangs on it stays there', () => {
    const fence = item('fence-1', 0, 0, 0, { door: 'none' }, [[one.at.x - 2, 4], [two.at.x + 2, 4]]), s = site(...line, fence, item('sign-1', two.at.x + 1, 3.97, -Math.PI / 2, { on: 'wall' })), now = change(s, 'station-1', { length: 8 }), hang = (o: Site) => withWalls(layout(o), ['fence-1']).has('sign-1');
    expect([hang(s), hang(now), now.items.find((i) => i.id === 'fence-1')!.path]).toEqual([true, true, [[one.at.x - 2, 4], [two.at.x + 4, 4]]]);
  });

  it('nothing goes along with a belt', () => {
    const s: Site = { ...site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1'], ['belt-1'], ['outfeed-1']), item('bench-1', 3, 2)), robots: [robot('main', 3, 1)] };
    expect(gone(s, change(s, 'belt-1', { length: 4 }))).toEqual({ '0': ['bench-1', 'infeed-1', 'main'], '1': ['belt-1'], '2': ['outfeed-1'] });
  });
});
