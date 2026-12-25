import { describe, expect, it } from 'vitest';
import { type Opening, cutOf, doorsOf } from '@/core/site/machines/cnc/front';

const ONE: Opening = { axis: 0.1, opening: 0.5, doors: 1 }, TWO: Opening = { axis: 0, opening: 0.9, doors: 2 };

describe('sliding doors', () => {
  it('close what is cut out of the front, and leave the opening free', () => {
    for (const s of [ONE, TWO]) {
      const [from, to] = cutOf(s), shut = doorsOf(s, 0), open = doorsOf(s, 1), half = s.opening / 2;
      expect(shut).toHaveLength(s.doors);
      expect(shut[0][0]).toBeLessThan(from);
      expect(shut.at(-1)![1]).toBeGreaterThan(to);
      if (s.doors === 2) expect(shut[0][1]).toBeCloseTo(shut[1][0], 9);
      for (const [a, b] of open) expect(b <= s.axis - half + 1e-9 || a >= s.axis + half - 1e-9).toBe(true);
    }
  });

  it('keep their width, stay apart, and never turn back on the way', () => {
    for (const s of [ONE, TWO]) {
      let last = doorsOf(s, 0);
      for (let k = 1; k <= 50; k++) {
        const now = doorsOf(s, k / 50);
        now.forEach(([a, b], i) => {
          expect(b - a).toBeCloseTo(last[i][1] - last[i][0], 9);
          expect(i ? a >= last[i][0] : a <= last[i][0]).toBe(true);
        });
        if (now[1]) expect(now[1][0]).toBeGreaterThanOrEqual(now[0][1]);
        last = now;
      }
    }
  });
});
