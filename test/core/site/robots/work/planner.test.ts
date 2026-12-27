/** What a planner makes of its moments to think. */
import { describe, expect, it } from 'vitest';
import type { Stop } from '@/core/site/robots/arm/types';
import { Planner } from '@/core/site/robots/work/planner';
import { Plant } from '@/core/site/run/plant';
import { armAt } from '../../../../support/site/arms';
import { site } from '../../../../support/site/made';

describe('a thought that takes many moments', () => {
  it('comes to its end, though what was found shut at its start is long ago by then', () => {
    const plant = new Plant(site()), arm = armAt({ x: 0, y: 0, yaw: 0 }), planner = new Planner(plant, { ...arm, touches: () => true }), at = (first: number): Stop => ({ out: [[first, ...arm.ready.slice(1)]], lean: 0 });
    const from = at(-0.5), to = at(0.5);
    let moments = 0, says: unknown;
    while (says === undefined && moments < 100) {
      planner.begins();
      says = planner.trip(from, to, { gap: 0.1 });
      // So much later that all would be tried again, had it begun anew.
      plant.advance(5);
      moments++;
    }
    expect(says).toBeNull();
    expect(moments).toBeGreaterThan(5);
    expect(moments).toBeLessThan(20);
  });

  it('and the next one tries again', () => {
    const plant = new Plant(site()), arm = armAt({ x: 0, y: 0, yaw: 0 }), from: Stop = { out: [[-0.5, ...arm.ready.slice(1)]], lean: 0 }, to: Stop = { out: [[0.5, ...arm.ready.slice(1)]], lean: 0 };
    let shut = true;
    const planner = new Planner(plant, { ...arm, touches: () => shut }), asks = () => { for (let i = 0; ; i++) { planner.begins(); const leg = planner.trip(from, to, { gap: 0.1 }); if (leg !== undefined || i > 100) return leg; } };
    expect(asks()).toBeNull();
    shut = false;
    expect(asks()).toBeNull();
    plant.advance(5);
    expect(asks()).toBeTruthy();
  });
});
