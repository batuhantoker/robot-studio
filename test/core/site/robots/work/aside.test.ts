/** Where an arm can go to make room for another. */
import { describe, expect, it } from 'vitest';
import { endOf } from '@/core/site/robots/arm/upright';
import { asides } from '@/core/site/robots/work/aside';
import { armAt } from '../../../../support/site/arms';

describe('an arm makes room', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), { stops, folded } = asides(arm), out = (q: readonly number[]) => { const [x, y] = endOf(arm, q).p; return Math.hypot(x, y); };

  it('to every side its first joint gets to, with its tool down', () => {
    const { limits } = arm.chain.joints[0], sides = stops.map(({ out: [q] }) => q);
    for (const q of sides) {
      expect(q[0]).toBeGreaterThanOrEqual(limits[0]);
      expect(q[0]).toBeLessThanOrEqual(limits[1]);
      expect(Math.abs(endOf(arm, q).lean)).toBeLessThan(2e-3);
    }
    expect(new Set(sides.map((q) => Math.round((q[0] * 6) / Math.PI))).size).toBeGreaterThan(9);
  });

  it('as it works, and folded up where it needs less', () => {
    const all = stops.map(({ out: [q] }) => out(q));
    expect(Math.max(...all)).toBeCloseTo(out(arm.ready), 2);
    expect(Math.min(...all)).toBeCloseTo(out(folded!), 2);
    expect(out(folded!)).toBeLessThan(0.75 * out(arm.ready));
  });
});

it('one that goes along a rail has only the places over its work', () => {
  const { stops } = asides(armAt({ x: 0, y: 0, yaw: 0 }, { preset: 'cartesian_gantry' }));
  expect(stops.length).toBeLessThanOrEqual(2);
});
