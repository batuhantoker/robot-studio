/** A second robot like the first beside it on a ready-made stage, as near as its job allows: both get on, and never touch. */
import { describe, expect, it } from 'vitest';
import { StageCheck } from '@/app/collision/stage';
import { pack } from '../../../support/pack';
import { crewed } from '../../../support/site/crew';

const SECONDS = 60, DEG = Math.PI / 180;

describe.skipIf(!pack)('two robots', () => {
  it.each([
    ['one belt and one pallet', 'packing', { x: 0.58, y: -1.19, yaw: 270 * DEG }, { from: 'belt-4', to: 'pallet-1', stand: 0.5 }, 3],
    ['one belt, a pallet each', 'packing', { x: 0.59, y: -2.91, yaw: 270 * DEG }, { from: 'belt-4', to: 'pallet-2', stand: 0.5 }, 2],
    ['a machine and past it', 'machining', { x: 0.13, y: 0.89, yaw: 135 * DEG }, { from: 'belt-1', to: 'belt-5', stand: 0.6 }, 2],
    // Bent over the same pallet, one has to put its carton back for the other to get out.
    ['one pallet and one belt', 'storage', { x: 4.66, y: -2.63, yaw: 90 * DEG }, { from: 'pallet-2', to: 'belt-1', stand: 0.6 }, 1],
  ])('%s: %s', async (_, id, at, set, least) => {
    const { plant, crew } = await crewed(id, 100, { at, set }), bases = new Map(crew.map((c) => [c.key, c.hand.arm.base])), check = new StageCheck((key) => bases.get(key)!), met = new Set<string>(), laid = crew.map(() => 0), had = crew.map(() => false);
    for (let i = 0; i < 60 * SECONDS; i++) {
      plant.advance(1 / 60);
      crew.forEach(({ worker }, k) => { laid[k] += Number(had[k] && !worker.held); had[k] = !!worker.held; });
      if (i % 3) continue;
      const stands = crew.map(({ key, session, hand, worker }) => { hand.rig.grip!.set(worker.gap); return { key, session, q: hand.whole(worker.q), body: null, running: true }; });
      for (const { contact: { a, b } } of check.meetings(check.placed(stands))) met.add(`${a} ↔ ${b}`);
    }
    check.dispose();
    expect([...met]).toEqual([]);
    expect(Math.min(...laid)).toBeGreaterThanOrEqual(least);
  });
});
