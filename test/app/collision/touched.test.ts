/** Two robots that touch already: how close a step may bring them. */
import { describe, expect, it } from 'vitest';
import { closest, stopper } from '@/app/collision/touched';

const touch = (robot: string, dist?: number) => ({ a: 'hand', b: `${robot} · arm`, robot, dist });
const stops = (before: number | undefined, after: number) => !!stopper([touch('r2', before)])([touch('r2', after)]);

describe('a robot that touches another already', () => {
  it('may settle or take a step while a little air is left between them', () => {
    expect(stops(0.0019, 0.0006)).toBe(false);
    expect(stops(0.0019, 0.0004)).toBe(true);
    expect(stops(0.0019, -0.05)).toBe(true);
  });

  it('only gets out from where there is less, or none', () => {
    for (const air of [0.0003, 0, -0.001, -0.002]) {
      expect(stops(air, air)).toBe(false);
      expect(stops(air, air + 0.0001)).toBe(false);
      expect(stops(air, air - 0.0001)).toBe(true);
    }
  });

  it('goes any way from deep inside it, or where nobody measured', () => {
    expect(stops(-0.02, -0.05)).toBe(false);
    expect(stops(-Infinity, -Infinity)).toBe(false);
    expect(stops(undefined, -0.05)).toBe(false);
  });

  it('does not creep into it in half an hour of pushing', () => {
    let air = 0.0012;
    for (let frame = 0; frame < 30 * 60 * 60; frame++) air = closest(air);
    expect(air).toBeGreaterThan(0.0003);
  });

  it('still stops before a third, and for one that touches nobody yet', () => {
    expect(stopper([touch('r2', 0.001)])([touch('r2', 0.001), touch('r3', 0.0019)])).toMatchObject({ robot: 'r3' });
    expect(stopper([])([touch('r2')])).toMatchObject({ robot: 'r2' });
    expect(stopper([touch('r2', 0.001)])([])).toBeNull();
  });
});
