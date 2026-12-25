/** What a gripper is given to carry, and what lies about for it to take: both have to go between its jaws. */
import { describe, expect, it } from 'vitest';
import { partWidths, taskObject } from '@/core/task/objects';

const JAWS = { min: 0, max: 0.05, rest: 0.05 };

describe('things for a gripper', () => {
  it.each([[0.02, JAWS], [0.04, JAWS], [0.2, JAWS], [0.04, { min: 0.015, max: 0.087, rest: 0.02 }]])('of size %s are narrower than its jaws open', (size, grip) => {
    const { hold, open, size: [w] } = taskObject('parallel', size, grip)!;
    expect(hold).toBe(w);
    expect(hold).toBeGreaterThan(grip.min);
    expect(open).toBeGreaterThan(hold + 0.005);
    expect(open).toBeLessThanOrEqual(grip.max);
  });

  it('lie about as wide as jaws can take them, at most', () => {
    const [least, most] = partWidths(taskObject('parallel', 0.04, JAWS)!, JAWS);
    expect(least).toBe(0);
    expect(most).toBeCloseTo(0.03, 9);
  });

  it('are wider than the lip of a cup, on every side', () => {
    const s = 0.04, cup = { min: 0, max: s, rest: s, takes: 'top' }, carton = taskObject('suction', s, cup)!, [least, most] = partWidths(carton, cup);
    // The lip reaches 0.78 of the size out from its middle.
    expect(Math.min(carton.size[0], carton.size[1]) / 2).toBeGreaterThan(0.78 * s);
    expect(least / 2).toBeGreaterThan(0.78 * s);
    expect(most).toBe(Infinity);
  });
});
