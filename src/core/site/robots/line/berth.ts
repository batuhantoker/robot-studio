/** A place where units stop, as an arm beside it sees it: where they stand, and what of the arm would be in their way. */
import { norm, sub } from '../../../math/linear/vec';
import { into } from '../../frames';
import { roomOf } from '../../line/places/size';
import type { Product } from '../../products/product';
import type { Spot } from '../../types';
import { pointsAt } from '../arm/aim';
import type { Arm, Leg } from '../arm/types';
import type { Held } from '../moves/held';
import { roomAt } from '../moves/room';
import { type Unit, backOf, every, keepsOff, unitsAt } from './units';

/** An arm keeps so far off a unit (m); a way is looked at every so often (s). */
const AIR = 0.03, EVERY = 0.05;
/** A tool that takes sheets from both sides is in the unit no further than this from where it does so (m). */
const NEAR = 0.34;

export class Berth {
  readonly units: readonly Unit[];
  /** From the stage to each unit, and to those that may stand at other places nearby. */
  private readonly backs: readonly Unit[];
  private readonly nearby: readonly Unit[];
  private readonly known: readonly WeakMap<Leg, boolean>[];
  /** With an empty hand, and with something in it. */
  private readonly outs = [new WeakMap<Leg | readonly number[], number>(), new WeakMap<Leg | readonly number[], number>()];

  /** `at` is where the line is on the stage, and `others` are the units at the places next to it. */
  constructor(private readonly arm: Arm, private readonly at: Spot, readonly stops: readonly number[], readonly product: Product, others: readonly Unit[] = []) {
    this.units = unitsAt(at, stops, product);
    [this.backs, this.nearby] = [this.units.map(backOf), others.map(backOf)];
    this.known = stops.map(() => new WeakMap());
  }

  /** Whether all of it, and what it holds, is out of the way of units that come and go. */
  isOut(q: readonly number[], held: Held | null = null): boolean {
    const { side, high } = roomOf(this.product).passes;
    return roomAt(this.arm, q, held).every((bar) => every(bar, ([x, y, z], wide) => Math.abs(into(this.at, { x, y, yaw: 0 }).y) - wide > side || z - wide > high));
  }

  /** Whether it touches nothing of a unit that stands there, nor does what it holds; without its tool, unless `all` counts. */
  isBeside(q: readonly number[], stop: number, all = false, held: Held | null = null): boolean {
    const room = roomAt(this.arm, q, held);
    return keepsOff(all ? room : room.filter((bar) => !bar.tool), [this.backs[stop], ...this.nearby], AIR);
  }

  /** Whether that is so all the way, but for what reaches round a sheet where the way begins and ends. */
  passes(leg: Leg, stop: number, held: Held | null = null): boolean {
    const is = this.known[stop].get(leg) ?? this.isClear(leg, stop, held);
    this.known[stop].set(leg, is);
    return is;
  }

  /** Whether that is so all the way. */
  staysOut(leg: Leg, held: Held | null): boolean {
    return this.outFrom(leg, held) === 0;
  }

  /** From when on it stays out of the way of units that come and go (s): on a way, or as it stands; Infinity where it ends in it. */
  outFrom(on: Leg | readonly number[], held: Held | null): number {
    const outs = this.outs[Number(!!held)], was = outs.get(on);
    if (was !== undefined) return was;
    let from = Infinity;
    if (!('time' in on)) from = this.isOut(on, held) ? 0 : Infinity;
    else for (let t = on.time; t > -EVERY && this.isOut(on.at(Math.max(t, 0)), held); t -= EVERY) from = Math.max(t, 0);
    outs.set(on, from);
    return from;
  }

  private isClear(leg: Leg, stop: number, held: Held | null): boolean {
    const { arm } = this, tip = (t: number) => pointsAt(arm, leg.at(t)).p, ends = arm.welds ? [tip(0), tip(leg.time)] : [], n = Math.ceil(leg.time / EVERY);
    return Array.from({ length: n + 1 }, (_, i) => (i / Math.max(n, 1)) * leg.time).every((t) => { const p = tip(t); return this.isBeside(leg.at(t), stop, ends.every((e) => norm(sub(e, p)) > NEAR), held); });
  }
}
