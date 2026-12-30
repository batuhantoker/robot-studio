/** How a spray gun is led over a car: square to the sheets all along a stroke or leant a little, and as far off them as its spray is wide there. */
import { chainFrames } from '../../../../chain/kinematics/frames';
import { matVec } from '../../../../math/linear/mat3';
import { applyTransform, compose, invert } from '../../../../math/linear/transform';
import { type Vec3, add, dot, norm, normalize, scale, sub } from '../../../../math/linear/vec';
import { strokes } from '../../../line/crafts/paint';
import type { Place } from '../../../products/car/panels';
import type { Finish } from '../../../surface/finishes';
import { aimed, led, pointsAt } from '../../arm/aim';
import type { Arm, Poses } from '../../arm/types';
import type { Berth } from '../berth';
import type { Held, Holding, Out } from './holding';

/** From the end of one stroke the gun goes straight over to the next one when that is no further (m), in at least so many halvings of the way; and so it does along a stroke, from place to place. */
const NEXT = 0.6, OVER = 2, ALONG = 1;
/** It backs off that far, at least so far, and further still where there is room (m). */
const OUT = 0.3, LEAST = 0.12, FURTHER = 0.4, STEP = 0.03;
/** Its back may lean so far towards the shoulder of the arm, or below 0 away from it, for the arm to get further or not so near; the best first (rad). */
const LEANS = [0, 0.25, -0.25, 0.45, -0.45];

const between = (a: Place, b: Place, u: number): Place => ({ p: add(scale(a.p, 1 - u), scale(b.p, u)), n: normalize(add(scale(a.n, 1 - u), scale(b.n, u))) });

export class Strokes implements Holding {
  readonly turns = LEANS.length;
  readonly once = 4;
  readonly pace: number;
  private readonly known = new Map<string, Place[]>();
  private readonly shoulder: Vec3;

  /** `isGood` says whether the arm can stand like that with a car at that stop. */
  constructor(private readonly arm: Arm, private readonly berth: Berth, private readonly finish: Finish, private readonly isGood: (q: readonly number[], stop: number) => boolean) {
    this.pace = finish.pace;
    this.shoulder = chainFrames(arm.chain, arm.ready).origins[1];
  }

  at(i: number, stop: number): Vec3 {
    return this.line(i, stop, 0)[0].p;
  }

  holds(i: number, stop: number, turn: number, from: readonly number[]): Poses | null {
    const line = this.line(i, stop, turn), first = this.pose(line[0], from, this.arm.ready);
    if (!first || !this.isGood(first, stop)) return null;
    const poses: (readonly number[])[] = [first];
    for (let k = 1; k < line.length; k++) {
      const last = poses.at(-1)!, next = this.pose(line[k], last), way = next && this.leads(line[k - 1], line[k], last, next, ALONG);
      if (!way || !way.every((q) => this.isGood(q, stop))) return null;
      poses.push(...way);
    }
    return poses;
  }

  links(a: Held, b: Held, stop: number): Poses | null {
    const from = this.line(a.i, stop, a.turn).at(-1)!, [to] = this.line(b.i, stop, b.turn), last = a.poses.at(-1)!;
    const way = norm(sub(from.p, to.p)) > NEXT ? null : this.leads(from, to, last, b.poses[0], OVER);
    return way && [last, ...way];
  }

  leaves({ i, turn, poses }: Held, stop: number, isEnd: boolean): Out | null {
    const { p, n } = this.line(i, stop, turn).at(isEnd ? -1 : 0)!, all = [poses.at(isEnd ? -1 : 0)!];
    for (let d = STEP; d < OUT + FURTHER; d += STEP) {
      const next = this.pose({ p: add(p, scale(n, d)), n }, all.at(-1)!);
      if (!next) break;
      all.push(next);
    }
    const least = Math.round(LEAST / STEP), most = Math.round(OUT / STEP) + 1;
    return all.length > least ? { out: all.slice(0, most), further: all.length > most ? all.slice(most) : undefined } : null;
  }

  /** How much of a stroke the gun has been over when the arm is like that. */
  share(i: number, stop: number, q: readonly number[]): number {
    const { p, way } = pointsAt(this.arm, q), on = add(p, scale(way, this.finish.off)), line = this.line(i, stop, 0);
    let least = Infinity, been = 0, so = 0;
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1].p, by = sub(line[k].p, a), long = norm(by), u = Math.min(1, Math.max(0, dot(sub(on, a), by) / long ** 2)), far = norm(sub(add(a, scale(by, u)), on));
      if (far < least) [least, so] = [far, been + u * long];
      been += long;
    }
    return so / been;
  }

  private pose({ p, n }: Place, from: readonly number[], rest = from): number[] | null {
    return aimed(this.arm, p, scale(n, -1), this.finish.off, from, rest);
  }

  /** From one place to another, with the poses in between and the last one. */
  private leads(a: Place, b: Place, from: readonly number[], to: readonly number[], least: number): Poses | null {
    const mid = led(this.arm, (u) => between(a, b, u), this.finish.off, from, to, least);
    return mid && [...mid, to];
  }

  /** In the arm's own frame, with the way the gun leans back. */
  private line(i: number, stop: number, turn: number): Place[] {
    const key = `${i} ${stop} ${turn}`, to = compose(invert(this.arm.base), this.berth.cars[stop]), line = this.known.get(key) ?? strokes()[i].way.map(({ p, n }) => this.leant(applyTransform(to, p), matVec(to.R, n), LEANS[turn]));
    this.known.set(key, line);
    return line;
  }

  private leant(p: Vec3, n: Vec3, by: number): Place {
    const back = sub(this.shoulder, p), aside = sub(back, scale(n, dot(back, n)));
    return { p, n: add(scale(n, Math.cos(by)), scale(aside, Math.sin(by) / Math.max(norm(aside), 1e-6))) };
  }
}
