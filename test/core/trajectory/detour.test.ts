/** Finding a way for the joints round what is between two poses. */
import { describe, expect, it } from 'vitest';
import { type Search, type Space, detour, straight } from '@/core/trajectory/detour';

const done = <T>(search: Search<T>): T => {
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value;
};

/** Two joints of ±2 rad with a wall at 0 that is open only beyond `gap` on the other one. */
const walled = (gap: number): Space => ({ ranges: [[-2, 2], [-2, 2]], free: ([x, y]) => Math.abs(x) > 0.1 || y > gap });

describe('a way between two poses', () => {
  it('tells whether the straight one is free', () => {
    expect(done(straight(walled(1), [-1, 0], [-0.5, 1]))).toBe(true);
    expect(done(straight(walled(1), [-1, 0], [1, 0]))).toBe(false);
  });

  it.each([1, 2, 3, 4, 5])('goes round what is in it, each leg free (seed %i)', (seed) => {
    const space = walled(1.2), way = done(detour(space, [-1, 0], [1, 0], seed))!;
    expect(way.at(-1)).toEqual([1, 0]);
    expect(Math.max(...way.map(([, y]) => y))).toBeGreaterThan(1.2);
    [[-1, 0], ...way].slice(1).forEach((q, i) => expect(done(straight(space, i ? way[i - 1] : [-1, 0], q))).toBe(true));
  });

  it('gives up where there is none, or the end itself is taken', () => {
    expect(done(detour(walled(3), [-1, 0], [1, 0]))).toBeNull();
    expect(done(detour(walled(1), [-1, 0], [0, 0]))).toBeNull();
  });

  it('can be spread over frames: it stops after every pose it looks at', () => {
    let looks = 0;
    const space = walled(1.2), counted = { ...space, free: (q: number[]) => (looks++, space.free(q)) }, search = detour(counted, [-1, 0], [1, 0]);
    for (let i = 0; i < 50; i++) {
      const before = looks;
      search.next();
      expect(looks - before).toBeLessThanOrEqual(2);
    }
  });
});
