/** One arm and the part it works on, held as it is: its poses all over that, how it gets on and off it and from row to row, and where it has been. */
import { type Transform, applyTransform, compose, invert } from '../../../math/linear/transform';
import { rodrigues } from '../../../math/linear/mat3';
import { norm, sub } from '../../../math/linear/vec';
import type { Finish } from '../../surface/finishes';
import { type Patch, isUnder } from '../../surface/patch';
import { type Stretch, placeAt } from '../../surface/rows';
import type { Spot } from '../../types';
import { pointsAt } from '../arm/aim';
import { paced } from '../arm/pace';
import { swung } from '../arm/path';
import type { Arm, Leg, Poses, Stop } from '../arm/types';
import { Course } from './course';
import { left } from './left';

/** From one row to the next the tool stays on the part where the joints turn no further than this (rad) and it is no further off than so many rows. */
const LINK = 0.6, ROWS = 1.8;
/** So often it is looked whether the tool goes through the part on a way (s); one that never touches it is about so wide (m). */
const EVERY = 0.025, THIN = 0.04;

/** From one place on the part to another in the same row. */
export interface Row {
  from: number;
  to: number;
}

export class Over {
  readonly course: Course;
  /** The number of the part for which it is known where the arm has been, and where it didn't get to after all. */
  private n = 0;
  private went = new Uint8Array(0);
  private lost = new Uint8Array(0);
  /** Whether it got to any row of it, and whether there was one that it didn't. */
  did = false;
  misses = false;
  private readonly stops = new Map<number, Stop | null>();
  private readonly places = new WeakMap<Stop, number>();
  /** Takes what the arm sees to how the part does. */
  private readonly back: Transform;

  /** `at` is where the part's holder stands on the stage. */
  constructor(private readonly arm: Arm, private readonly patch: Patch, private readonly at: Spot, private readonly finish: Finish, private readonly isClear: (poses: Poses) => boolean) {
    const to = compose(invert(arm.base), { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, 0] });
    this.back = invert(to);
    this.course = new Course(arm, patch, to, finish, (q) => isClear([q]));
  }

  /** Whether it is the same part, held there as it was. */
  isStill(patch: Patch | undefined, at: Spot | undefined): boolean {
    return patch === this.patch && at!.x === this.at.x && at!.y === this.at.y && at!.yaw === this.at.yaw;
  }

  /** What is left to do of part `n`, seen from where the arm is: the nearest first, or the highest if it comes from afar. */
  left(n: number, got: readonly number[] | undefined, others: readonly Over[], here: Stop, q: readonly number[]): Row[] {
    const { course, course: { rows: { us, vs } } } = this;
    if (this.n !== n) [this.n, this.did, this.misses, this.went, this.lost] = [n, false, false, new Uint8Array(us.length * vs.length), new Uint8Array(us.length * vs.length)];
    const tool = pointsAt(this.arm, q).p, far = (at: number) => norm(sub(course.place(at).p, tool));
    const all = left(course, got, this.went, others).map(({ row, from, to }: Stretch): Row => {
      const [a, b] = [from, to].map((i) => row * us.length + i);
      return far(b) < far(a) ? { from: b, to: a } : { from: a, to: b };
    });
    return this.places.has(here) ? all.sort((a, b) => far(a.from) - far(b.from)) : all;
  }

  /** How far a place on the part is from the arm (m); Infinity where that doesn't get to it. */
  far(u: number, v: number): number {
    const at = placeAt(this.course.rows, u, v);
    return this.lost[at] ? Infinity : this.course.far(at);
  }

  /** The arm has been from one place to the other, or found that it can't. */
  marks({ from, to }: Row, isLost = false): void {
    this.did ||= !isLost;
    this.misses ||= isLost;
    for (const all of isLost ? [this.went, this.lost] : [this.went]) all.fill(1, Math.min(from, to), Math.max(from, to) + 1);
  }

  /** It will try all of it again. */
  forgets(): void {
    this.n = 0;
  }

  /** On the part at a place, the same one each time. Null where the arm can't come to it. */
  stop(at: number): Stop | null {
    const { stops, places, course } = this;
    if (!stops.has(at)) {
      const out = course.out(at);
      stops.set(at, out && { out, lean: 0 });
    }
    const stop = stops.get(at)!;
    if (stop) places.set(stop, at);
    return stop;
  }

  /** Along a row, the tool at its own pace. */
  along({ from, to }: Row): Leg {
    const by = Math.sign(to - from) || 1;
    return paced(this.arm, Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => this.course.pose(from + i * by)!), [], this.finish.pace);
  }

  /** From where it is on the part to a place near that, the tool as far from it as ever; null where that isn't near, or something is in the way. */
  link(here: Stop, to: number): Leg | null {
    const { arm, course, finish: { apart, pace } } = this, from = this.places.get(here), a = from === undefined ? null : course.pose(from), b = course.pose(to);
    if (!a || !b || a.some((v, k) => Math.abs(v - b[k]) > LINK) || norm(sub(course.place(from!).p, course.place(to).p)) > ROWS * apart) return null;
    const poses = swung(a, b);
    return this.isClear(poses) ? paced(arm, poses, [], pace) : null;
  }

  /** Whether the tool is before the part or beside it in a pose, and not where it would have gone through. */
  isBefore(q: readonly number[]): boolean {
    const { arm, patch, back, finish: { off, wide } } = this;
    return !isUnder(patch, applyTransform(back, pointsAt(arm, q).p), off ? THIN : wide);
  }

  /** Whether it stays there on a way, or comes out from behind the part. */
  isOutside = (leg: Leg): boolean => {
    let isOut = false;
    for (let t = 0; ; t = Math.min(t + EVERY, leg.time)) {
      const is = this.isBefore(leg.at(t));
      if (isOut && !is) return false;
      isOut ||= is;
      if (t >= leg.time) return isOut;
    }
  };
}
