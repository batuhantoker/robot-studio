/** Who does which spots of a car, by where they stand and where the car stops. */
import { describe, expect, it } from 'vitest';
import { out } from '@/core/site/frames';
import { weldSpots } from '@/core/site/products/car/joints/spots';
import { shareOf } from '@/core/site/robots/line/shares';
import type { Spot } from '@/core/site/types';

const POINTS = weldSpots().map((s) => s.p), LINE: Spot = { x: 3, y: -2, yaw: 0.7 }, at = (x: number, y: number): Spot => out(LINE, { x, y, yaw: 0 });
const ids = (some: readonly number[]) => some.map((i) => weldSpots()[i].id);

describe('sharing out a car', () => {
  it('gives each of two the side they stand on, however the line lies', () => {
    const feet = [at(0, 2.4), at(0, -2.4)], [[left], [right]] = [0, 1].map((me) => shareOf(POINTS, LINE, [0], feet, me));
    expect([left.length, right.length]).toEqual([40, 40]);
    expect(ids(left).every((id) => id.includes('left'))).toBe(true);
    expect(ids(right).every((id) => id.includes('right'))).toBe(true);
  });

  it('gives one that is alone all of it', () => {
    expect(shareOf(POINTS, LINE, [0], [at(0, 2.4)], 0)[0]).toHaveLength(80);
  });

  it('divides a side among those who stand one behind the other', () => {
    const feet = [at(-1, 2.4), at(1, 2.4)], [[rear], [front]] = [0, 1].map((me) => shareOf(POINTS, LINE, [0], feet, me));
    expect(rear.length + front.length).toBe(80);
    expect(Math.max(...rear.map((i) => POINTS[i][0]))).toBeLessThanOrEqual(Math.min(...front.map((i) => POINTS[i][0])));
  });

  it('has each thing done at the stop where it is nearest', () => {
    const [first, second] = shareOf(POINTS, LINE, [-1, 1], [at(0, 2.4), at(0, -2.4)], 0);
    // Where it stops further back its front is before the robot.
    expect(Math.min(...first.map((i) => POINTS[i][0]))).toBeGreaterThanOrEqual(Math.max(...second.map((i) => POINTS[i][0])));
    expect(first.length + second.length).toBe(40);
    expect(Math.min(first.length, second.length)).toBeGreaterThan(5);
  });
});
