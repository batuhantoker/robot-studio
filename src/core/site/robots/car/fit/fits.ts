/** How a robot gets panels off their conveyor and onto the cars that stop there: worked out once for each, bit by bit for the picture to go on meanwhile. */
import { matVec } from '../../../../math/linear/mat3';
import { type Transform, compose, identityTransform } from '../../../../math/linear/transform';
import { type Vec3, add, norm, scale, sub } from '../../../../math/linear/vec';
import { PIECES } from '../../../car/crafts/fit';
import { PANELS, type PanelId } from '../../../car/panels';
import { type Good, newGood } from '../../../goods';
import { mostOf, paced } from '../../arm/pace';
import type { Arm, Hold, Leg, Poses, Stop } from '../../arm/types';
import { type Held, fixedAs } from '../../moves/held';
import type { Planner } from '../../work/planner';
import type { Task } from '../at-car';
import type { Berth } from '../berth';
import type { Ways } from '../ways';
import { type Grasp, graspsOf } from './grasps';
import { leads, standsAt, unwound } from './stands';

/** It stops so far before a hanger; lifts a panel so far off its hooks; and is so far before the car that the panel, as thick as it is, has so much air, or at least so far (m). */
const BEFORE = 0.45, LIFTED = 0.08, AIR = 0.2, LEAST = 0.35;
/** Ways that need more room begin that much further back, and the straight ways are made of such steps (m). */
const FURTHER = 0.3, STEP = 0.03;
/** How fast it goes to a panel, off with it, onto the car and away again (m/s). */
const PACE = { on: 0.4, lifts: 0.3, in: 0.25, out: 0.4 };
/** So many pairs of a pose at the conveyor and one at the car are tried, and for so many of them a way is searched for. */
const PAIRS = 12, SEARCHED = 4;
/** What is in its hand already is fixed there as it would be by a way to hold it that is no further off than that (m, and as much for the turn). */
const SAME = 5e-3;

/** One panel for the cars at one stop. */
export interface Fit {
  i: number;
  what: PanelId;
  stop: number;
  fixed: Transform;
  /** How much further than its tool each cup finds the panel (m). */
  deep: readonly number[];
  /** Before the hanger, at it with the panel still on it or in its hand, and away from there with it. */
  near: Stop;
  touch: Stop;
  has: Stop;
  off: Stop;
  /** Before the car, and with the panel in its place. */
  before: Stop;
  there: Stop;
  /** Straight to the panel and back; off the hooks with it and back onto them; onto the car and back. */
  on: Leg;
  leaves: Leg;
  lifts: Leg;
  lowers: Leg;
  in: Leg;
  out: Leg;
}

export interface Setting {
  arm: Arm;
  planner: Planner;
  berth: Berth;
  ways: Ways;
  /** Where each panel hangs at the front of the conveyor. */
  hung: ReadonlyMap<PanelId, Transform>;
  /** What falls to it, and at which stop. */
  share: readonly { i: number; stop: number }[];
  /** What it has in its hand already, which stays as it is held. */
  held?: Held | null;
}

/** Why it can't do anything with one: its tool doesn't hold it, it is too heavy, or it doesn't get there. */
export interface Fails {
  what: PanelId;
  why: 'holds' | 'heavy' | 'hanger' | 'car' | 'way';
}

/** A panel is held whichever way it is turned, so none of this counts but how far the jaws are open. */
export const holdOf = ({ grip: { min, max } }: Pick<Arm, 'grip'>): Hold => ({ at: [0, 0, 0], turn: 0, lean: 0, gap: min, open: max });

const steps = (far: number): number[] => Array.from({ length: Math.round(far / STEP) }, (_, k) => (k + 1) * STEP);
const back = (poses: Poses): Poses => [...poses].reverse();
const stopAt = (poses: Poses, further?: Poses): Stop => ({ out: poses, lean: 0, further: further?.length ? further : undefined });

interface Taken { q: number[]; on: Poses; onFurther: Poses; lifts: Poses; liftsFurther: Poses; corner: number }
interface Placed { q: number[]; line: Poses; further: Poses }

export class Fits implements Task {
  isReady = false;
  readonly all: Fit[] = [];
  readonly fails: Fails[] = [];
  private readonly work = this.goes();

  constructor(private readonly set: Setting) {}

  goesOn(): void {
    this.isReady = !!this.work.next().done;
  }

  get share(): number {
    return this.set.share.length;
  }

  get gets(): number {
    return this.all.length;
  }

  private *goes(): Generator<undefined, void> {
    for (const { i, stop } of this.set.share) {
      const fit = yield* this.finds(i, stop);
      if (typeof fit === 'string') this.fails.push({ what: PIECES[i], why: fit });
      else this.all.push(fit);
    }
  }

  private *finds(i: number, stop: number): Generator<undefined, Fit | Fails['why']> {
    const { arm, berth, hung } = this.set, first = this.all.at(0)?.touch.out[0], what = PIECES[i], hangs = hung.get(what)!, place = compose(berth.cars[stop], { ...identityTransform(), p: PANELS[what].at }), good = newGood(what);
    if (arm.lifts !== null && good.mass > arm.lifts) return 'heavy';
    const grasps = graspsOf(arm.grip, what), { joints: fast } = mostOf(arm), takes = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((v, k) => Math.abs(v - b[k]) / fast[k])), pairs: { grasp: Grasp; a: Taken; b: Placed; time: number }[] = [];
    if (!grasps.length) return 'holds';
    let isTaken = false;
    for (const grasp of grasps) {
      const from: Taken[] = [], to: Placed[] = [];
      yield;
      for (const q of standsAt(arm, hangs, grasp)) { from.push(...this.takes(hangs, grasp, q, good)); yield; }
      isTaken ||= from.length > 0;
      if (from.length) for (const q of standsAt(arm, place, grasp)) { to.push(...this.puts(place, grasp, q, good, stop)); yield; }
      for (const a of from) for (const b of to) {
        const by = unwound(arm, [...b.line, ...b.further], a.q), turn = (poses: Poses) => poses.map((q) => q.map((v, k) => v + by[k])), [q] = turn([b.q]);
        // From there it goes on to the next panel.
        pairs.push({ grasp, a, b: { q, line: turn(b.line), further: turn(b.further) }, time: takes(a.q, q) + takes(q, first ?? a.q) });
      }
    }
    const fits = pairs.sort((x, y) => x.time - y.time).slice(0, PAIRS).map(({ grasp, a, b }) => this.made(i, stop, grasp, a, b, hangs));
    for (const fit of fits) if (yield* this.goesBoth(fit, good, false)) return fit;
    for (const fit of fits.slice(0, SEARCHED)) if (yield* this.goesBoth(fit, good, true)) return fit;
    return pairs.length ? 'way' : isTaken ? 'car' : 'hanger';
  }

  /** Straight before a hanger and to it, up with the panel and back out; none where it can't, or would be in the way of cars. */
  private takes(at: Transform, grasp: Grasp, q: readonly number[], good: Good): Taken[] {
    const { arm, arm: { grip: { min, max } }, planner, berth } = this.set, n = matVec(at.R, grasp.n), out = steps(BEFORE + FURTHER).map((d) => scale(n, d)), up = steps(LIFTED).map((d): Vec3 => [0, 0, d]), k = Math.round(BEFORE / STEP) + 1, m = up.length + k;
    const by = unwound(arm, [q], arm.ready), first = q.map((v, j) => v + by[j]), line = leads(arm, at, grasp, out, first), lifts = line.length < k ? [] : leads(arm, at, grasp, [...up, ...out.map((d) => add(d, up.at(-1)!))], first);
    if (line.length < k || lifts.length < m) return [];
    const held = { good, hold: holdOf(arm), fixed: fixedAs(arm, first, at) }, on = line.slice(0, k), off = lifts.slice(0, m);
    const isGood = this.isAsHeld(good, held.fixed) && [on[0], on.at(-1)!].every((p) => berth.isOut(p)) && berth.isOut(off.at(-1)!, held) && planner.isClear(on, { gap: max }) && planner.isClear(off, { held, gap: min });
    return isGood ? [{ q: first, on, onFurther: line.slice(k), lifts: off, liftsFurther: lifts.slice(m), corner: up.length }] : [];
  }

  private isAsHeld({ what }: Good, fixed: Transform): boolean {
    const { held } = this.set, was = held?.good.what === what ? held.fixed : null;
    return !was || (norm(sub(was.p, fixed.p)) < SAME && was.R.every((v, i) => Math.abs(v - fixed.R[i]) < SAME));
  }

  /** Straight onto the car; none where it can't. */
  private puts(at: Transform, grasp: Grasp, q: readonly number[], good: Good, stop: number): Placed[] {
    const { arm, arm: { grip: { min } }, planner, berth } = this.set, n = matVec(at.R, grasp.n), thick = good.size.reduce((sum, v, j) => sum + v * grasp.n[j] ** 2, 0), far = Math.max(LEAST, thick + AIR), k = Math.round(far / STEP) + 1;
    const line = leads(arm, at, grasp, steps(far + FURTHER).map((d) => scale(n, d)), q), held: Held = { good, hold: holdOf(arm), fixed: fixedAs(arm, q, at) };
    if (line.length < k) return [];
    const poses = line.slice(0, k), isGood = poses.every((p, j) => j % 2 || berth.isBeside(p, stop)) && berth.isBeside(poses.at(-1)!, stop, true, held) && planner.isClear(poses, { held, gap: min });
    return isGood ? [{ q: [...q], line: poses, further: line.slice(k) }] : [];
  }

  private made(i: number, stop: number, grasp: Grasp, a: Taken, b: Placed, hangs: Transform): Fit {
    const { arm } = this.set, last = a.lifts.length - 1;
    return {
      i, what: PIECES[i], stop, fixed: fixedAs(arm, a.q, hangs), deep: grasp.deep,
      near: stopAt([a.on.at(-1)!], a.onFurther), touch: stopAt(a.on), has: stopAt(a.lifts), off: stopAt([a.lifts.at(-1)!], a.liftsFurther), before: stopAt([b.line.at(-1)!], b.further), there: stopAt(b.line),
      on: paced(arm, back(a.on), [], PACE.on), leaves: paced(arm, a.on, [], PACE.on), lifts: paced(arm, a.lifts, [a.corner], PACE.lifts), lowers: paced(arm, back(a.lifts), [last - a.corner], PACE.lifts), in: paced(arm, back(b.line), [], PACE.in), out: paced(arm, b.line, [], PACE.out),
    };
  }

  /** Whether there is a way to the car with it, and one back. */
  private *goesBoth({ off, before, near, stop, fixed }: Fit, good: Good, searches: boolean): Generator<undefined, boolean> {
    return !!(yield* this.sure(off, before, { good, hold: holdOf(this.set.arm), fixed }, stop, searches)) && !!(yield* this.sure(before, near, null, stop, searches));
  }

  private *sure(from: Stop, to: Stop, held: Held | null, stop: number, searches: boolean): Generator<undefined, Leg | null> {
    for (;;) {
      const leg = this.set.ways.go(from, to, held, stop, { searches });
      if (leg !== undefined) return leg;
      yield;
    }
  }
}
