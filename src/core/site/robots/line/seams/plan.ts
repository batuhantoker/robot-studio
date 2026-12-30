/** All that a robot does to each unit that stops at its place: worked out once, bit by bit for the picture to go on meanwhile, and then done to one unit after the other. */
import { apart } from '../../arm/path';
import type { Arm, Leg, Stop } from '../../arm/types';
import type { Planner } from '../../work/planner';
import type { Berth } from '../berth';
import { type Deed, chained } from './chain';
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
      const { stop, some, runs } = seam, left = new Set(some), mine: Deed[][] = [];
      let tries = 0;
      for (const run of runs) {
        if (!left.size || tries === WAYS) break;
        if (!run.some((h) => left.has(h.i))) continue;
        tries++;
        for (const chain of this.chains(seam, run)) {
          const some = chain.filter((d) => left.has(d.i));
          if (!some.length || !(yield* this.sure(rest, some[0].from, stop)) || !(yield* this.sure(some.at(-1)!.to, rest, stop))) continue;
          mine.push(some);
          for (const { i } of some) left.delete(i);
        }
      }
      deeds[stop].push(...mine.sort((a, b) => some.indexOf(a[0].i) - some.indexOf(b[0].i)).flat());
      can -= seam.can - mine.flat().length;
      if (can <= this.gets) return null;
    }
    return deeds;
  }

  private *sure(from: Stop, to: Stop, stop: number): Generator<undefined, Leg | null> {
    for (let leg = this.way(from, to, stop); ; leg = this.way(from, to, stop)) if (leg === undefined) yield; else return leg;
  }
}
