/** How far an arm gets in one direction, within its joint limits. */
import { type Vec3, dot } from '@/core/math/linear/vec';
import { rng, uniform } from '@/core/math/random/rng';
import { type Arm, flangeAt } from './arm';

const STARTS = 12;

/**
 * The joint values that take the flange farthest along `dir`. Along one hinge the way out is a + b·cos + c·sin, so
 * three looks give that joint's best value and the joints take turns until none gains.
 */
export function farthest(arm: Arm, dir: Vec3): number[] {
  const out = (q: number[]) => dot(flangeAt(arm, q).p, dir);
  const next = rng(1);
  const climb = (start: number[]) => {
    let q = start, best = out(q);
    for (let round = 0; round < 200; round++) {
      const before = best;
      arm.joints.forEach((j, k) => {
        const at = (v: number) => q.map((x, i) => (i === k ? v : x));
        const [lo, hi] = j.limits, tries = [lo, hi];
        if (j.type === 'hinge') {
          const [a, b, c] = [0, Math.PI / 2, Math.PI].map((v) => out(at(v))), mid = (a + c) / 2;
          const top = Math.atan2(b - mid, (a - c) / 2);
          tries.push(...[-2, -1, 0, 1, 2].map((n) => top + 2 * Math.PI * n).filter((v) => v > lo && v < hi));
        }
        for (const v of tries) {
          const to = at(v), d = out(to);
          if (d > best + 1e-12) [q, best] = [to, d];
        }
      });
      if (best - before < 1e-9) break;
    }
    return { q, best };
  };
  const starts = [arm.home, ...Array.from({ length: STARTS }, () => arm.joints.map((j) => uniform(next, ...j.limits)))];
  return starts.map(climb).reduce((a, b) => (b.best > a.best + 1e-6 ? b : a)).q;
}
