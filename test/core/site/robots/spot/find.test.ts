/** Places where a robot finds its way to everything and back, and why there are none. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { type Fit, find } from '@/core/site/robots/spot/find';
import { Floor } from '@/core/site/robots/spot/floor';
import type { Place } from '@/core/site/robots/spot/look';
import { needsOf } from '@/core/site/robots/spot/needs';
import { Plant } from '@/core/site/run/plant';
import type { Item, Settings, Spot } from '@/core/site/types';
import { armAt, away, feed, runs, staffed } from '../../../../support/site/arms';
import { item, site } from '../../../../support/site/made';

const FAR: Spot = { x: 2.5, y: -2, yaw: 0 }, FOOT = { x: 0, y: 0, wide: 0.2 }, ACROSS = { from: 'belt-1', to: 'belt-2' };

/** `most` is how many goods lay round it at a time as it looked for its way. It can't move at a place that is `tight`. */
function search(items: Item[], set: Settings = ACROSS, lifts: number | null = null, many = 3, tight: (to: Place) => boolean = () => false): { found: Fit[]; why: string; most: number } {
  const stage = { ...site(...items), robots: [{ key: 'main', at: FAR, set }] }, plant = new Plant(stage), arm = armAt(FAR, { lifts }), { touches } = arm;
  let most = 0, stuck = false;
  arm.touches = (q, solids, gap, held) => { most = Math.max(most, solids.filter((s) => s.part === 'good').length); return stuck || touches(q, solids, gap, held); };
  const all = find(plant, { arm, foot: FOOT, up: 0, bolted: true }, needsOf(new Plant(stage), 'main', 200), new Floor(plant.layout, new Map(), FAR, new Set(Object.values(set).map(String))), { at: FAR, stand: 0 }, ({ at, stand }) => {
    arm.base = { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, stand] };
    stuck = tight({ at, stand });
  });
  const found: Fit[] = [];
  while (found.length < many) {
    const next = all.next();
    if (next.done) return { found, why: next.value, most };
    found.push(next.value);
  }
  return { found, why: '', most };
}

describe('a robot that stands too far off', () => {
  it('finds places where it gets on with its work', () => {
    const items = [...feed(8), ...away(2, 0.4, 0.5)], { found } = search(items);
    expect(found.length).toBe(3);
    for (const { at, stand, takes } of found) {
      expect(takes).toBeGreaterThan(1);
      expect(takes).toBeLessThan(15);
      expect(runs(staffed(items, { at, set: ACROSS, arm: { up: stand } }), 90).tally.of('main').parts).toBeGreaterThan(5);
    }
    for (const a of found) for (const b of found) if (a !== b) expect(Math.max(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y), Math.abs(a.stand - b.stand))).toBeGreaterThan(0.24);
  });

  it('also right beside one where it can’t move', () => {
    const items = [...feed(8), ...away(2, 0.4, 0.5)], off = (a: Place, b: Place) => Math.max(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y), Math.abs(a.stand - b.stand));
    const [first] = search(items, ACROSS, null, 1).found, [next] = search(items, ACROSS, null, 1, (to) => off(to, first) < 0.1 || off(to, first) > 0.24).found;
    expect(off(next, first)).toBeLessThan(0.24);
  });

  it('also where it fills a bench to the last place', () => {
    const bench = item('bench-1', 0.1, -0.4, -Math.PI / 2, { length: 0.6, depth: 0.6, height: 0.7 }), set = { from: 'belt-1', to: 'bench-1' }, { found, most } = search([...feed(4), bench], set, null, 1);
    expect(found.length).toBe(1);
    // The last one goes between all the others.
    expect(most).toBe(14);
    const [{ at, stand }] = found, plant = runs(staffed([...feed(4), bench], { at, set, arm: { up: stand } }), 200);
    expect(plant.places(plant.on('belt-1')[0], 'bench-1')).toEqual([]);
    expect(plant.on('bench-1').length).toBe(15);
  });

  it('or says why it finds none', () => {
    expect(search([...feed(), ...away(2, 0.4, 0.5)], ACROSS, 0.5)).toMatchObject({ found: [], why: 'A metal block is too heavy for it' });
    expect(search([...feed(), ...away(2, 4, 0.5)])).toMatchObject({ found: [], why: 'Can’t reach Belt and Belt 2 from one place' });
    const lanes = [-1.4, 0.6, 2.6].map((y, i) => item(`lane-${i + 1}`, 0, 0, 0, { width: 2 }, [[-4, y], [4, y]]));
    expect(search([...feed(), ...away(2, 0.4, 0.5), ...lanes]).why).toBe('There is no room for it where it could do that');
  });
});
