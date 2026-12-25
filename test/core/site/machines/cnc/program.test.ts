import { describe, expect, it } from 'vitest';
import { type Line, left, onward, reached, timed, wasCutting } from '@/core/site/machines/cnc/program';
import type { Vec3 } from '@/core/math/linear/vec';

const FROM: Vec3 = [0, 0, 0.3];
const LINES: Line[] = [
  { to: [0.2, 0, 0.3], how: 'over', tool: 0 },
  { to: [0.2, 0.1, 0.1], how: 'cut', tool: 0 },
  { to: [0.2, 0.1, 0.05], how: 'cut', tool: 0, feed: 0.5 },
  { to: [0.2, 0.1, 0.3], how: 'over', tool: 0 },
  { to: [0.2, 0.1, 0.3], how: 'change', tool: 1 },
  { to: [0, 0, 0.3], how: 'cut', tool: 1 },
];
const PACE = { change: 3, over: 0.4 };
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);

describe('a program', () => {
  it('fills the time that is set, and hurries over what is not cutting only when it has to', () => {
    for (const total of [5, 20, 45, 600]) {
      const { seconds } = timed(FROM, LINES, total, PACE), idle = sum(seconds.filter((_, i) => LINES[i].how !== 'cut'));
      expect(sum(seconds)).toBeCloseTo(total, 9);
      expect(idle).toBeLessThanOrEqual(total / 2 + 1e-9);
      if (total > 20) expect(seconds[4]).toBeCloseTo(3, 9);
      // Half the feed, twice the time for its length.
      expect(seconds[2] / 0.05).toBeCloseTo((2 * seconds[1]) / Math.hypot(0.1, 0.2), 9);
    }
  });

  it('comes to its end when its time is up, in steps of any length', () => {
    const p = timed(FROM, LINES, 20, PACE);
    for (const dt of [1 / 240, 1 / 30, 0.7, 6]) {
      let line = 0, t = 0;
      while (line < LINES.length) {
        expect(left(p, line)).toBeCloseTo(20 - t, 6);
        line = onward(p, line, dt);
        t += dt;
        if (t > 30) break;
      }
      expect(t).toBeGreaterThan(20 - 1e-6);
      expect(t).toBeLessThan(20 + dt + 1e-6);
    }
  });

  it('goes from place to place without a jump, and knows the tool before a change', () => {
    const p = timed(FROM, LINES, 20, PACE);
    let last = reached(p, 0).at;
    expect(last).toEqual(FROM);
    for (let line = 0, k = 0; line < LINES.length; k++) {
      line = onward(p, line, 1 / 60);
      const { at, before, line: now } = reached(p, line);
      expect(Math.hypot(...at.map((v, i) => v - last[i]))).toBeLessThan(0.4 / 60 + 1e-6);
      expect([now.how, before]).toEqual([now.how, line >= 5 ? 1 : 0]);
      last = at;
    }
    expect(last).toEqual([0, 0, 0.3]);
  });

  it('remembers whether it was cutting a moment ago', () => {
    const p = timed(FROM, LINES, 20, PACE), first = p.seconds[0];
    expect(wasCutting(p, 0.5, 0)).toBe(false);
    expect(wasCutting(p, 1.5, 0)).toBe(true);
    expect(wasCutting(p, 1.5, p.seconds[1] / 2 + 0.01)).toBe(false);
    expect(wasCutting(p, 3.5, p.seconds[3] / 2 + 0.01)).toBe(true);
    // Before it began there was nothing.
    expect(wasCutting(p, 1.5, first + p.seconds[1])).toBe(false);
    expect(wasCutting(p, LINES.length, 0.01)).toBe(true);
  });
});
