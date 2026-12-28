/** Another arm in the place of a robot: what it brings there and what it costs, or why it can't do the job. */
import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { type Able, type Attempt, isAble, tried, trouble, withArm } from '@/app/site/compare/tried';
import type { Did } from '@/app/site/trial/counts';
import { jobOn } from '@/app/site/trial/spot';
import type { Site } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { away, feed } from '../../../support/site/arms';
import { item, site } from '../../../support/site/made';

const catalog = { robots } as Catalog;
const stage = (to: Site['items'], goal: string): Site => ({ ...site(...feed(8), ...to), robots: [{ key: 'main', entry: 'cad:armor-ur10e&tool=parallel', at: { x: 3, y: -3, yaw: 0 }, set: { from: 'belt-1', to: goal } }] });
const PALLET = stage([item('pallet-1', 1.1, 0.6, 0, { load: 'none', swap: true })], 'pallet-1');
const attempt = (its: Site, arm: string): Attempt => ({ site: its, key: 'main', arm, tool: 'parallel', needs: jobOn(its, 'main'), minutes: 10 });

it('has the job and the tool, and everybody else stays who they are', () => {
  const its = stage([], 'belt-2'), two: Site = { ...its, robots: [...its.robots!, { key: 'r2', entry: 'cad:x', at: { x: 1, y: 2, yaw: 3 } }] };
  expect(withArm(two, 'main', 'armor-kuka-kr16', 'vacuum_pad').robots).toEqual([{ ...two.robots![0], entry: 'cad:armor-kuka-kr16&tool=vacuum_pad' }, two.robots![1]]);
});

describe('what keeps it from the job', () => {
  const did = (id: string, more: Partial<Did> = {}): Did => ({ id, name: id.toUpperCase(), parts: 9, works: 0.5, waits: 0.5, blocked: 0, off: 0, says: '', ...more }), touch = { robot: 'R2', part: 'forearm', touches: 'Fence', at: 3 };
  it('is what it runs into itself, or what is in its way, but not a stage that is full', () => {
    const full = did('main', { waits: 0, blocked: 0.5, says: 'Pallet is full' });
    expect(trouble({ robots: [full, did('r2')], touches: [touch] }, 'main')).toBeNull();
    expect(trouble({ robots: [full, did('r2')], touches: [touch] }, 'r2')).toBe('Touches Fence with its forearm');
    expect(trouble({ robots: [did('main', { says: 'Can’t reach Belt', stuck: true })], touches: [] }, 'main')).toBe('Can’t reach Belt');
  });
});

describe.skipIf(!pack)('an arm of the library', () => {
  it('has a place, a pace and a price', async () => {
    fetchFromPack();
    const got = await Promise.all([tried(attempt(stage(away(2, 0.6, 0.5), 'belt-2'), 'armor-doosan-m1013'), catalog), tried(attempt(PALLET, 'armor-ur10e'), catalog)]);
    expect(got.map((t) => (isAble(t) ? 'able' : t.why))).toEqual(['able', 'able']);
    // One comes every 8 s, whether they leave the stage or pile up on it, and a few lay there already.
    expect(got.map((t) => t.title)).toEqual(['Doosan Robotics M1013', 'Universal Robots UR10e']);
    for (const { rate, works, place, parts, cost } of got as Able[]) {
      expect(Math.abs(rate - 450)).toBeLessThan(25);
      expect(works).toBeGreaterThan(0.2);
      expect(parts.map((p) => p.id)).toEqual(['arm', 'tool', ...(place.stand ? ['stand'] : [])]);
      expect(cost.low).toBeGreaterThan(45000);
    }
  });

  it('says why it can’t do it', async () => {
    fetchFromPack();
    expect(await tried(attempt(stage(away(2, 6, 0.5), 'belt-2'), 'armor-kuka-kr16'), catalog)).toEqual({ arm: 'armor-kuka-kr16', title: 'KUKA KR 16-2', why: 'Can’t reach Belt and Belt 2 from one place' });
    expect(await tried(attempt(PALLET, 'armor-doosan-m1013'), catalog)).toMatchObject({ why: 'Finds no way from Belt to Pallet' });
  });
});
