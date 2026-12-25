/** A second robot like the first beside it on a ready-made stage, as near as its job allows: both get on, and never touch. */
import { describe, expect, it } from 'vitest';
import { StageCheck } from '@/app/collision/stage';
import { stuck } from '@/core/site/check/stuck';
import type { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { pack } from '../../../support/pack';
import { type Member, crewed, opened } from '../../../support/site/crew';

const DEG = Math.PI / 180;

/** What each of them has laid in so many seconds, and what of them touched. */
function works(plant: Plant, crew: readonly Member[], seconds: number): { laid: number[]; met: string[] } {
  const bases = new Map(crew.map((c) => [c.key, c.hand.arm.base])), check = new StageCheck((key) => bases.get(key)!), met = new Set<string>(), laid = crew.map(() => 0), had = crew.map(({ worker }) => !!worker.held);
  for (let i = 0; i < 60 * seconds; i++) {
    plant.advance(1 / 60);
    crew.forEach(({ worker }, k) => { laid[k] += Number(had[k] && !worker.held); had[k] = !!worker.held; });
    if (i % 3) continue;
    const stands = crew.map(({ key, session, hand, worker }) => { hand.rig.grip!.set(worker.gap); return { key, session, q: hand.whole(worker.q), body: null, running: true }; });
    for (const { contact: { a, b } } of check.meetings(check.placed(stands))) met.add(`${a} ↔ ${b}`);
  }
  check.dispose();
  return { laid, met: [...met] };
}

describe.skipIf(!pack)('two robots', () => {
  it.each<[string, string, { x: number; y: number; yaw: number }, Settings]>([
    ['one belt and one pallet', 'packing', { x: 0.47, y: -1.01, yaw: 270 * DEG }, { from: 'belt-4', to: 'pallet-1', stand: 0.5 }],
    ['a machine and past it', 'machining', { x: 0.13, y: 0.89, yaw: 135 * DEG }, { from: 'belt-1', to: 'belt-5', stand: 0.6 }],
  ])('%s: %s', async (_, id, at, set) => {
    const { plant, crew } = await crewed(opened(id), 180, { at, set });
    for (let minute = 0; minute < 2; minute++) {
      const { laid, met } = works(plant, crew, 60);
      expect(met).toEqual([]);
      expect(Math.min(...laid)).toBeGreaterThanOrEqual(2);
    }
  });

  it('that stand too near to each other for that say so, and still never touch', async () => {
    const { plant, crew } = await crewed(opened('storage'), 180, { at: { x: 4.64, y: -2.51, yaw: 135 * DEG }, set: { from: 'pallet-2', to: 'belt-1', stand: 0.6 } }), { met } = works(plant, crew, 40);
    expect(met).toEqual([]);
    expect(stuck(plant).map(({ words }) => words.at(-1))).toEqual([' can’t get past another robot.', ' can’t get past another robot.']);
  });
});
