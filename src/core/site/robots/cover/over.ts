/** One arm and the part it works on, held as it is: its poses all over that, how it gets on and off it and from row to row, and where it has been. */
import { norm, sub } from '../../../math/linear/vec';
import { coatOf } from '../../surface/coat';
import type { Finish } from '../../surface/finishes';
import type { Patch } from '../../surface/patch';
import { type Rows, STEP, type Stretch, lacking, placeAt } from '../../surface/rows';
import type { Spot } from '../../types';
import { pointsAt } from '../arm/aim';
import { paced } from '../arm/pace';
import type { Arm, Leg, Poses, Stop } from '../arm/types';
import { Course } from './course';
import { left } from './left';
import { Side } from './side';

/** From one row to the next the tool stays on the part where the joints turn no further than this (rad) and it is no further off than so many rows. */
const LINK = 0.6, ROWS = 1.8;
/** A stretch no longer than this isn't cut in two (m). */
const SHORT = 0.25;
/** Of what a part can get at a place, which is little at its corners: nobody has been where it has less than the first share, and somebody has where it has the second one. */
const [NOT, BEEN] = [0.3, 0.65];

/** From one place on the part to another in the same row. */
export interface Row {
  from: number;
  to: number;
}

export class Over {
  readonly side: Side;
  readonly course: Course;
  /** The number of the part for which it is known where the arm has been, and where it didn't get to after all. */
  private n = 0;
  private went = new Uint8Array(0);
  private lost = new Uint8Array(0);
  /** Places where a row is cut in two, before each. */
  private readonly cuts = new Set<number>();
  /** Whether it got to any row of it, and whether there was one that it didn't. */
  did = false;
  misses = false;
  private all: readonly number[] | null = null;
  private readonly stops = new Map<number, Stop | null>();
  private readonly rows = new Map<string, Leg>();
  private readonly places = new WeakMap<Stop, number>();

  /** `at` is where the part's holder stands on the stage. */
  constructor(private readonly arm: Arm, private readonly patch: Patch, private readonly at: Spot, private readonly finish: Finish, isClear: (poses: Poses) => boolean, rows?: Rows) {
    this.side = new Side(arm, patch, at, finish);
    this.course = new Course(arm, patch, this.side.to, finish, (q) => isClear([q]), rows);
  }

  /** Whether it is the same part, held there as it was. */
  isStill(patch: Patch | undefined, at: Spot | undefined): boolean {
    return patch === this.patch && at!.x === this.at.x && at!.y === this.at.y && at!.yaw === this.at.yaw;
  }

  /** What is left to do of part `n`, seen from where the arm is: the nearest first, or the highest if it comes from afar; but all of it that it does standing as it does now before the rest. */
  left(n: number, got: readonly number[] | undefined, others: readonly Over[], here: Stop, q: readonly number[]): Row[] {
    const { course, course: { rows: { us, vs } } } = this;
    if (this.n !== n) [this.n, this.did, this.misses, this.went, this.lost] = [n, false, false, this.been(got), new Uint8Array(us.length * vs.length)];
    const tool = pointsAt(this.arm, q).p, far = (at: number) => norm(sub(course.place(at).p, tool)), goes = { rows: course.rows, finish: course.finish, far: (at: number) => course.far(at), follows: (a: number, b: number) => !this.cuts.has(b) && course.follows(a, b) };
    const all = left(goes, got, this.went, others).map(({ row, from, to }: Stretch): Row => {
      const [a, b] = [from, to].map((i) => row * us.length + i);
      return far(b) < far(a) ? { from: b, to: a } : { from: a, to: b };
    });
    const is = this.places.get(here), now = is === undefined ? 0 : course.stands(is), other = ({ from }: Row) => Number(course.stands(from) !== now);
    return all.sort((a, b) => other(a) - other(b) || (is === undefined ? 0 : far(a.from) - far(b.from)));
  }

  /** Where others have been on a part before this arm came to it. The last row there gets the rest from the next one. */
  private been(got: readonly number[] | undefined): Uint8Array<ArrayBuffer> {
    const { patch, finish, course: { rows } } = this, all = new Uint8Array(rows.us.length * rows.vs.length);
    if (!got?.some((v) => v > 0)) return all;
    const most = coatOf(patch, finish, rows, () => true), under = (has: readonly number[], share: number) => lacking(rows, has, most.map((v) => share * v));
    const not = under(got, NOT), then = coatOf(patch, finish, rows, (at) => not[at] > 0), left = under(got.map((v, i) => v + then[i]), BEEN);
    return all.map((_, at) => Number(!not[at] && !left[at]));
  }

  /** How far a place on the part is from the arm (m); Infinity where that doesn't get to it. */
  far(u: number, v: number): number {
    const at = placeAt(this.course.rows, u, v);
    return this.lost[at] ? Infinity : this.course.far(at);
  }

  /** What each dot of the part gets from the arm, by all that it gets to. */
  get coat(): readonly number[] {
    const { course, lost } = this;
    return (this.all ??= coatOf(this.patch, this.finish, course.rows, (at) => !!course.pose(at) && !lost[at]));
  }

  /** The arm has been from one place to the other, or found that it can't. */
  marks({ from, to }: Row, isLost = false): void {
    if (isLost) this.all = null;
    this.did ||= !isLost;
    this.misses ||= isLost;
    for (const all of isLost ? [this.went, this.lost] : [this.went]) all.fill(1, Math.min(from, to), Math.max(from, to) + 1);
  }

  /** From now on one half of a stretch comes after the other; false where it is too short for that. */
  halves({ from, to }: Row): boolean {
    const isLong = Math.abs(to - from) * STEP > SHORT;
    if (isLong) this.cuts.add(Math.ceil((from + to) / 2));
    return isLong;
  }

  /** It has come from somewhere to a place on the part that way. */
  enters(from: Stop, leg: Leg, to: Stop): void {
    this.course.trail.enters(this.places.get(to)!, from, leg);
  }

  /** It will try all of it again. */
  forgets(): void {
    this.n = 0;
  }

  /** On the part at a place, the same one each time. Null where the arm can't come to it. */
  stop(at: number): Stop | null {
    const { stops, places, course } = this;
    if (!stops.has(at)) stops.set(at, course.stop(at));
    const stop = stops.get(at)!;
    if (stop) places.set(stop, at);
    return stop;
  }

  /** Along a row, the tool at its own pace: the same way each time. */
  along({ from, to }: Row): Leg {
    const key = `${from} ${to}`, leg = this.rows.get(key) ?? paced(this.arm, this.course.along(from, to), [], this.finish.pace);
    this.rows.set(key, leg);
    return leg;
  }

  /** From where it is on the part to a place near that, the tool as far from it as ever; null where that isn't near, or something is in the way. */
  link(here: Stop, to: number): Leg | null {
    const { arm, course, finish: { apart, pace } } = this, from = this.places.get(here), a = from === undefined ? null : course.pose(from), b = course.pose(to);
    if (!a || !b || a.some((v, k) => Math.abs(v - b[k]) > LINK) || norm(sub(course.place(from!).p, course.place(to).p)) > ROWS * apart) return null;
    const mid = course.between(from!, to);
    return mid && paced(arm, [a, ...mid, b], [], pace);
  }
}
