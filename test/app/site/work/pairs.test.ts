/** A second robot like the first beside it on a ready-made stage, as near as its job allows: both get on, and never touch. */
import { describe, expect, it } from 'vitest';
import { StageCheck } from '@/app/collision/stage';
import type { Catalog } from '@/app/library/catalog';
import type { Member } from '@/app/site/trial/crew';
import { opened } from '@/app/site/trial/open';
import { stuck } from '@/core/site/check/stuck';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Plant } from '@/core/site/run/plant';
import type { Settings, Spot } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';

const DEG = Math.PI / 180;

/** A ready-made stage with another robot like the one that works there. */
function beside(id: string, at: Spot, set: Settings) {
  fetchFromPack();
  const site = siteOf(READY.find((r) => r.id === id)!, 'x'), [first] = site.robots!;
  return opened({ ...site, robots: [first, { ...first, key: 'r2', at, set: { ...set, tool: first.set!.tool } }] }, { robots } as Catalog);
}

/** What each of them has laid in so many seconds, and what of them touched. */
function works(plant: Plant, crew: readonly Member[], seconds: number): { laid: number[]; met: string[] } {
  const bases = new Map(crew.map((c) => [c.key, c.at])), check = new StageCheck((key) => bases.get(key)!), met = new Set<string>(), workers = crew.map((c) => plant.team.worker(c.key)!), laid = crew.map(() => 0), had = workers.map((w) => !!w.held);
  for (let i = 0; i < 60 * seconds; i++) {
    plant.advance(1 / 60);
    workers.forEach(({ held }, k) => { laid[k] += Number(had[k] && !held); had[k] = !!held; });
    if (i % 3) continue;
    const stands = crew.map(({ key, session, hand }, k) => { hand!.rig.grip!.set(workers[k].gap); return { key, session, q: hand!.whole(workers[k].q), body: null, running: true }; });
    for (const { contact: { a, b } } of check.meetings(check.placed(stands))) met.add(`${a} ↔ ${b}`);
  }
  check.dispose();
  return { laid, met: [...met] };
}

describe.skipIf(!pack)('two robots', () => {
  it.each<[string, string, Spot, Settings]>([
    ['one belt and one pallet', 'packing', { x: 0.47, y: -1.01, yaw: 270 * DEG }, { from: 'belt-4', to: 'pallet-1', stand: 0.5 }],
    ['a machine and past it', 'machining', { x: 0.13, y: 0.89, yaw: 135 * DEG }, { from: 'belt-1', to: 'belt-5', stand: 0.6 }],
  ])('%s: %s', async (_, id, at, set) => {
    const { plant, crew } = await beside(id, at, set);
    for (let minute = 0; minute < 2; minute++) {
      const { laid, met } = works(plant, crew, 60);
      expect(met).toEqual([]);
      expect(Math.min(...laid)).toBeGreaterThanOrEqual(2);
    }
  });

  it('that stand too near to each other for some of it bring the rest, say so, and still never touch', async () => {
    const { plant, crew } = await beside('storage', { x: 4.64, y: -2.51, yaw: 135 * DEG }, { from: 'pallet-2', to: 'belt-1', stand: 0.6 }), first = works(plant, crew, 60), then = works(plant, crew, 15);
    expect([...first.met, ...then.met, ...then.laid]).toEqual([0, 0]);
    expect(crew.every(({ key }) => plant.tally.of(key).parts > 20)).toBe(true);
    expect(stuck(plant).map(({ words }) => words.at(-1))).toContain(' can’t get past another robot.');
  });
});
