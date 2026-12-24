/** The path a robot built from parts starts with: its arm goes out and back on a base that stays put. */
import { describe, expect, it } from 'vitest';
import { defaultPlan, loadPreset, presetsFor } from '@/app/controller/trajectory/presets';
import { Store } from '@/app/state/store';
import type { StudioState } from '@/app/state/types';
import { type Parts, built, halves } from '../../../support/built';
import { pack } from '../../../support/pack';

describe.skipIf(!pack)('paths of a robot built from parts', () => {
  // The PiPER lists its fingers as limbs of their own, the MR-3 mini its linkages.
  it.each<Parts>([
    ['armor-husky', 'ur5e', 'parallel'], ['armor-spot', 'armor-unitree-z1', 'parallel'], ['armor-spot', 'armor-agilex-piper', null], ['armor-husky', 'armor-mr3-mini', null],
  ])('on %s, move %s alone and clear of the base', async (...parts) => {
    const s = await built(...parts), { arm, base } = halves(s), still = base.map((i) => s.home[i]);
    const { waypoints } = defaultPlan(s);
    expect(waypoints.map((w) => base.map((i) => w[i]))).toEqual(waypoints.map(() => still));
    expect(arm.filter((i) => waypoints.some((w) => Math.abs(w[i] - waypoints[0][i]) > 0.02)).length).toBeGreaterThan(4);
    expect(waypoints.map((w) => s.collision!.hit(w))).toEqual(waypoints.map(() => null));
    expect(presetsFor(s, s.defaultFocus)[0].hint).toBe('Every joint of the arm out and back, the base stays put');

    const store = new Store({ focus: s.defaultFocus } as StudioState);
    for (const id of ['square', 'spiral']) {
      loadPreset(store, s, id);
      const { waypoints: path } = store.state;
      expect(path.length).toBeGreaterThan(20);
      expect(path.every((w) => base.every((i) => w[i] === s.home[i]) && !s.collision!.hit(w))).toBe(true);
    }
    s.dispose();
  });
});
