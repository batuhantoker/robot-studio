/** A chart's axis. */
import { describe, expect, it } from 'vitest';
import { niceTicks } from '@/ui/widgets/chart/axes';

describe('axis ticks', () => {
  it('covers the data with round steps', () => {
    const t = niceTicks(-3.2, 17.9);
    expect(t[0]).toBeLessThanOrEqual(-3.2);
    expect(t.at(-1)).toBeGreaterThanOrEqual(17.9);
    expect(new Set(t.slice(1).map((v, i) => +(v - t[i]).toFixed(9))).size).toBe(1);
  });

  it('holds still while data moves inside a step', () => {
    expect(niceTicks(0.1, 9.4)).toEqual(niceTicks(0.3, 9.7));
  });

  it('survives a flat signal', () => {
    expect(niceTicks(0, 0).length).toBeGreaterThan(0);
    expect(niceTicks(5, 5).every(Number.isFinite)).toBe(true);
  });
});
