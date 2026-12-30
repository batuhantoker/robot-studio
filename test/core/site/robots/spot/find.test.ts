/** Places where a robot finds its way to everything and back, and why there are none. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import type { Solid } from '@/core/site/kind';
import { find } from '@/core/site/robots/spot/find';
import { Floor } from '@/core/site/robots/spot/floor';
import type { Place } from '@/core/site/robots/spot/look';
import { type Need, needsOf } from '@/core/site/robots/spot/needs';
import { Plant } from '@/core/site/run/plant';
import type { Item, Settings, Spot } from '@/core/site/types';
import { armAt, away, feed, runs, staffed } from '../../../../support/site/arms';
import { item, site } from '../../../../support/site/made';

const FAR: Spot = { x: 2.5, y: -2, yaw: 0 }, FOOT = { x: 0, y: 0, wide: 0.2 }, ACROSS = { from: 'belt-1', to: 'belt-2' };

interface Asked {
  set?: Settings;
  lifts?: number | null;
  /** So many places are enough. */
  many?: number;
  bad?: Place[];
  /** What it is to bring, made from the first thing that it would. */
  needs?(one: Need): Need[];
  /** Whether it is stuck at a place, with that in its hand, while so many things lie about. */
  jams?(to: Place, held: Solid | undefined, lying: number): boolean;
}

const stageOf = (items: Item[], set: Settings) => ({ ...site(...items), robots: [{ key: 'main', at: FAR, set }] }), needsIn = (items: Item[], set: Settings = ACROSS): Need[] => needsOf(new Plant(stageOf(items, set)), 'main', 200);

/** `most` is how many goods lay round it at a time as it looked for its way. */
function search(items: Item[], { set = ACROSS, lifts = null, many = 3, bad, needs, jams = () => false }: Asked = {}): { found: Place[]; why: string; most: number } {
  const plant = new Plant(stageOf(items, set)), asks = needsIn(items, set), arm = armAt(FAR, { lifts }), { touches } = arm;
  let most = 0, there: Place = { at: FAR, stand: 0 };
  arm.touches = (q, solids, gap, held) => {
    const lying = solids.filter((s) => s.part === 'good').length;
    most = Math.max(most, lying);
    return jams(there, held, lying) || touches(q, solids, gap, held);
  };
  const all = find(plant, { arm, foot: FOOT, up: 0, bolted: true }, needs?.(asks[0]) ?? asks, new Floor(plant.layout, new Map(), FAR, new Set(Object.values(set).map(String))), there, (to) => {
    arm.base = { R: rodrigues([0, 0, 1], to.at.yaw), p: [to.at.x, to.at.y, to.stand] };
    there = to;
  }, bad);
  const found: Place[] = [];
  while (found.length < many) {
    const next = all.next();
    if (next.done) return { found, why: next.value, most };
    found.push(next.value);
  }
  return { found, why: '', most };
}

const off = (a: Place, b: Place): number => Math.max(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y), Math.abs(a.stand - b.stand));

describe('a robot that stands too far off', () => {
  it('finds places where it gets on with its work', () => {
    const items = [...feed(8), ...away(2, 0.4, 0.5)], { found } = search(items);
    expect(found.length).toBe(3);
    for (const { at, stand } of found) {
      expect(runs(staffed(items, { at, set: ACROSS, arm: { up: stand } }), 90).tally.of('main').parts).toBeGreaterThan(5);
    }
    for (const a of found) for (const b of found) if (a !== b) expect(off(a, b)).toBeGreaterThan(0.24);
  });

  it('also right beside one where it can’t move, but not beside one that is known to be bad', () => {
    const items = [...feed(8), ...away(2, 0.4, 0.5)], [first] = search(items, { many: 1 }).found;
    const [next] = search(items, { many: 1, jams: (to) => off(to, first) < 0.1 || off(to, first) > 0.24 }).found, [other] = search(items, { many: 1, bad: [first] }).found;
    expect(off(next, first)).toBeLessThan(0.24);
    expect(off(other, first)).toBeGreaterThan(0.149);
  });

  it('not where it never gets to one of them, but one that others hem in can wait', () => {
    // Five in a row so far apart, each with those beside it that go after it.
    const row = (step: number) => (one: Need): Need[] => Array.from({ length: 5 }, (_, i) => ({ ...one, lies: { ...one.lies, x: one.lies.x - step * i }, good: { ...one.good, id: `${i}` } }))
      .map((n, i, all) => ({ ...n, beside: all.slice(i + 1).map(({ good, lies }) => ({ ...good, at: lies })) }));
    const items = [...feed(8), ...away(2, 0, 0.5)], apart = { many: 1, needs: row(0.12) }, [first] = search(items, apart).found, third = needsIn(items)[0].lies.x - 0.24, isIt = (held?: Solid) => !!held && Math.abs(held.at.x - third) < 0.02;
    const [next] = search(items, { ...apart, jams: (to, held) => off(to, first) < 0.01 && isIt(held) }).found;
    expect(off(next, first)).toBeGreaterThan(0.149);
    // The one that it is stuck with is tried first from the next place on.
    const tried: number[] = [], watched = (one: Need): Need[] => row(0.12)(one).map((n, i) => Object.defineProperty(n, 'there', { get: () => (tried.push(i), []) }));
    search(items, { ...apart, needs: watched, jams: (_, held) => isIt(held) });
    expect([tried.indexOf(2) > 0, new Set(tried.slice(tried.indexOf(2)))]).toEqual([true, new Set([2])]);
    expect(search(items, { ...apart, jams: (_, held, lying) => !!held && lying > 3 }).found).toEqual([first]);
    // Side by side none of them comes out first.
    expect(search(items, { many: 1, needs: row(0.1) })).toMatchObject({ found: [], why: 'Finds no way from Belt to Belt 2' });
  });

  it('also where it fills a bench to the last place', () => {
    const bench = item('bench-1', 0.1, -0.4, -Math.PI / 2, { length: 0.6, depth: 0.6, height: 0.7 }), set = { from: 'belt-1', to: 'bench-1' }, { found, most } = search([...feed(4), bench], { set, many: 1 });
    expect(found.length).toBe(1);
    // The last one goes between all the others, and each before it between those that lie there by then.
    expect(most).toBe(14);
    expect(search([...feed(4), bench], { set, many: 1, jams: (to, _, lying) => lying === 5 && off(to, found[0]) < 0.01 }).found).not.toEqual(found);
    const [{ at, stand }] = found, plant = runs(staffed([...feed(4), bench], { at, set, arm: { up: stand } }), 200);
    expect(plant.places(plant.on('belt-1')[0], 'bench-1')).toEqual([]);
    expect(plant.on('bench-1').length).toBe(15);
  });

  it('or says why it finds none', () => {
    expect(search([...feed(), ...away(2, 0.4, 0.5)], { lifts: 0.5 })).toMatchObject({ found: [], why: 'A metal block is too heavy for it' });
    expect(search([...feed(), ...away(2, 4, 0.5)])).toMatchObject({ found: [], why: 'Can’t reach Belt and Belt 2 from one place' });
    const lanes = [-1.4, 0.6, 2.6].map((y, i) => item(`lane-${i + 1}`, 0, 0, 0, { width: 2 }, [[-4, y], [4, y]]));
    expect(search([...feed(), ...away(2, 0.4, 0.5), ...lanes]).why).toBe('There is no room for it where it could do that');
  });
});
