/** An arm all over a part: how it gets from place to place with its tool on it, off it from anywhere, and back to where it is ready. It is kept for every part that is held like that. */
import { norm, scale, sub } from '../../../math/linear/vec';
import { STEP } from '../../surface/rows';
import { aimed, led } from '../arm/aim';
import type { Stop } from '../arm/types';
import type { Goes } from './left';
import { MOST, type Pose, Poses } from './poses';
import { Trail } from './trail';

/** A joint that turns or slides further than this from one place to the next has jumped to another way of standing (rad, m). */
const JUMP = 0.35, SLIDES = 0.06;
/** What it counts for to look at two places beside each other. */
const LOOK = 0.1;
/** From a part it touches a tool is lifted off so far, bit by bit, and any tool is taken back further where a way needs more room (m). */
const LIFTS = [0.02, 0.05, 0.09], FURTHER = [0.13, 0.17, 0.21, 0.25, 0.3];

export class Course extends Poses implements Goes {
  /** Whether all of it is worked out. */
  isReady = false;
  /** So many places are followed up to the next one of their row. */
  private seen = 0;
  private readonly mids = new Map<number, readonly Pose[] | null>();
  private readonly fars = new Map<number, number>();
  private readonly ups = new Map<number, Pose[]>();
  /** How it gets off the part again. */
  readonly trail = new Trail(this);

  /** Another moment to work it out: its poses, and then how it gets from one to the next. */
  override goesOn(): void {
    if (!this.isFound) return super.goesOn();
    const { rows: { us, vs } } = this;
    for (let done = 0; done < MOST && !this.isReady; this.isReady = ++this.seen >= us.length * vs.length) {
      const { seen } = this, follows = seen % us.length < us.length - 1 && this.follows(seen, seen + 1);
      done += LOOK + (follows ? this.between(seen, seen + 1)!.length : 0);
    }
  }

  far(at: number): number {
    if (!this.pose(at)) return Infinity;
    const known = this.fars.get(at) ?? norm(this.place(at).p);
    this.fars.set(at, known);
    return known;
  }

  follows(a: number, b: number): boolean {
    const p = this.pose(a), q = this.pose(b);
    return !!p && !!q && !this.jumps(p, q) && (Math.abs(a - b) !== 1 || !!this.between(a, b));
  }

  /** Its poses from one place of a row to another. */
  along(from: number, to: number): Pose[] {
    const by = Math.sign(to - from), all = [this.pose(from)!];
    for (let at = from; at !== to; at += by) all.push(...this.between(at, at + by)!, this.pose(at + by)!);
    return all;
  }

  /** Those between a place and another near it, the tool as far from the part as ever, where it takes any; null where the arm can't go there like that. */
  between(a: number, b: number): readonly Pose[] | null {
    if (a > b) {
      const back = this.between(b, a);
      return back && [...back].reverse();
    }
    const { arm, mids, finish: { off } } = this, key = a * this.poses.length + b, known = mids.get(key);
    if (known !== undefined) return known;
    const [u, v] = this.on(a), [s, t] = this.on(b), far = norm(sub(this.place(a).p, this.place(b).p));
    const all = led(arm, (on) => this.placed(u + on * (s - u), v + on * (t - v)), off, this.pose(a)!, this.pose(b)!, Math.round(Math.log2(far / STEP))), made = all?.every((q) => this.isClear(q)) ? all : null;
    mids.set(key, made);
    return made;
  }

  /** The poses from a place out to where there is room, by the nearest place of its row where it can lift off; null where there is none. A tool that works from afar has room there already. */
  stop(at: number): Stop | null {
    const q = this.pose(at);
    if (!q || this.finish.off) return q && { out: [q], lean: 0, further: this.lifts(at, FURTHER, q), back: () => this.trail.back(at) };
    for (const all of this.outwards(at)) {
      const last = all.at(-1)!, lifts = this.lifted(last);
      if (lifts.length) return { out: [...all.map((i) => this.pose(i)!), ...lifts], lean: 0, further: lifts.length < LIFTS.length ? [] : this.lifts(last, FURTHER, lifts.at(-1)!), back: () => this.trail.back(last) };
    }
    return null;
  }

  /** Its pose there with a tool lifted off that lies on the part, as far as it can. */
  above(at: number): Pose {
    return (this.finish.off ? null : this.lifted(at).at(-1)) ?? this.poses[at]!;
  }

  off(at: number): number {
    return norm(sub(this.place(at).p, this.ends[this.by[at]]));
  }

  ready(at: number): Pose[] {
    const { ways, by } = this;
    return by[at] ? [ways[by[at]], ways[0]] : [ways[0]];
  }

  /** How it lifts off there a tool that lies on the part. */
  private lifted(at: number): Pose[] {
    const all = this.ups.get(at) ?? this.lifts(at, LIFTS, this.pose(at)!);
    this.ups.set(at, all);
    return all;
  }

  /** The places from one of a row on as far as it goes without a jump, a step more each time, now this way and now that. */
  private *outwards(at: number): Generator<readonly number[]> {
    const n = this.rows.us.length, first = Math.floor(at / n) * n, ways = [1, -1].map((by) => ({ by, all: [at] }));
    yield [at];
    while (ways.length) for (const way of [...ways]) {
      const { by, all } = way, last = all.at(-1)!, next = last + by;
      if (next < first || next >= first + n || !this.follows(last, next)) ways.splice(ways.indexOf(way), 1);
      else yield (all.push(next), all);
    }
  }

  /** Straight off the part so far, as long as nothing is in the way. */
  private lifts(at: number, so: readonly number[], from: Pose): Pose[] {
    const { arm, finish: { off } } = this, { p, n } = this.place(at), all: Pose[] = [from];
    for (const lift of so) {
      const up = aimed(arm, p, scale(n, -1), off + lift, all.at(-1)!, this.ways[this.by[at]]);
      if (!up || this.jumps(all.at(-1)!, up) || !this.isClear(up)) break;
      all.push(up);
    }
    return all.slice(1);
  }

  private jumps(p: Pose, q: Pose): boolean {
    return this.arm.chain.joints.some((j, k) => Math.abs(p[k] - q[k]) > (j.type === 'hinge' ? JUMP : SLIDES));
  }
}
