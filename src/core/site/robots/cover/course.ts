/** An arm all over a part: a pose for every place along the rows, each found from the one beside it. It is worked out bit by bit, and kept for every part that is held like that. */
import { type Transform, applyTransform } from '../../../math/linear/transform';
import { matVec } from '../../../math/linear/mat3';
import { type Vec3, norm, scale, sub } from '../../../math/linear/vec';
import type { Finish } from '../../surface/finishes';
import type { Patch, Place } from '../../surface/patch';
import { type Rows, rowsOf } from '../../surface/rows';
import { aimed } from '../arm/aim';
import type { Arm, Stop } from '../arm/types';
import { endOf, facing } from '../arm/upright';
import type { Goes } from './left';

type Pose = readonly number[];

/** So much is worked out at a time, for the picture to go on meanwhile: a pose counts for one, a place it can't get to for more. */
const MOST = 30, MISS = 2;
/** So many places are tried to begin with. */
const FIRST = 24;
/** A joint that turns or slides further than this from one place to the next has jumped to another way of standing (rad, m). */
const JUMP = 0.35, SLIDES = 0.06;
/** From a part it touches a tool is lifted off so far, bit by bit, and any tool is taken back further where a way needs more room (m). */
const LIFTS = [0.02, 0.05, 0.09], FURTHER = [0.13, 0.17, 0.21, 0.25, 0.3];

export class Course implements Goes {
  /** Whether all of it is worked out, and how many places it gets to. */
  isReady = false;
  gets = 0;
  private readonly poses: (Pose | null)[];
  /** 0 for a place not looked at, 1 for one it can work at, 2 for one where it would touch something, 3 for one out of reach. */
  private readonly is: Uint8Array;
  private readonly next: number[] = [];
  private firsts: number[] | null = null;
  private readonly fars = new Map<number, number>();

  /** `to` takes the part's frame to the arm's own; `isClear` whether it touches nothing in a pose. */
  constructor(private readonly arm: Arm, private readonly patch: Patch, private readonly to: Transform, readonly finish: Finish, private readonly isClear: (q: Pose) => boolean, readonly rows: Rows = rowsOf(patch, finish)) {
    const n = this.rows.us.length * this.rows.vs.length;
    [this.poses, this.is] = [Array.from({ length: n }, () => null), new Uint8Array(n)];
  }

  /** Another moment to work it out. */
  goesOn(): void {
    const { rows: { us, vs }, next, is } = this, n = us.length;
    for (let done = 0; done < MOST && !this.isReady;) {
      if (!next.length) {
        done += this.begins();
        continue;
      }
      const at = next.shift()!, i = at % n, k = Math.floor(at / n), beside = [i > 0 ? at - 1 : -1, i < n - 1 ? at + 1 : -1, k > 0 ? at - n : -1, k < vs.length - 1 ? at + n : -1];
      // Bent as it is beside it, it may touch nothing where it did before.
      for (const j of beside) if (j >= 0 && is[j] !== 1 && (is[j] !== 2 || is[at] === 1)) done += this.tries(j, this.poses[at]!) ? 1 : MISS;
    }
  }

  /** In the arm's own frame. */
  place(at: number): Place {
    const { rows: { us, vs }, to } = this, { p, n } = this.patch.at(us[at % us.length], vs[Math.floor(at / us.length)]);
    return { p: applyTransform(to, p), n: matVec(to.R, n) };
  }

  /** Its joints there; null where it can't work. */
  pose(at: number): Pose | null {
    return this.is[at] === 1 ? this.poses[at] : null;
  }

  far(at: number): number {
    if (this.is[at] !== 1) return Infinity;
    const known = this.fars.get(at) ?? norm(this.place(at).p);
    this.fars.set(at, known);
    return known;
  }

  follows(a: number, b: number): boolean {
    const p = this.pose(a), q = this.pose(b);
    return !!p && !!q && !this.jumps(p, q);
  }

  /** The poses from a place out to where there is room, by the nearest place of its row where it can lift off; null where there is none. A tool that works from afar has room there already. */
  stop(at: number): Stop | null {
    const q = this.pose(at);
    if (!q || this.finish.off) return q && { out: [q], lean: 0, further: this.lifts(at, FURTHER, q) };
    for (const all of this.along(at)) {
      const last = all.at(-1)!, lifts = this.lifts(last, LIFTS, this.pose(last)!);
      if (lifts.length) return { out: [...all.map((i) => this.pose(i)!), ...lifts], lean: 0, further: lifts.length < LIFTS.length ? [] : this.lifts(last, FURTHER, lifts.at(-1)!) };
    }
    return null;
  }

  /** The places from one of a row on as far as it goes without a jump, a step more each time, now this way and now that. */
  private *along(at: number): Generator<readonly number[]> {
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
      const up = aimed(arm, p, scale(n, -1), off + lift, all.at(-1)!, arm.ready);
      if (!up || this.jumps(all.at(-1)!, up) || !this.isClear(up)) break;
      all.push(up);
    }
    return all.slice(1);
  }

  private jumps(p: Pose, q: Pose): boolean {
    return this.arm.chain.joints.some((j, k) => Math.abs(p[k] - q[k]) > (j.type === 'hinge' ? JUMP : SLIDES));
  }

  /** Somewhere to begin: the places nearest to where its tool is when it is ready, spread out, one by one, but for those it has got to by then. */
  private begins(): number {
    const { arm, is } = this, end = endOf(arm, arm.ready).p;
    if (!this.firsts) {
      const all = Array.from(is, (_, at) => ({ at, p: this.place(at).p })).sort((a, b) => norm(sub(a.p, end)) - norm(sub(b.p, end))), every = Math.max(1, Math.floor(all.length / FIRST));
      this.firsts = all.filter((_, i) => i % every === 0).map(({ at }) => at);
    }
    const at = this.firsts.shift();
    if (at === undefined) this.isReady = true;
    return at === undefined || is[at] === 1 ? 0 : this.tries(at, facing(arm, arm.ready, this.place(at).p)) ? 1 : MISS;
  }

  private tries(at: number, from: Pose): boolean {
    const { p, n } = this.place(at), { arm, finish: { off } } = this, q = aimed(arm, p, scale(n, -1) as Vec3, off, from, arm.ready), is = q ? (this.isClear(q) ? 1 : 2) : 3;
    if (is !== 1 && this.is[at] === 2) return !!q;
    this.is[at] = is;
    if (!q) return false;
    this.poses[at] = q;
    this.next.push(at);
    this.gets += Number(this.is[at] === 1);
    return true;
  }
}
