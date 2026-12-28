/** The way somebody has led an arm by hand, for it to go back by where there is no other. */
import { paced } from '../arm/pace';
import type { Leg, Stop } from '../arm/types';

/** Poses this near to each other are as good as one (rad, m), and a way is looked at so often (s). */
const NEAR = 0.08, STEP = 0.04;
/** Another way is looked for from so many places on it, no closer to each other than so many poses. */
const PLACES = 10, SOME = 4;

const isNear = (a: readonly number[], b: readonly number[]): boolean => a.every((v, k) => Math.abs(v - b[k]) < NEAR);

export class Trail {
  private readonly poses: (readonly number[])[];

  constructor(private readonly from: Stop) {
    this.poses = [from.out[0]];
  }

  /** The first `t` seconds of a way. */
  along(leg: Leg, t: number): void {
    const n = Math.ceil(t / STEP);
    for (let i = 1; i <= n; i++) this.goes(leg.at((t * i) / n));
  }

  /** On to there. Where it has been there before, all that came in between is forgotten. */
  goes(q: readonly number[]): void {
    const { poses } = this, i = poses.findIndex((p) => isNear(p, q));
    if (i < 0) poses.push([...q]);
    else poses.length = i + 1;
  }

  /** Places on it to look for another way from, the last one first, and in the end where it began. */
  get stops(): Stop[] {
    const { poses, from } = this, every = Math.max(SOME, Math.ceil(poses.length / PLACES)), back = poses.slice(1).reverse();
    return [...back.filter((_, i) => (i + 1) % every === 0).map((q) => ({ out: [q], lean: 0 })), from];
  }

  /** From where it was led to, `q`, back to one of them. */
  back(arm: Parameters<typeof paced>[0], q: readonly number[], { out: [to] }: Stop): Leg {
    const { poses } = this, k = poses.indexOf(to);
    // The last one is as good as `q`.
    return paced(arm, [q, ...(k < poses.length - 1 ? poses.slice(k, -1).reverse() : [to])]);
  }
}
