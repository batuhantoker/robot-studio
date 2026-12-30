import { describe, expect, it } from 'vitest';
import { clashes, depth } from '@/core/site/check/overlaps';
import { indoors } from '@/core/site/edit/place';
import { flat, upon } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import { layout } from '@/core/site/layout';
import type { Standing } from '@/core/site/solids';
import type { Item } from '@/core/site/types';
import { pressed, wrongs } from '../../../support/site/checks';
import { clicks } from '../../../support/site/clicks';
import { chain, item, site } from '../../../support/site/made';

const box = (x: number, y: number, yaw = 0): Solid => ({ part: 'box', shape: 'box', at: upon(0, x, y, yaw), size: [1, 1, 1] });
const drum = (x: number, y: number): Solid => ({ part: 'drum', shape: 'drum', at: upon(0, x, y), size: [1, 1, 1] });
const spots = (all: readonly Item[] = []) => all.map(({ at }) => [at.x, at.y].map((v) => +v.toFixed(3)));

describe('how deep two things stand in each other', () => {
  it('goes by the round side of a drum, not by the square round it', () => {
    expect(depth(drum(0, 0), box(0.85, 0.85))).toBeCloseTo(0.5 - 0.35 * Math.SQRT2, 9);
    expect(depth(drum(0, 0), box(0.9, 0.9))).toBeLessThan(0);
    expect(depth(drum(0, 0), drum(0.75, 0.75))).toBeLessThan(0);
    expect(depth(drum(0, 0), drum(0.6, 0.6))).toBeCloseTo(1 - 0.6 * Math.SQRT2, 9);
  });

  it('is as deep as a box for a drum with its middle in one, and nothing beside it', () => {
    expect(depth(drum(0.4, 0), box(0, 0))).toBeCloseTo(0.6, 9);
    expect(depth(box(0, 0), box(0, 1.2))).toBe(0);
  });
});

describe('things that stand in each other', () => {
  const benches = (gap: number) => site(item('bench-1'), item('bench-2', 0.75 + gap));

  it('are named, the one that was moved last first, and that one moves out', () => {
    const s = benches(-0.1);
    expect(wrongs(s)).toEqual(['Workbench stands in Workbench 2. [Move it out]']);
    expect(wrongs(s, ['bench-2'])).toEqual(['Workbench 2 stands in Workbench. [Move it out]']);
    const after = pressed(s, ['bench-2'])!;
    expect(wrongs(after)).toEqual([]);
    expect(spots(after.items)[0]).toEqual([0, 0]);
    // No further than it takes to leave room for whoever works at the other one.
    expect(Math.hypot(after.items[1].at.x - 0.65, after.items[1].at.y)).toBeLessThan(1.1);
  });

  it('may touch, and reach 2 cm into each other', () => {
    expect([wrongs(benches(0)), wrongs(benches(-0.019))]).toEqual([[], []]);
  });

  it('are no people, no marks and nothing overhead', () => {
    expect(wrongs(site(item('bench-1'), item('area-1')))).toEqual([]);
    expect(wrongs(site(item('sign-1', 0, 0, 0, { on: 'pole', height: 2 }), item('lane-1')))).toEqual([]);
  });

  it('are not the belt in a wall, nor the wall it goes through', () => {
    const through = chain({ x: -4, y: 0, yaw: 0 }, ['belt-1', { length: 4 }], ['belt-2', { length: 4 }]);
    expect(wrongs(site(item('fence-1', 0, 0, 0, {}, [[1, -3], [1, 3]]), ...through))).toEqual([]);
  });

  it('move out of the wall of a hall, which stays', () => {
    const { site: hall } = clicks(['hall']), { at: mid, size } = indoors(layout(hall))!, at = { ...hall, items: [...hall.items, item('bench-1', mid.x + size[0] / 2, mid.y)] };
    expect(wrongs(at)).toEqual(['Workbench stands in the wall. [Move it out]']);
    const after = pressed(at)!;
    expect([wrongs(after), after.items[0] === at.items[0]]).toEqual([[], true]);
  });

  it('take their whole line along', () => {
    const line = chain({ x: 0, y: 0, yaw: 0 }, ['belt-1'], ['belt-2']), s = site(...line, item('column-1', 1, 0)), after = pressed(s, ['belt-1'])!;
    expect(wrongs(s, ['belt-1'])[0]).toBe('Belt stands in Column. [Move it out]');
    expect(wrongs(after)).toEqual([]);
    expect(after.items[1].at.x - after.items[0].at.x).toBeCloseTo(line[1].at.x - line[0].at.x, 9);
  });
});

it('robots stand in things or in each other', () => {
  const foot = (key: string, x: number, y: number, many = 1): [string, Standing] => [key, { at: flat(x, y), solids: Array.from({ length: many }, () => ({ part: 'foot', shape: 'box', at: upon(0, x, y), size: [0.8, 0.8, 1] })) }];
  const all = layout(site(item('bench-1', 0, 0), item('area-1', 5, 0))), of = (...robots: [string, Standing][]) => clashes(all, new Map(robots));
  expect(of(foot('main', 3, 0), foot('r2', 3.9, 0), foot('r3', 5, 0))).toEqual([]);
  expect(of(foot('main', 0.5, 0), foot('r2', 1.2, 0), foot('r3', 3, 0))).toEqual(['in:bench-1:main', 'in:main:r2']);
  // One that hasn't come yet takes no floor.
  expect(of(foot('main', 0, 0, 0))).toEqual([]);
});
