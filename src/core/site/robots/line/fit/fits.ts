/** How a robot gets panels off their conveyor, glass past a nozzle for its glue, and all of them onto the units that stop there: worked out once for each, bit by bit for the picture to go on meanwhile. */
import { type Transform, compose, identityTransform } from '../../../../math/linear/transform';
import { type Good, newGood } from '../../../goods';
import { needsGlue } from '../../../line/crafts/glue';
import { partOf, whatOf } from '../../../products/all';
import { mostOf, paced } from '../../arm/pace';
import type { Leg, Poses, Stop } from '../../arm/types';
import { type Held, fixedAs } from '../../moves/held';
import type { Task } from '../task';
import type { Ways } from '../ways';
import { type Nozzle, type Round, roundsPast } from './glued';
import { type Grasp, graspsOf } from './grasps';
import { holdOf, standsAt, unwound } from './stands';
import { type Placed, type Taken, type There, puts, takes } from './straight';

/** How fast it goes to a panel, off with it, past the nozzle, onto the unit and away again (m/s). */
const PACE = { on: 0.4, lifts: 0.3, glue: 0.25, in: 0.25, out: 0.4 };
/** So many ways for all of it are tried, and for so many of them it searches; from one pose at the conveyor only the nearest ways past the nozzle count. */
const PAIRS = 12, SEARCHED = 4, NEAREST = 3;

/** One panel for the units at one stop. */
export interface Fit {
  i: number;
  what: string;
  stop: number;
  fixed: Transform;
  /** How much further than its tool each cup finds the panel (m). */
  deep: readonly number[];
  /** Before the hanger, at it with the panel still on it or in its hand, and away from there with it. */
  near: Stop;
  touch: Stop;
  has: Stop;
  off: Stop;
  /** For glass: before the nozzle, once round past that and back, and how much of the glue is on after so long. */
  glue?: { id: string; at: Stop; leg: Leg; laid(t: number): number };
  /** Before the unit, and with the panel in its place. */
  before: Stop;
  there: Stop;
  /** Straight to the panel and back; off the hooks with it and back onto them; onto the unit and back. */
  on: Leg;
  leaves: Leg;
  lifts: Leg;
  lowers: Leg;
  in: Leg;
  out: Leg;
}

export interface Setting extends There {
  ways: Ways;
  /** Where each panel hangs at the front of the conveyor. */
  hung: ReadonlyMap<string, Transform>;
  /** What falls to it, and at which stop. */
  share: readonly { i: number; stop: number }[];
  /** Where glass gets its glue. */
  nozzle?: Nozzle | null;
}

/** Why it can't do anything with one: its tool doesn't hold it, it is too heavy, it has no nozzle for its glue, or it doesn't get there. */
export interface Fails {
  what: string;
  why: 'holds' | 'heavy' | 'hanger' | 'glue' | 'unit' | 'way';
}

const back = (poses: Poses): Poses => [...poses].reverse();
const stopAt = (poses: Poses, further?: Poses): Stop => ({ out: poses, lean: 0, further: further?.length ? further : undefined });

/** One way for all of it: off the hanger, past the nozzle for glass, and onto the unit. */
interface Whole { grasp: Grasp; a: Taken; round: Round | null; b: Placed; time: number }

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

  get share(): number {
    return this.set.share.length;
  }

  get gets(): number {
    return this.all.length;
  }

  get lacks(): Task['lacks'] {
    const { fails, set: { nozzle, arm: { grip: { bolts = false } } } } = this;
    if (!nozzle && fails.some(({ why }) => why === 'glue')) return 'nozzle';
    return fails.some(({ what }) => (partOf(what).by === 'bolts') !== bolts) ? (bolts ? 'cups' : 'bolts') : undefined;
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
    const { set, set: { arm, berth, hung, nozzle } } = this, what = this.called(i), hangs = hung.get(what)!, place = compose(berth.units[stop], { ...identityTransform(), p: partOf(what).at }), good = newGood(what), all: Whole[] = [];
    if (arm.lifts !== null && good.mass > arm.lifts) return 'heavy';
    const grasps = graspsOf(arm.grip, what);
    if (!grasps.length) return 'holds';
    if (needsGlue(what) && !nozzle) return 'glue';
    let fails: Fails['why'] = 'hanger';
    for (const grasp of grasps) {
      const from: Taken[] = [], to: Placed[] = [];
      yield;
      for (const q of standsAt(arm, hangs, grasp)) { from.push(...takes(set, hangs, grasp, q, good)); yield; }
      if (!from.length) continue;
      const rounds = needsGlue(what) ? yield* roundsPast(set, grasp, what, nozzle!) : [null];
      if (fails !== 'unit') fails = rounds.length ? 'unit' : 'glue';
      if (rounds.length) for (const q of standsAt(arm, place, grasp)) { to.push(...puts(set, place, grasp, q, good, stop)); yield; }
      for (const a of from) all.push(...this.wholes(grasp, a, rounds, to));
    }
    const fits = all.sort((x, y) => x.time - y.time).slice(0, PAIRS).map((w) => this.made(i, stop, w, hangs));
    for (const fit of fits) if (yield* this.goesAll(fit, good, false)) return fit;
    for (const fit of fits.slice(0, SEARCHED)) if (yield* this.goesAll(fit, good, true)) return fit;
    return all.length ? 'way' : fails;
  }

  /** All that can follow on taking a panel like that, and how long the joints need from one to the next. */
  private wholes(grasp: Grasp, a: Taken, rounds: readonly (Round | null)[], to: readonly Placed[]): Whole[] {
    const { arm } = this.set, { joints: fast } = mostOf(arm), first = this.all.at(0)?.touch.out[0] ?? a.q, takes = (p: readonly number[], q: readonly number[]) => Math.max(...p.map((v, k) => Math.abs(v - q[k]) / fast[k]));
    const near = (poses: Poses, q: readonly number[]) => { const by = unwound(arm, poses, q); return (some: Poses) => some.map((p) => p.map((v, k) => v + by[k])); };
    const past = rounds.map((r) => { const turn = r && near([...r.poses, ...r.further], a.q), round = r && { ...r, poses: turn!(r.poses), further: turn!(r.further) }; return { round, time: round ? takes(a.q, round.poses[0]) : 0 }; });
    return past.sort((x, y) => x.time - y.time).slice(0, NEAREST).flatMap(({ round, time }) => to.map((b) => {
      const q = round?.poses[0] ?? a.q, turn = near([...b.line, ...b.further], q), [there] = turn([b.q]);
      // From the unit it goes on to the next panel.
      return { grasp, a, round, b: { q: there, line: turn(b.line), further: turn(b.further) }, time: time + takes(q, there) + takes(there, first) };
    }));
  }

  private made(i: number, stop: number, { grasp, a, round, b }: Whole, hangs: Transform): Fit {
    const { arm, nozzle } = this.set, last = a.lifts.length - 1, past = round && paced(arm, round.poses, [round.from, round.to], PACE.glue);
    return {
      i, what: this.called(i), stop, fixed: fixedAs(arm, a.q, hangs), deep: grasp.deep,
      near: stopAt([a.on.at(-1)!], a.onFurther), touch: stopAt(a.on), has: stopAt(a.lifts), off: stopAt([a.lifts.at(-1)!], a.liftsFurther), before: stopAt([b.line.at(-1)!], b.further), there: stopAt(b.line),
      ...(round && { glue: { id: nozzle!.id, at: stopAt([round.poses[0]], round.further), leg: past!, laid: (t) => Math.min(Math.max((past!.passed(t) - round.from) / (round.to - round.from), 0), 1) } }),
      on: paced(arm, back(a.on), [], PACE.on), leaves: paced(arm, a.on, [], PACE.on), lifts: paced(arm, a.lifts, [a.corner], PACE.lifts), lowers: paced(arm, back(a.lifts), [last - a.corner], PACE.lifts), in: paced(arm, back(b.line), [], PACE.in), out: paced(arm, b.line, [], PACE.out),
    };
  }

  /** Whether there is a way to the unit with it, past the nozzle where it has to go there, and one back. */
  private *goesAll({ off, glue, before, near, stop, fixed, deep }: Fit, good: Good, searches: boolean): Generator<undefined, boolean> {
    const held = { good, hold: holdOf(this.set.arm), fixed, deep }, stops = glue ? [off, glue.at, before] : [off, before];
    for (let k = 1; k < stops.length; k++) if (!(yield* this.sure(stops[k - 1], stops[k], held, stop, searches))) return false;
    return !!(yield* this.sure(before, near, null, stop, searches));
  }

  private *sure(from: Stop, to: Stop, held: Held | null, stop: number, searches: boolean): Generator<undefined, Leg | null> {
    for (;;) {
      const leg = this.set.ways.go(from, to, held, stop, { searches });
      if (leg !== undefined) return leg;
      yield;
    }
  }
}
