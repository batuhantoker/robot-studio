/** An arm on its way home: straight where it can, round what is in the way where it knows how to look. */
import { describe, expect, it } from 'vitest';
import { WayHome } from '@/app/modes/pilot/arm/drive/home';
import type { RobotSession } from '@/app/robots/session';

const s = { home: [1, 0, 0.5], joints: [0, 1, 2].map(() => ({ limits: [-2, 2] })) } as unknown as RobotSession;
/** The third joint is not the arm's. */
const OWN = [0, 1], STEP = 0.02;
/** A wall between the arm and home, open only beyond 1.2 on its other joint. */
const wall = (_: RobotSession, [x, y]: number[]) => Math.abs(x) > 0.1 || y > 1.2;

/** Steps it takes home, or gives up after `most`. */
function run(way: WayHome, from: number[], most = 2000) {
  const seen = [from];
  way.start();
  for (let i = 0; i < most && way.on; i++) {
    const q = way.next(s, seen.at(-1)!, OWN, STEP);
    if (q) seen.push(q);
  }
  return seen;
}

describe('the way home', () => {
  it('takes every joint straight there where nothing is looked for', () => {
    const way = new WayHome(null), seen = run(way, [-1, 0.5, 0.2]);
    expect(way.on).toBe(false);
    seen.at(-1)!.slice(0, 2).forEach((v, i) => expect(v).toBeCloseTo(s.home[i], 2));
    expect(seen.every((q) => q[2] === 0.2)).toBe(true);
  });

  it('goes round what is in it, no faster than it is told', () => {
    const seen = run(new WayHome(wall), [-1, 0, 0.2]);
    seen.at(-1)!.slice(0, 2).forEach((v, i) => expect(v).toBeCloseTo(s.home[i], 2));
    expect(seen.every((q) => wall(s, q))).toBe(true);
    seen.slice(1).forEach((q, i) => OWN.forEach((k) => expect(Math.abs(q[k] - seen[i][k])).toBeLessThan(STEP + 1e-9)));
  });

  it('looks again when something has moved into it, and leaves it at that after a while', () => {
    const way = new WayHome(() => true);
    way.start();
    let tries = 0;
    for (; way.on && tries < 100; tries++) {
      way.next(s, [-1, 0, 0], OWN, STEP);
      way.blocked();
    }
    expect(tries).toBeGreaterThan(2);
    expect(tries).toBeLessThan(20);
  });
});
