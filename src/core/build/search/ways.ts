/** The different ways an arm can hold its tool straight down at one height, each followed from near its base out to where it ends. */
import { chainFrames } from '../../chain/kinematics/frames';
import { type Limb, type RobotJoint, limbQ } from '../../chain/limbs/types';
import type { Vec3 } from '../../math/linear/vec';
import { rng, uniform } from '../../math/random/rng';
import { solveWholeBody } from '../../solvers/ik/multi';

export interface Arm {
  /** Its tip is the tool's working end, +z out of it. The first joint turns it about an upright axis. A linkage's joint shares the index of the one that drives it. */
  limb: Limb;
  /** The whole robot's: those of no concern to the arm stay at home. */
  joints: RobotJoint[];
  home: number[];
  /** Stretched out level (m). */
  reach: number;
}

export interface Spot {
  /** From the arm's upright axis to the tool's end (m). */
  out: number;
  q: number[];
}

/** What still counts as straight down (rad), and as there (m). */
const PLUMB = (3 * Math.PI) / 180;
const NEAR = 1e-3;
/** Between the spots of a way, and how closely its inner and outer ends are found (m): there may be room for an arm only when it is stretched out. */
export const STEP = 0.02;
const INNER = 0.004;
const OUTER = 5e-4;
/** How far along it looks for ways, and from how many random poses at each. */
const STARTS = [0.75, 0.4, 0.95];
const TRIES = 20;
/** Enough for an arm of seven joints, which has any number of them. */
const MOST = 12;
/** Two ways are one when no joint is further apart than this share of the reach, or turned further than this (rad). */
const APART = 0.06;
const TURN = 0.6;
const TWO_PI = 2 * Math.PI;

/** An arm with the end of its tool at one height. It searches in one direction only: the first joint turns what it finds to any other. */
export class Pointing {
  /** On the arm's upright axis. */
  private readonly axis: Vec3;
  private readonly up: 1 | -1;
  private readonly first: number;
  private readonly joints: RobotJoint[];
  private readonly next = rng(3);

  constructor(private readonly arm: Arm, private readonly z: number) {
    const { origins, axes } = this.frames(arm.home);
    [this.axis] = origins;
    this.up = axes[0][2] > 0 ? 1 : -1;
    [this.first] = arm.limb.index;
    this.joints = arm.joints.map((j, i) => (i === this.first ? { ...j, limits: [-Infinity, Infinity] } : j));
  }

  private readonly frames = (q: number[]) => chainFrames(this.arm.limb.chain, limbQ(this.arm.limb, q));

  /** The pose with the tool's end `out` ahead of the axis, coming from `from`; null when it can't. */
  at(out: number, from: number[]): Spot | null {
    const point: Vec3 = [this.axis[0] + out, this.axis[1], this.z], { limb, reach } = this.arm;
    const { q } = solveWholeBody([limb], this.joints, [{ limb: 0, point, level: [0, 0, -1], weight: 0.1 * reach }], from, { restarts: 0, maxIter: 40, tol: 1e-4 });
    const { p, R } = this.frames(q).tip;
    return Math.hypot(...p.map((v, k) => v - point[k])) < NEAR && Math.acos(Math.min(1, -R[8])) < PLUMB ? { out, q } : null;
  }

  /** The pose turned about the axis by `way` (rad, to the left); null past the first joint's stops. */
  turned(q: number[], way: number): number[] | null {
    const { limits: [least, most], continuous } = this.arm.joints[this.first], to = q[this.first] + this.up * way;
    const there = [0, -1, 1, -2, 2].map((k) => to + k * TWO_PI).find((v) => v >= least && v <= most) ?? (continuous ? to : undefined);
    return there === undefined ? null : q.map((v, i) => (i === this.first ? there : v));
  }

  /** The turn nearest to `way` that the first joint allows. */
  nearest(q: number[], way: number): number {
    if (this.turned(q, way)) return way;
    const from = q[this.first] + this.up * way;
    const offs = this.arm.joints[this.first].limits.flatMap((stop) => [-2, -1, 0, 1, 2].map((k) => this.up * (stop - from + k * TWO_PI)));
    const off = offs.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
    return way + off + Math.sign(off) * 1e-6;
  }

  private same(a: number[], b: number[]): boolean {
    const { index } = this.arm.limb, [fa, fb] = [a, b].map((q) => this.frames(q).origins);
    const turn = (i: number) => Math.abs(((((a[i] - b[i]) % TWO_PI) + 3 * Math.PI) % TWO_PI) - Math.PI);
    return fa.every((o, k) => Math.hypot(...o.map((v, i) => v - fb[k][i])) < APART * this.arm.reach)
      && index.slice(1, -1).every((i) => this.joints[i].type !== 'hinge' || turn(i) < TURN);
  }

  private random(): number[] {
    const q = [...this.arm.home];
    this.arm.limb.index.forEach((i) => (q[i] = i === this.first ? uniform(this.next, -Math.PI, Math.PI) : uniform(this.next, ...this.joints[i].limits)));
    return q;
  }

  /** Spot after spot from `start` to `to`, for as long as the arm can. */
  private *follow(start: Spot, to: number, fine: number): Generator<void, Spot[]> {
    const way: Spot[] = [], sign = Math.sign(to - start.out);
    for (let at = start, step = STEP; step > fine && Math.abs(to - at.out) > 1e-6; ) {
      const next = this.at(Math.abs(to - at.out) < step ? to : at.out + sign * step, at.q);
      yield;
      if (next) way.push((at = next));
      else step /= 2;
    }
    return way;
  }

  /** Every way found, from `from` out to where it ends, the spots of each nearest first. It looks for them between `from` and `to`. */
  *ways(from: number, to: number): Generator<void, Spot[][]> {
    const ways: Spot[][] = [];
    for (const share of STARTS) {
      const out = from + share * (to - from);
      for (let k = 0; k <= TRIES && ways.length < MOST; k++) {
        const start = this.at(out, k ? this.random() : this.arm.home);
        yield;
        if (!start || ways.some((w) => w.some((s) => Math.abs(s.out - out) <= STEP / 2 && this.same(s.q, start.q)))) continue;
        const inwards = yield* this.follow(start, from, INNER), outwards = yield* this.follow(start, Infinity, OUTER);
        ways.push([...inwards.reverse(), start, ...outwards]);
      }
    }
    return ways;
  }
}
