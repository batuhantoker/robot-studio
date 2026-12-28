/** On which side of a part the tool of an arm is: it never goes through the part, nor waits behind it. */
import { rodrigues } from '../../../math/linear/mat3';
import { type Transform, applyTransform, compose, invert } from '../../../math/linear/transform';
import type { Finish } from '../../surface/finishes';
import { type Patch, isUnder } from '../../surface/patch';
import type { Spot } from '../../types';
import { pointsAt } from '../arm/aim';
import type { Arm, Leg } from '../arm/types';

/** So often it is looked whether the tool goes through the part on a way (s); one that never touches it is about so wide (m). */
const EVERY = 0.025, THIN = 0.04;

export class Side {
  /** Takes how the part sees it to how the arm does, and back. */
  readonly to: Transform;
  private readonly back: Transform;
  private readonly wide: number;
  private readonly known = new WeakMap<Leg, boolean>();

  /** `at` is where the part's holder stands on the stage. */
  constructor(private readonly arm: Arm, private readonly patch: Patch, at: Spot, { off, wide }: Finish) {
    this.to = compose(invert(arm.base), { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, 0] });
    [this.back, this.wide] = [invert(this.to), off ? THIN : wide];
  }

  /** Whether the tool is before the part or beside it in a pose, and not behind it. */
  isBefore(q: readonly number[]): boolean {
    return this.isOut(q, Infinity);
  }

  /** Whether it stays there on a way, or comes out from behind the part. */
  isOutside = (leg: Leg): boolean => {
    const is = this.known.get(leg) ?? this.staysOut(leg);
    this.known.set(leg, is);
    return is;
  };

  private staysOut(leg: Leg): boolean {
    let isOut = false;
    for (let t = 0; ; t = Math.min(t + EVERY, leg.time)) {
      const q = leg.at(t);
      // Far behind it the tool isn't in the part, but may still be on its way out.
      if (isOut && !this.isOut(q)) return false;
      isOut ||= this.isBefore(q);
      if (t >= leg.time) return isOut;
    }
  }

  private isOut(q: readonly number[], deep?: number): boolean {
    return !isUnder(this.patch, applyTransform(this.back, pointsAt(this.arm, q).p), this.wide, deep);
  }
}
