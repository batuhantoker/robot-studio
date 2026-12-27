/** Where an arm could stand for its job, as far as that shows from how far out and how high everything is. */
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { lengthOf } from '@/core/site/robots/arm/ready';
import { Floor } from '@/core/site/robots/spot/floor';
import { placesFor } from '@/core/site/robots/spot/look';
import { needsOf } from '@/core/site/robots/spot/needs';
import { Plant } from '@/core/site/run/plant';
import type { Item, Settings, Spot } from '@/core/site/types';
import { armAt, away, feed } from '../../../../support/site/arms';
import { item, site } from '../../../../support/site/made';

const ORIGIN: Spot = { x: 0, y: 0, yaw: 0 }, FOOT = { x: 0, y: 0, wide: 0.2 }, ACROSS = { from: 'belt-1', to: 'belt-2' };

function look(items: Item[], given = ORIGIN, set: Settings = ACROSS, bolted = true) {
  const stage = { ...site(...items), robots: [{ key: 'main', at: given, set }] }, needs = needsOf(new Plant(stage), 'main', 90), arm = armAt(ORIGIN);
  return { needs, arm, ...placesFor({ arm, foot: FOOT, up: 0, bolted }, needs, new Floor(layout(stage), new Map(), given, new Set(['belt-1', 'belt-2'])), { at: given, stand: 0.5 }) };
}

describe('places for a robot', () => {
  it('get it to everything, and the one it has comes first', () => {
    const { places, gets, needs, arm } = look([...feed(), ...away(2, 0.4, 0.5)]), long = lengthOf(arm, arm.ready);
    expect(gets).toBe(true);
    expect(places[0]).toEqual({ at: ORIGIN, stand: 0.5 });
    expect(places.length).toBeGreaterThan(50);
    for (const { at } of places.slice(1)) for (const { lies, places: goes } of needs) for (const all of [[lies], goes]) expect(Math.min(...all.map((p) => Math.hypot(p.x - at.x, p.y - at.y)))).toBeLessThan(long);
  });

  it('are on a grid, on a stand no higher than one can be, and turned by an eighth of a square at the least', () => {
    const { places } = look([...feed(), ...away(2, 0.4, 0.5)]);
    for (const { at, stand } of places.slice(1)) {
      for (const v of [at.x * 10, at.y * 10, stand * 10, (at.yaw * 180) / Math.PI / 15]) expect(Math.abs(v - Math.round(v))).toBeLessThan(1e-9);
      expect(stand).toBeGreaterThanOrEqual(0);
      expect(stand).toBeLessThanOrEqual(1.2);
    }
    expect(new Set(places.map((p) => p.stand)).size).toBeGreaterThan(3);
    expect(look([...feed(), ...away(2, 0.4, 0.5)], ORIGIN, ACROSS, false).places.slice(1).every((p) => p.stand === 0)).toBe(true);
  });

  it('are none where one thing is too far from the other, and none it has where something stands', () => {
    const { places, gets } = look([...feed(), ...away(2, 4, 0.5)]);
    expect([places.length, gets]).toEqual([1, false]);
    const there = look([...feed(), ...away(2, 0.4, 0.5), item('bench-1', 0, 0, 0, { length: 1.2 })]);
    expect(there.places.some(({ at }) => Math.hypot(at.x, at.y) < 0.2)).toBe(false);
    expect(there.gets).toBe(true);
  });

  it('are the same on a stage that is turned round', () => {
    const turn = ({ at, ...rest }: Item): Item => ({ ...rest, at: { x: -at.x, y: -at.y, yaw: at.yaw + Math.PI } }), items = [...feed(), ...away(2, 0.4, 0.5)];
    const one = look(items).places, other = look(items.map(turn)).places;
    expect(Math.abs(other.length - one.length)).toBeLessThan(one.length / 20);
    const near = other.filter(({ at, stand }) => one.some((p) => Math.hypot(p.at.x + at.x, p.at.y + at.y) < 1e-6 && p.stand === stand));
    expect(near.length).toBeGreaterThan(0.9 * other.length);
  });
});
