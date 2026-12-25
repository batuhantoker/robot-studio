import { describe, expect, it } from 'vitest';
import { LATHE, TURRET, doorAt, onSlope } from '@/core/site/machines/lathe/size';

describe('the lathe’s measures', () => {
  it('has a bed that falls towards the door at 45 degrees', () => {
    const [axis, down, out] = [onSlope(0, 0), onSlope(1, 0), onSlope(0, 1)];
    expect(axis).toEqual(LATHE.axis);
    expect([down.x - axis.x, down.z - axis.z, out.x - axis.x, out.z - axis.z].map((v) => +v.toFixed(4))).toEqual([0.7071, -0.7071, 0.7071, 0.7071]);
  });

  it('has a door that covers the opening, and leaves all of it free', () => {
    const [from, to] = LATHE.opening, shut = doorAt(0), open = doorAt(1);
    expect([shut[0] < from, shut[1] >= to]).toEqual([true, true]);
    expect(open[1]).toBeCloseTo(from, 9);
    expect(open[0]).toBeGreaterThan(LATHE.over[0]);
    expect(open[1] - open[0]).toBeCloseTo(shut[1] - shut[0], 9);
  });

  it('has room for the turret between bed and roof, wherever it goes', () => {
    const rest = onSlope(-TURRET.rest.off, 0);
    expect(TURRET.r).toBeLessThan(LATHE.bed);
    expect(rest.z + TURRET.r).toBeLessThan(LATHE.lintel);
    expect(rest.x - TURRET.r).toBeGreaterThan(LATHE.back);
  });
});
