/** The table of grips as a whole: complete for every catalog hand, and it builds the way the app loads it. */
import { describe, expect, it } from 'vitest';
import { GraspController } from '@/app/modes/motion/grasp/controller';
import { presetsFor } from '@/core/motion/presets';
import { GRASPS } from '@/core/prosthesis/hands/table';
// @ts-expect-error plain JS fetch scripts
import { PROSTHESES } from '../../../../scripts/robots/prosthetics/catalog/index.mjs';

describe('hand grasps', () => {
  it('loads the way the app does: the table builds at import and the controller resolves', () => {
    expect(typeof GraspController).toBe('function');
    expect(Object.keys(GRASPS).length).toBeGreaterThan(0);
  });

  it('gives every grasp a stand and a closing order over digits it defines', () => {
    for (const grasps of Object.values(GRASPS)) {
      for (const g of grasps) {
        expect(g.stand.at).toHaveLength(3);
        for (const d of g.order.flat()) expect(g.digits[d]).toBeDefined();
      }
    }
  });

  it('gives every catalog hand something to do, and names no others', () => {
    const ids = PROSTHESES.map((h: { id: string }) => h.id);
    expect(Object.keys(GRASPS).sort()).toEqual([...ids].sort());
    for (const id of ids) expect(GRASPS[id].length).toBeGreaterThan(0);
  });

  it('leaves a hand no generic motions: a joint wave is not something a hand does', () => {
    expect(presetsFor({ joints: [], limbs: [] }, [], 'hand')).toEqual([]);
  });
});
