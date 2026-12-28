/** The room arms take up, and whether two would meet in it. */
import { describe, expect, it } from 'vitest';
import { newGood } from '@/core/site/goods';
import { holdsFor } from '@/core/site/robots/arm/holds';
import { paced } from '@/core/site/robots/arm/pace';
import type { Bar } from '@/core/site/robots/arm/types';
import { Yields, airOf, meets, reachesIn, roomAt, wayOf } from '@/core/site/robots/moves/room';
import { armAt } from '../../../../support/site/arms';

const at = (x: number, yaw = 0) => armAt({ x, y: 0, yaw }), here = (x: number, yaw = 0) => { const arm = at(x, yaw); return roomAt(arm, arm.ready, null); };

describe('two arms', () => {
  it('meet where they are in each other’s place, not side by side or back to back', () => {
    expect(meets([here(0)], [here(0.1)])).toBe(true);
    expect(meets([here(0)], [here(1.2, Math.PI)])).toBe(true);
    expect(meets([here(0, Math.PI / 2)], [here(1, Math.PI / 2)])).toBe(false);
    expect(meets([here(0, Math.PI)], [here(1)])).toBe(false);
  });

  it('that are near already may get away, but no nearer', () => {
    const [a, b] = [here(0), here(1.45, Math.PI)], air = airOf(a, b);
    expect(air).toBeLessThan(0.1);
    expect(meets([a], [b])).toBe(true);
    expect(meets([a], [b], air)).toBe(false);
    expect(meets([here(0.02)], [b], air)).toBe(true);
    expect(airOf(here(0), here(9))).toBe(0.1);
  });
});

describe('two that are near', () => {
  const bar = (x: number, wide: number, fine?: Bar['fine']): Bar => ({ from: [x, 0, 0], to: [x, 0, 1], wide, fine }), foot = bar(-9, 0.1), far = bar(9, 0.1);

  it('are looked at more closely, as bars are wider than what they stand for', () => {
    const rough = [foot, bar(0, 0.3)], thin = [foot, bar(0, 0.3, () => [bar(-0.1, 0.1), bar(0, 0.1)])], other = [far, bar(0.5, 0.2)];
    expect([meets([rough], [other]), meets([thin], [other])]).toEqual([true, false]);
    expect(airOf(thin, [far, bar(0.35, 0.2)])).toBeCloseTo(0.045, 6);
  });

  it('may come nearer to a foot, which only turns on the spot', () => {
    const arm = [foot, bar(0, 0.1)];
    expect(meets([arm], [[bar(0.25, 0.1), far]])).toBe(false);
    expect(meets([arm], [[far, bar(0.25, 0.1)]])).toBe(true);
    expect(meets([arm], [[bar(0.22, 0.1), far]])).toBe(true);
  });

  it('reach into each other only when that is more than what bars are too wide by', () => {
    const arm = [foot, bar(0, 0.1)];
    expect([0.21, 0.18, 0.15].map((x) => reachesIn(arm, [far, bar(x, 0.1)]))).toEqual([false, false, true]);
  });
});

it('a way is all of it that is left', () => {
  const arm = at(0), leg = paced(arm, Array.from({ length: 30 }, (_, i) => arm.ready.map((v, k) => (k ? v : v + i / 20)))), all = wayOf(arm, leg, null), late = wayOf(arm, leg, null, leg.time / 2);
  expect(all[0]).toEqual(roomAt(arm, leg.at(0), null));
  expect(all.at(-1)).toEqual(roomAt(arm, leg.at(leg.time), null));
  expect(late.length).toBeLessThan(all.length);
  expect(late.at(-1)).toEqual(all.at(-1));
  expect(wayOf(arm, leg, null, leg.time + 1)).toHaveLength(1);
});

it('a way with nothing in its hand is looked at only once', () => {
  const arm = at(0), leg = paced(arm, Array.from({ length: 30 }, (_, i) => arm.ready.map((v, k) => (k ? v : v + i / 20))));
  let looks = 0;
  const { bars } = arm;
  arm.bars = (q) => (looks++, bars(q));
  const all = wayOf(arm, leg, null);
  expect(looks).toBe(all.length);
  expect(wayOf(arm, leg, null)).toBe(all);
  expect(wayOf(arm, leg, null, leg.time / 2)[0]).toBe(all[Math.floor(leg.time / 2 / 0.1)]);
  expect(looks).toBe(all.length);
});

it('one makes room for a way when it is clear of that somewhere', () => {
  const [front, side, back] = [here(1.2, Math.PI), here(0, Math.PI / 2), here(0, Math.PI)], yields = new Yields([side, back]), over = [here(0), here(0, 0.1)];
  expect(yields.isOpen([front])).toBe(true);
  expect(yields.isOpen([side])).toBe(meets([back], [side]) === false);
  expect(new Yields([front]).isOpen(over)).toBe(false);
  expect(new Yields([]).isOpen(over)).toBe(false);
  // Both are in the way of these, one each.
  expect(yields.isOpen([side, back])).toBe(false);
});

it('what is held needs room as well, down to its underside', () => {
  const arm = at(0), good = newGood('blank', 'g'), [hold] = holdsFor(arm.grip, good), more = roomAt(arm, arm.ready, { good, hold });
  expect(more).toHaveLength(here(0).length + 1);
  expect(more.at(-1)!.from[2] - more.at(-1)!.to[2]).toBeCloseTo(good.size[2], 9);
  expect(more.at(-1)!.wide).toBeGreaterThanOrEqual(Math.hypot(good.size[0], good.size[1]) / 2);
  const parts = more.at(-1)!.fine!();
  expect(Math.max(...parts.map((p) => p.wide))).toBeLessThan(more.at(-1)!.wide);
  expect(parts.length).toBeGreaterThan(3);
});
