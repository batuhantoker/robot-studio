/** The targets a robot built from parts starts IK with: its arm can be dragged, whatever limbs it lists. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { type Parts, stageBuilt } from '../../../support/built';
import { pack } from '../../../support/pack';

describe.skipIf(!pack)('IK on a robot built from parts', () => {
  // The PiPER lists its fingers as limbs of their own, the MR-3 mini its linkages.
  it.each<Parts>([['armor-husky', 'ur5e', 'parallel'], ['armor-spot', 'armor-agilex-piper', null], ['armor-husky', 'armor-mr3-mini', null]])('on %s, the target of the %s can be dragged', async (...parts) => {
    const { studio, store, s, settle, play } = await stageBuilt(...parts), focus = s.defaultFocus;
    const drag = async (limb: number, by: Vec3) => {
      store.set({ targets: store.state.targets.map((t, i) => (t && i === limb ? (t.map((v, k) => v + by[k]) as Vec3) : t)) });
      const { success } = studio.ik.result!;
      play(60);
      await settle();
      return success;
    };
    store.set({ mode: 'ik' });
    expect(await drag(focus, [0, 0.03, 0.03])).toBe(true);
    expect(await drag(focus, [0, -0.05, 0])).toBe(true);
    const other = s.limbs.findIndex((l, i) => l.role && i !== focus);
    if (other < 0) return;
    store.set({ focus: other });
    expect(await drag(other, [0, 0.02, 0.01])).toBe(true);
  });
});
