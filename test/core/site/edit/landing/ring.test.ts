/** A new fence closes round what is selected, or round an arm that has none. */
import { describe, expect, it } from 'vitest';
import { problems } from '@/core/site/check/all';
import { corners, isClosed } from '@/core/site/building/parts/sides';
import type { Robots } from '@/core/site/edit/place';
import { flat, into } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import type { Item, Spot } from '@/core/site/types';
import { rng, uniform } from '@/core/math/random/rng';
import { arm, click } from '../../../../support/site/clicks';
import { item, site } from '../../../../support/site/made';

const reaching = (at: Spot, reach = 0.9): Robots => new Map([...arm(at)].map(([key, r]) => [key, { ...r, reach }]));

/** The fence a click puts there, what is wrong with it, and whether a spot is well inside. */
function fenced(items: readonly Item[], asked: Parameters<typeof click>[2], set = {}) {
  const { site: next, id } = click(site(...items), 'fence', asked, set), now = layout(next), { item: { at, path }, it } = now.items.get(id)!, points = corners(it.path);
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y), has = (p: Spot, by = 0.1) => { const q = into(at, p); return q.x > Math.min(...xs) + by && q.x < Math.max(...xs) - by && q.y > Math.min(...ys) + by && q.y < Math.max(...ys) - by; };
  const wrong = problems(now, asked?.robots ?? new Map()).filter(({ words }) => words.some((w) => typeof w !== 'string' && w.id === id));
  return { at, now, id, own: !!path, closed: isClosed(points), size: [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)], has, wrong, gaps: it.gaps.length };
}

describe('a new fence', () => {
  it('closes round an arm, out of its reach', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI]) {
      const at = flat(2, -1, 0.4), { closed, size, has, wrong } = fenced([], { view: flat(0, 0, yaw), robots: reaching(at) });
      expect([closed, wrong]).toEqual([true, []]);
      for (const side of size) expect(side).toBeGreaterThanOrEqual(2.2 - 0.101);
      expect(has(at, 0.9)).toBe(true);
    }
  });

  it('takes in what it would cut through, and lets a belt go through', () => {
    const { closed, has, wrong, gaps } = fenced([item('bench-1', 1.1, -0.7, Math.PI / 2), item('belt-1', 0, 0.7, 0, { length: 6 })], { robots: reaching(flat()) });
    expect([closed, wrong, gaps]).toEqual([true, [], 1]);
    expect(has(flat(1.1, -0.7), 0.6)).toBe(true);
    expect(has(flat(2.9, 0.7))).toBe(false);
  });

  it('goes round a belt that would run along it', () => {
    const { wrong, has } = fenced([item('belt-1', 0, 1.1, 0, { length: 6 })], { robots: reaching(flat()) });
    expect([wrong, has(flat(0, 1.1), 0.3), has(flat(2.9, 1.1))]).toEqual([[], true, false]);
  });

  it('goes round what is selected instead', () => {
    const mill = item('mill-1', 5, 0), { closed, has, wrong } = fenced([mill], { picked: ['mill-1'], robots: reaching(flat()) });
    expect([closed, wrong, has(mill.at, 0.8), has(flat())]).toEqual([true, [], true, false]);
  });

  it('stays between the walls', () => {
    const { closed, wrong, has } = fenced([item('hall-1', 0, 0, 0, { length: 8, width: 6 })], { robots: reaching(flat(0, 2.3)) });
    expect([closed, wrong, has(flat(0, 2.3))]).toEqual([true, [], true]);
  });

  it('is put where there is room when nobody needs one: beside an arm that has one, or one that goes about', () => {
    const { site: once } = click(site(), 'fence', { robots: reaching(flat()) });
    expect(fenced(once.items, { robots: reaching(flat()) }).closed).toBe(false);
    expect(fenced([], { robots: arm(flat()) }).closed).toBe(false);
  });

  it('is never in anything, whatever stands there', () => {
    const next = rng(5), pick = <T>(all: readonly T[]) => all[Math.floor(next() * all.length)], round: boolean[] = [];
    for (let n = 0; n < 60; n++) {
      const at = flat(), items: Item[] = [];
      for (let i = 0; i < 8; i++) {
        const kind = pick(['bench', 'belt', 'mill', 'rack', 'pallet', 'curve', 'infeed', 'cabinet']), spot = flat(uniform(next, -5, 5), uniform(next, -5, 5), pick([0, 1, 2, 3]) * (Math.PI / 2));
        items.push(item(`${kind}-${i + 1}`, spot.x, spot.y, spot.yaw));
      }
      const robots = reaching(at, uniform(next, 0.5, 1.8)), { wrong, closed, has } = fenced(items, { robots, view: flat(0, 0, pick([0, 1, 2, 3]) * (Math.PI / 2)) });
      expect([n, wrong.filter((p) => p.level === 'wrong').map((p) => p.words)]).toEqual([n, []]);
      if (closed) expect([n, has(at)]).toEqual([n, true]);
      round.push(closed);
    }
    expect(round.filter(Boolean).length).toBeGreaterThan(30);
  });
});
