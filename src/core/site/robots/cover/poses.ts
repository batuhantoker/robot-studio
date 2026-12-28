/** An arm at a part: a pose for every place along the rows over it, each found from the one beside it, bit by bit. */
import { type Transform, applyTransform } from '../../../math/linear/transform';
import { matVec } from '../../../math/linear/mat3';
import { type Vec3, norm, scale, sub } from '../../../math/linear/vec';
import type { Finish } from '../../surface/finishes';
import type { Patch, Place } from '../../surface/patch';
import { type Rows, beside, rowsOf } from '../../surface/rows';
import { aimed } from '../arm/aim';
import type { Arm } from '../arm/types';
import { endOf, facing } from '../arm/upright';

export type Pose = readonly number[];

/** So much is worked out at a time, for the picture to go on meanwhile: a pose counts for one, a place it can't get to for more. */
export const MOST = 30;
const MISS = 2;
/** So many places are tried to begin with, and so many of those that are left with every other way to stand. */
const FIRST = 24, LEFT = 8;

export class Poses {
  /** Whether all of them are found, and how many places it gets to. */
  isFound = false;
  gets = 0;
  protected readonly poses: (Pose | null)[];
  /** 0 for a place not looked at, 1 for one it can work at, 2 for one where it would touch something, 3 for one out of reach. */
  private readonly is: Uint8Array;
  private readonly next: number[] = [];
  private firsts: number[] | null = null;
  /** The ways to stand, where its tool is in each of them, which one each place is done in, and which one is being tried. */
  protected readonly ways: readonly Pose[];
  protected readonly ends: readonly Vec3[];
  protected readonly by: Uint8Array;
  private way = 0;

  /** `to` takes the part's frame to the arm's own; `isClear` whether it touches nothing in a pose. */
  constructor(protected readonly arm: Arm, private readonly patch: Patch, private readonly to: Transform, readonly finish: Finish, protected readonly isClear: (q: Pose) => boolean, readonly rows: Rows = rowsOf(patch, finish)) {
    const n = this.rows.us.length * this.rows.vs.length;
    [this.poses, this.is, this.by, this.ways] = [Array.from({ length: n }, () => null), new Uint8Array(n), new Uint8Array(n), [arm.ready, ...(arm.others ?? [])]];
    this.ends = this.ways.map((q) => endOf(arm, q).p);
  }

  /** Another moment to find some. */
  goesOn(): void {
    const { rows, next, is } = this;
    for (let done = 0; done < MOST && !this.isFound;) {
      if (!next.length) {
        done += this.begins();
        continue;
      }
      const at = next.shift()!;
      // Bent as it is beside it, it may touch nothing where it did before.
      for (const j of beside(rows, at)) if (is[j] !== 1 && (is[j] !== 2 || is[at] === 1)) done += this.tries(j, this.poses[at]!, this.by[at]) ? 1 : MISS;
    }
  }

  /** In the arm's own frame. */
  place(at: number): Place {
    return this.placed(...this.on(at));
  }

  /** Its joints there; null where it can't work. */
  pose(at: number): Pose | null {
    return this.is[at] === 1 ? this.poses[at] : null;
  }

  /** Which of its ways it stands in there; 0 for the usual one. */
  stands(at: number): number {
    return this.by[at];
  }

  /** How far along and across the part a place is. */
  protected on(at: number): [u: number, v: number] {
    const { us, vs } = this.rows;
    return [us[at % us.length], vs[Math.floor(at / us.length)]];
  }

  protected placed(u: number, v: number): Place {
    const { p, n } = this.patch.at(u, v);
    return { p: applyTransform(this.to, p), n: matVec(this.to.R, n) };
  }

  /** Somewhere to begin: the places nearest to where its tool is when it is ready, spread out, one by one, but for those it has got to by then. The same again for what is left, with every other way to stand. */
  private begins(): number {
    const { arm, is, ways, way, ends: { [way]: end } } = this;
    if (!this.firsts) {
      const all = Array.from(is, (v, at) => ({ v, at, p: this.place(at).p })).filter(({ v }) => v !== 1).sort((a, b) => norm(sub(a.p, end)) - norm(sub(b.p, end))), every = Math.max(1, Math.floor(all.length / (way ? LEFT : FIRST)));
      this.firsts = all.filter((_, i) => i % every === 0).map(({ at }) => at);
    }
    const at = this.firsts.shift();
    if (at !== undefined) return is[at] === 1 ? 0 : this.tries(at, facing(arm, ways[way], this.place(at).p), way) ? 1 : MISS;
    this.firsts = null;
    this.isFound = ++this.way === ways.length || this.gets === is.length;
    return 0;
  }

  private tries(at: number, from: Pose, way: number): boolean {
    const { p, n } = this.place(at), { arm, finish: { off } } = this, q = aimed(arm, p, scale(n, -1) as Vec3, off, from, this.ways[way]), is = q ? (this.isClear(q) ? 1 : 2) : 3;
    if (is !== 1 && this.is[at] === 2) return !!q;
    this.is[at] = is;
    if (!q) return false;
    [this.poses[at], this.by[at]] = [q, way];
    this.next.push(at);
    this.gets += Number(this.is[at] === 1);
    return true;
  }
}
