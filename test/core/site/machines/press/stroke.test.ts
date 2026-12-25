import { describe, expect, it } from 'vitest';
import { STROKE } from '@/core/site/machines/press/size';
import { LEAST, MEETS, TOUCHES, downAt, forceAt, rises } from '@/core/site/machines/press/stroke';

const CYCLES = [LEAST, 20, 120];

describe('the stroke of the press', () => {
  it('goes all the way down and back up, without a jump and never faster than the pump lets it', () => {
    for (const cycle of CYCLES) {
      expect([downAt(0, cycle), downAt(MEETS, cycle), downAt(rises(cycle), cycle)].map((v) => +v.toFixed(9))).toEqual([0, STROKE, STROKE]);
      expect(downAt(cycle, cycle)).toBeCloseTo(0, 9);
      for (let t = 0; t < cycle; t += 0.01) expect(Math.abs(downAt(t + 0.01, cycle) - downAt(t, cycle))).toBeLessThan(0.01 * 0.0364);
    }
  });

  it('presses slowly, and only while the tools hold the block', () => {
    for (const cycle of CYCLES) {
      expect(rises(cycle)).toBeGreaterThan(MEETS);
      expect([forceAt(TOUCHES, cycle), forceAt(rises(cycle) + 0.31, cycle)]).toEqual([0, 0]);
      expect(forceAt(MEETS, cycle)).toBeCloseTo(1, 9);
      expect((downAt(MEETS, cycle) - downAt(TOUCHES, cycle)) / (MEETS - TOUCHES)).toBeCloseTo(0.0033, 6);
      for (let t = 0; t < cycle; t += 0.05) expect(forceAt(t, cycle)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});
