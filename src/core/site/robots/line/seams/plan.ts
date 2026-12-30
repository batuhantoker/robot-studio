/** All that a robot does to each unit that stops at its place: worked out once, bit by bit for the picture to go on meanwhile, and then done to one unit after the other. */
import { apart } from '../../arm/path';
import type { Arm, Leg, Stop } from '../../arm/types';
import type { Planner } from '../../work/planner';
import type { Berth } from '../berth';
import { type Deed, type Step, before, chained, thereAndBack } from './chain';
import type { Held, Holding } from './holding';
import { runsOf } from './runs';

/** So many places to wait are tried, and from each of them so many ways to do a seam. */
const PLACES = 8, WAYS = 5;

/** An arm at its place, and what falls to it there. */
export interface Setting {
  arm: Arm;
  planner: Planner;
  berth: Berth;
  holding: Holding;
  /** For each stop, those of one seam together. */
  share: readonly (readonly (readonly number[])[])[];
  /** Where it could wait for the next unit. */
  waits(): readonly Stop[];
}

/** Things that are done one after the other, and the ways it can do them, the best first. */
interface Seam {
  stop: number;
  some: readonly number[];
  runs: readonly (readonly Held[])[];
  /** What of them it can do at all. */
  can: number;
  chains: Map<readonly Held[], Deed[][]>;
}

export class Plan {
  /** For each stop, in the order they are done. */
  deeds: readonly (readonly Deed[])[] = [];
  /** Where it waits: near to where its work begins and ends, and out of the way of units. Null where there is no such place. */
  rest: Stop | null = null;
  isReady = false;
  private readonly work = this.goes();

  constructor(private readonly set: Setting) {}

  /** Another moment to think. */
  goesOn(): void {
    this.isReady = !!this.work.next().done;
  }

  get canBegin(): boolean {
    return this.isReady;
  }

  get isDone(): boolean {
    return this.isReady;
  }

  /** So many of the things that fall to it, and so many it gets to. */
  get share(): number {
    return this.set.share.flat(2).length;
  }

  get gets(): number {
    return this.deeds.flat().length;
  }

  /** A way from one place to another past the unit at that stop: null where there is none, undefined while that isn't known. */
  way(from: Stop, to: Stop, stop: number, fits: (leg: Leg) => boolean = () => true): Leg | null | undefined {
    const { arm, planner, berth } = this.set;
    return planner.trip(from, to, { gap: arm.grip.max }, { swings: true, fits: (leg) => berth.passes(leg, stop) && fits(leg) });
  }

  /** On along the row that a place is on, towards its end: only there it is sure to get out. */
  on(here: Stop, stop: number): Step | undefined {
    return this.deeds[stop].flatMap((d) => [...(d.along ? [{ at: d.from, leg: d.along, to: d.to }] : []), ...before(d)]).find(({ at }) => at === here);
  }

  private *goes(): Generator<undefined, void> {
    const { arm, holding, share, waits } = this.set, seams: Seam[] = [];
    for (const [stop, of] of share.entries()) for (const some of of) {
      const runs = yield* runsOf(arm, holding, some, stop);
      seams.push({ stop, some, runs, can: new Set(runs.flat().map((h) => h.i)).size, chains: new Map() });
    }
    const ends = seams.flatMap((s) => (s.runs.length ? this.chains(s, s.runs[0]) : [])).flatMap((c) => [c[0].from, c.at(-1)!.to]), far = (s: Stop) => ends.reduce((sum, e) => sum + apart(s, e), 0);
    const most = seams.reduce((sum, s) => sum + s.can, 0);
    yield;
    for (const { at } of waits().map((stop) => ({ at: stop, far: far(stop) })).sort((a, b) => a.far - b.far).slice(0, most ? PLACES : 0)) {
      const deeds = yield* this.from(at, seams, most);
      if (deeds) [this.rest, this.deeds] = [at, deeds];
      if (this.gets === most) return;
    }
  }

  private chains(seam: Seam, run: readonly Held[]): Deed[][] {
    const { arm, holding } = this.set, was = seam.chains.get(run) ?? chained(arm, holding, run, seam.stop);
    seam.chains.set(run, was);
    return was;
  }

  /** What it gets to and back from when it waits there; null as soon as that is no more than what it gets to from somewhere else. */
  private *from(rest: Stop, seams: readonly Seam[], most: number): Generator<undefined, Deed[][] | null> {
    const deeds: Deed[][] = this.set.share.map(() => []);
    let can = most;
    for (const seam of seams) {
      const { stop, some } = seam, left = new Set(some), mine: (readonly Deed[])[] = [];
      for (let more = yield* this.best(rest, seam, left); more.length; more = left.size ? yield* this.best(rest, seam, left) : []) {
        mine.push(...more);
        for (const { i } of more.flat()) left.delete(i);
      }
      deeds[stop].push(...mine.sort((a, b) => some.indexOf(a[0].i) - some.indexOf(b[0].i)).flat());
      can -= seam.can - mine.flat().length;
      if (can <= this.gets) return null;
    }
    return deeds;
  }

  /** The first run that does all it has of what is left, or else the one that does most of it. */
  private *best(rest: Stop, seam: Seam, left: ReadonlySet<number>): Generator<undefined, (readonly Deed[])[]> {
    let best: (readonly Deed[])[] = [];
    for (const run of seam.runs.filter((r) => r.some((h) => left.has(h.i))).slice(0, WAYS)) {
      const does: (readonly Deed[])[] = [], all = run.filter((h) => left.has(h.i)).length;
      for (const chain of this.chains(seam, run)) does.push(yield* this.round(rest, chain, chain.filter((d) => left.has(d.i)), seam.stop));
      if (does.flat().length > best.flat().length) best = does.filter((some) => some.length);
      if (best.flat().length === all) break;
    }
    return best;
  }

  /** These of a chain, in at one end and out at the other; or both at the one end where it can. */
  private *round(rest: Stop, chain: readonly Deed[], some: readonly Deed[], stop: number): Generator<undefined, readonly Deed[]> {
    if (!some.length) return some;
    const there = yield* this.sure(rest, some[0].from, stop), back = yield* this.sure(some.at(-1)!.to, rest, stop);
    if (there && back) return some;
    if ((!there && !back) || some.length < 3 || some[0].along) return [];
    const both = thereAndBack(this.set.arm, chain, some, !there);
    return (yield* this.sure(rest, both[0].from, stop)) && (yield* this.sure(both.at(-1)!.to, rest, stop)) ? both : [];
  }

  private *sure(from: Stop, to: Stop, stop: number): Generator<undefined, Leg | null> {
    for (let leg = this.way(from, to, stop); ; leg = this.way(from, to, stop)) if (leg === undefined) yield; else return leg;
  }
}
