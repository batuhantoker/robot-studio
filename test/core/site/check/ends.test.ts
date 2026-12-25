import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import type { Item, Spot } from '@/core/site/types';
import { pressed, wrongs } from '../../../support/site/checks';
import { chain, item, joined, portsOf, site } from '../../../support/site/made';

const belt = item('belt-1', 0, 0, 0, { length: 2 }), end = portsOf(belt).find((p) => p.way === 'out')!.at;
/** A second belt whose start is this far from the end of the first, seen the way that goes. */
const next = (x: number, y = 0, yaw = 0, set = {}): Item => joined('belt-2', { length: 1.5, ...set }, 'in', { x: end.x + x, y: end.y + y, yaw });
const joints = (s: { items: readonly Item[] } | null): number => (s ? layout(site(...s.items)).next.size : -1);

describe('ends that all but meet', () => {
  it.each<[number, number, string]>([
    [0.08, 0, 'Belt ends 8 cm before Belt 2.'], [0.003, 0.005, 'Belt ends 6 mm beside Belt 2.'], [0.05, 0.2, 'Belt ends 21 cm beside Belt 2.'],
    [0.29, 0, 'Belt ends 29 cm before Belt 2.'], [-0.1, 0, 'Belt reaches 10 cm into Belt 2.'],
  ])('%s m on and %s m aside', (x, y, words) => {
    const s = site(belt, next(x, y));
    expect(wrongs(s)).toEqual([expect.stringContaining(words)]);
    const after = pressed(s);
    expect([wrongs(after!), joints(after)]).toEqual([[], 1]);
  });

  it('are joined by a longer belt where that is all it takes', () => {
    const s = site(belt, next(0.08)), after = pressed(s)!;
    expect(after.items[0].set.length).toBeCloseTo(2.08, 9);
    expect(after.items[1]).toBe(s.items[1]);
  });

  it('are left alone when they are further off, or lead elsewhere', () => {
    expect([wrongs(site(belt, next(0.31))), wrongs(site(belt, next(0.2, 0, 0.6)))]).toEqual([[], []]);
  });

  it('come to the same height, with the whole of the shorter line', () => {
    const more = chain(portsOf(next(0, 0, 0, { height: 0.95 }))[1].at, ['belt-3', { height: 0.95 }]), s = site(belt, next(0, 0, 0, { height: 0.95 }), ...more);
    expect(wrongs(s)).toEqual(['Belt is 10 cm lower than Belt 2. [Match heights]']);
    const after = pressed(s)!;
    expect([wrongs(after), joints(after), after.items.map((i) => i.set.height)]).toEqual([[], 2, [0.95, 0.95, 0.95]]);
  });

  it('may meet at an angle, and stand straight then', () => {
    const s = site(belt, next(0, 0, 0.2));
    expect(wrongs(s)).toEqual(['Belt meets Belt 2 at an angle. [Join them]']);
    expect([wrongs(pressed(s)!), joints(pressed(s))]).toEqual([[], 1]);
  });
});

describe('ends that face each other', () => {
  const facing = (port: 'in' | 'out', to: Spot) => joined('belt-2', { length: 1.5 }, port, { ...to, yaw: to.yaw + Math.PI });

  it('are turned round, the one that is free to turn', () => {
    const s = site(belt, facing('out', end));
    expect(wrongs(s)).toEqual(['Belt runs against Belt 2. [Turn it round]']);
    expect([wrongs(pressed(s)!), joints(pressed(s))]).toEqual([[], 1]);
  });

  it('lead away from each other where both begin', () => {
    const start = portsOf(belt).find((p) => p.way === 'in')!.at, s = site(belt, facing('in', start));
    expect(wrongs(s)).toEqual(['Belt and Belt 2 lead away from each other. [Turn it round]']);
    expect([wrongs(pressed(s)!), joints(pressed(s))]).toEqual([[], 1]);
  });
});
