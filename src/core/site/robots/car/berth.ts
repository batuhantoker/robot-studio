/** A place where cars stop, as an arm beside it sees it: where they stand, and what of the arm would be in their way. */
import { rodrigues } from '../../../math/linear/mat3';
import { type Transform, applyTransform, compose, identityTransform, invert } from '../../../math/linear/transform';
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';
import { outside } from '../../car/body/surface';
import { PASSES, RIDES } from '../../car/places/size';
import { into } from '../../frames';
import type { Spot } from '../../types';
import { pointsAt } from '../arm/aim';
import type { Arm, Bar, Leg } from '../arm/types';
import type { Held } from '../moves/held';
import { roomAt } from '../moves/room';

/** A bar is looked at every so far along it, and an arm keeps so far off a car (m); a way is looked at every so often (s). */
const PIECE = 0.08, AIR = 0.03, EVERY = 0.05;
/** A tool that takes sheets from both sides is in the car no further than this from where it does so (m). */
const NEAR = 0.34;

function middles({ from, to }: Bar): Vec3[] {
  const way = sub(to, from), n = Math.max(1, Math.ceil(norm(way) / PIECE));
  return Array.from({ length: n + 1 }, (_, i) => add(from, scale(way, i / n)));
}

/** First as one bar, and more closely only where that isn't clear. */
const every = (bar: Bar, isClear: (p: Vec3, wide: number) => boolean): boolean => {
  const is = (b: Bar) => middles(b).every((p) => isClear(p, b.wide));
  return is(bar) || (!!bar.fine && bar.fine().every(is));
};

/** Takes a place on the car that stands at each stop of a line to the stage. */
export function carsAt(at: Spot, stops: readonly number[]): Transform[] {
  const line: Transform = { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, 0] };
  return stops.map((x) => compose(line, { ...identityTransform(), p: [x, 0, RIDES] }));
}

export class Berth {
  readonly cars: readonly Transform[];
  /** From the stage to each car, and to those that may stand at other places nearby. */
  private readonly backs: readonly Transform[];
  private readonly nearby: readonly Transform[];
  private readonly known: readonly WeakMap<Leg, boolean>[];
  /** With an empty hand, and with something in it. */
  private readonly outs = [new WeakMap<Leg | readonly number[], number>(), new WeakMap<Leg | readonly number[], number>()];

  /** `at` is where the line is on the stage, and `others` are the cars at the places next to it. */
  constructor(private readonly arm: Arm, private readonly at: Spot, readonly stops: readonly number[], others: readonly Transform[] = []) {
    this.cars = carsAt(at, stops);
    [this.backs, this.nearby] = [this.cars.map(invert), others.map(invert)];
    this.known = stops.map(() => new WeakMap());
  }

  /** Whether all of it, and what it holds, is out of the way of cars that come and go. */
  isOut(q: readonly number[], held: Held | null = null): boolean {
    return roomAt(this.arm, q, held).every((bar) => every(bar, ([x, y, z], wide) => Math.abs(into(this.at, { x, y, yaw: 0 }).y) - wide > PASSES.side || z - wide > PASSES.high));
  }

  /** Whether it touches nothing of a car that stands there, nor does what it holds; without its tool, unless `all` counts. */
  isBeside(q: readonly number[], stop: number, all = false, held: Held | null = null): boolean {
    const cars = [this.backs[stop], ...this.nearby];
    return roomAt(this.arm, q, held).every((bar) => (bar.tool && !all) || every(bar, (p, wide) => cars.every((back) => outside(applyTransform(back, p)) > wide + AIR)));
  }

  /** Whether that is so all the way, but for what reaches round a sheet where the way begins and ends. */
  passes(leg: Leg, stop: number, held: Held | null = null): boolean {
    const is = this.known[stop].get(leg) ?? this.isClear(leg, stop, held);
    this.known[stop].set(leg, is);
    return is;
  }

  /** From when on it stays out of the way of cars that come and go (s): on a way, or as it stands; Infinity where it ends in it. */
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
