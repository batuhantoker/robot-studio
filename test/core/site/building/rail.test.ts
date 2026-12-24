import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { RAIL, planRail, rail } from '@/core/site/building/rail';
import { upon } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import { overlap, topOf } from '@/core/site/solids';
import type { Path } from '@/core/site/types';

const solids = (path: Path, gaps: Solid[] = [], rails = '2') => rail.solids({ set: { rails }, path, gaps });

describe('a guard rail', () => {
  it('has rails no longer than there are, which fill what is between the posts', () => {
    for (const long of [0.5, 2.9, 3.2, 7, 11.3]) {
      const { posts, rails } = planRail({ path: [[0, 0], [long, 0]], gaps: [] }), xs = posts.map((p) => p.x).sort((a, b) => a - b);
      expect([xs[0], xs.at(-1)]).toEqual([0, long]);
      expect(rails).toHaveLength(xs.length - 1);
      rails.forEach(({ at, length }, i) => {
        expect(length).toBeLessThan(3.001);
        expect([at.x - length / 2, at.x + length / 2]).toEqual([expect.closeTo(xs[i] + RAIL.post / 2, 9), expect.closeTo(xs[i + 1] - RAIL.post / 2, 9)]);
      });
    }
  });

  it('is open where a belt goes through, and as high as its rails', () => {
    const gap: Solid = { part: 'gap', shape: 'box', at: upon(0, 2, 0), size: [0.78, 2, 1.25] }, all = solids([[0, 0], [5, 0]], [gap]);
    expect(all.map((s) => overlap(s, gap))).toEqual([0, 0]);
    expect(all.map((s) => [s.at.x - s.size[0] / 2, s.at.x + s.size[0] / 2])).toEqual([[-0.051, 1.61], [2.39, 5.051]].map((ends) => ends.map((x) => expect.closeTo(x, 9))));
    expect(['1', '2'].map((rails) => solids([[0, 0], [5, 0]], [], rails).map(topOf))).toEqual([[0.473], [1.083]]);
  });

  it('never stands in its own way, whatever its corners', () => {
    const r = rng(3);
    for (let k = 0; k < 150; k++) {
      const far = [0.4, 2, 8][k % 3], path = Array.from({ length: 2 + Math.floor(r() * 11) }, () => [(r() - 0.5) * 2 * far, (r() - 0.5) * 2 * far] as const), all = solids(path), { posts } = planRail({ path, gaps: [] });
      expect(Math.max(0, ...all.flatMap((a, i) => all.slice(0, i).map((b) => overlap(a, b))))).toBeLessThan(1e-5);
      expect(Math.min(1, ...posts.flatMap((a, i) => posts.slice(0, i).map((b) => Math.hypot(a.x - b.x, a.y - b.y))))).toBeGreaterThan(RAIL.post - 1e-4);
    }
  });
});
