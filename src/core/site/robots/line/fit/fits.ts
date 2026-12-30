/** How a robot gets panels off their conveyor, glass past a nozzle for its glue, and all of them onto the units that stop there: worked out once for each, bit by bit for the picture to go on meanwhile. */
import { type Transform, compose, identityTransform } from '../../../../math/linear/transform';
import { type Good, newGood } from '../../../goods';
import { needsGlue } from '../../../line/crafts/glue';
import { partOf, whatOf } from '../../../products/all';
import type { Leg, Stop } from '../../arm/types';
import type { Held } from '../../moves/held';
import type { Task } from '../task';
import type { Wanted } from '../ways';
import { roundsPast } from './glued';
import { type Grasp, elsewhereOf, graspsOf } from './grasps';
import { holdOf, standsAt } from './stands';
import { type Placed, type Taken, puts, takes } from './straight';
import { type Fit, type Setting, type Whole, made, stopAt, wholes } from './whole';

/** So many ways for all of it are tried, and for so many of them it searches. */
const PAIRS = 12, SEARCHED = 4;
/** Where the best way to hold a panel doesn't do, so many others that get it onto the unit are tried. */
const ELSEWHERE = 6;

/** Why it can't do anything with one: its tool doesn't hold it, it is too heavy, it has no nozzle for its glue, or it doesn't get there. */
export interface Fails {
  what: string;
  why: 'holds' | 'heavy' | 'hanger' | 'glue' | 'unit' | 'way';
}

export class Fits implements Task {
  isReady = false;
  readonly all: Fit[] = [];
  readonly fails: Fails[] = [];
  private readonly work = this.goes();

  constructor(private readonly set: Setting) {}

  /** Once it knows them all it looks for quicker ways. */
  goesOn(): void {
    if (this.isReady) this.set.ways.goesOn();
    else this.isReady = !!this.work.next().done;
  }

  get canBegin(): boolean {
    return this.isReady || this.all.length > 0;
  }

  get isDone(): boolean {
    return this.isReady && !this.set.ways.isOpen;
  }

  get own(): number[] {
    return this.set.share.map(({ i }) => i);
  }

  get gets(): number {
    return this.all.length;
  }

  get lacks(): Task['lacks'] {
    const { fails, set: { nozzle, arm: { grip: { bolts = false } } } } = this, [why, ...others] = new Set(fails.map((f) => f.why));
    if (!nozzle && fails.some((f) => f.why === 'glue')) return 'nozzle';
    if (fails.some(({ what }) => (partOf(what).by === 'bolts') !== bolts)) return bolts ? 'cups' : 'bolts';
    return others.length ? undefined : why === 'holds' ? 'hold' : why === 'heavy' ? 'strength' : undefined;
  }

  /** What the parts are called on the conveyor. */
  private called(i: number): string {
    const { product } = this.set.berth;
    return whatOf(product, product.pieces[i]);
  }

  /** Before the hanger of the first of them, by the first way to hold that. */
  near(): Stop | null {
    const { set, set: { arm, hung, share: [first] } } = this, what = first && this.called(first.i);
    if (!what) return null;
    for (const grasp of graspsOf(arm.grip, what)) for (const q of standsAt(arm, hung.get(what)!, grasp)) {
      const [taken] = takes(set, hung.get(what)!, grasp, q, newGood(what));
      if (taken) return stopAt([taken.on.at(-1)!], taken.onFurther);
    }
    return null;
  }

  private *goes(): Generator<undefined, void> {
    for (const { i, stop } of this.set.share) {
      const fit = yield* this.finds(i, stop);
      if (typeof fit === 'string') this.fails.push({ what: this.called(i), why: fit });
      else this.all.push(fit);
    }
  }

  private *finds(i: number, stop: number): Generator<undefined, Fit | Fails['why']> {
    const { set, set: { arm, berth, nozzle } } = this, what = this.called(i), place = compose(berth.units[stop], { ...identityTransform(), p: partOf(what).at }), good = newGood(what), best = graspsOf(arm.grip, what);
    if (arm.lifts !== null && good.mass > arm.lifts) return 'heavy';
    if (!best.length) return 'holds';
    if (needsGlue(what) && !nozzle) return 'glue';
    const first = yield* this.by(best, i, stop, place, good);
    if (typeof first !== 'string') return first;
    let tries = 0;
    for (const grasp of elsewhereOf(arm.grip, what)) {
      if (tries === ELSEWHERE) break;
      yield;
      if (!standsAt(arm, place, grasp).some((q) => puts(set, place, grasp, q, good, stop).length)) continue;
      tries++;
      const fit = yield* this.by([grasp], i, stop, place, good);
      if (typeof fit !== 'string') return fit;
    }
    return first;
  }

  /** Held in one of these ways. */
  private *by(grasps: readonly Grasp[], i: number, stop: number, place: Transform, good: Good): Generator<undefined, Fit | Fails['why']> {
    const { set, set: { arm, hung, nozzle } } = this, what = this.called(i), hangs = hung.get(what)!, all: Whole[] = [];
    let fails: Fails['why'] = 'hanger';
    for (const grasp of grasps) {
      const from: Taken[] = [], to: Placed[] = [];
      yield;
      for (const q of standsAt(arm, hangs, grasp)) { from.push(...takes(set, hangs, grasp, q, good)); yield; }
      if (!from.length) continue;
      const rounds = needsGlue(what) ? yield* roundsPast(set, grasp, what, nozzle!) : [null];
      if (fails !== 'unit') fails = rounds.length ? 'unit' : 'glue';
      if (rounds.length) for (const q of standsAt(arm, place, grasp)) { to.push(...puts(set, place, grasp, q, good, stop)); yield; }
      for (const a of from) all.push(...wholes(set, grasp, a, rounds, to, this.all[0]?.touch.out[0]));
    }
    const fits = all.sort((x, y) => x.time - y.time).slice(0, PAIRS).map((w) => made(set, { i, what, stop }, w, hangs));
    // Best it can go and get its glue while units come and go.
    for (const out of needsGlue(what) ? [true, false] : [false]) for (const fit of fits) if (yield* this.goesAll(fit, good, { searches: false, out })) return fit;
    for (const fit of fits.slice(0, SEARCHED)) if (yield* this.goesAll(fit, good, { searches: true })) return fit;
    return all.length ? 'way' : fails;
  }

  /** Whether there is a way to the unit with it, past the nozzle where it has to go there, and one back. */
  private *goesAll({ off, glue, before, near, stop, fixed, deep }: Fit, good: Good, { searches, out = false }: Wanted): Generator<undefined, boolean> {
    const held = { good, hold: holdOf(this.set.arm), fixed, deep };
    if (glue && !(yield* this.sure(off, glue.at, held, stop, { searches, out }))) return false;
    return !!(yield* this.sure(glue?.at ?? off, before, held, stop, { searches })) && !!(yield* this.sure(before, near, null, stop, { searches }));
  }

  private *sure(from: Stop, to: Stop, held: Held | null, stop: number, wanted: Wanted): Generator<undefined, Leg | null> {
    for (;;) {
      const leg = this.set.ways.go(from, to, held, stop, wanted);
      if (leg !== undefined) return leg;
      yield;
    }
  }
}
