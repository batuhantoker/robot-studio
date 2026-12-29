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

export class Berth {
  /** Takes a place on the car that stands at each stop to the stage. */
  readonly cars: readonly Transform[];
  private readonly known: readonly WeakMap<Leg, boolean>[];

  /** `at` is where the line is on the stage. */
  constructor(private readonly arm: Arm, private readonly at: Spot, readonly stops: readonly number[]) {
    const line: Transform = { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, 0] };
    this.cars = stops.map((x) => compose(line, { ...identityTransform(), p: [x, 0, RIDES] }));
    this.known = stops.map(() => new WeakMap());
  }

  /** Whether all of it is out of the way of cars that come and go. */
  isOut(q: readonly number[]): boolean {
    return this.arm.bars(q).every((bar) => every(bar, ([x, y, z], wide) => Math.abs(into(this.at, { x, y, yaw: 0 }).y) - wide > PASSES.side || z - wide > PASSES.high));
  }

  /** Whether it touches nothing of a car that stands there; without its tool, unless `all` counts. */
  isBeside(q: readonly number[], stop: number, all = false): boolean {
    const back = invert(this.cars[stop]);
    return this.arm.bars(q).every((bar) => (bar.tool && !all) || every(bar, (p, wide) => outside(applyTransform(back, p)) > wide + AIR));
  }

  /** Whether that is so all the way, but for what reaches round a sheet where the way begins and ends. */
  passes(leg: Leg, stop: number): boolean {
    const is = this.known[stop].get(leg) ?? this.isClear(leg, stop);
    this.known[stop].set(leg, is);
    return is;
  }

  private isClear(leg: Leg, stop: number): boolean {
    const { arm } = this, tip = (t: number) => pointsAt(arm, leg.at(t)).p, ends = arm.welds ? [tip(0), tip(leg.time)] : [], n = Math.ceil(leg.time / EVERY);
    return Array.from({ length: n + 1 }, (_, i) => (i / Math.max(n, 1)) * leg.time).every((t) => { const p = tip(t); return this.isBeside(leg.at(t), stop, ends.every((e) => norm(sub(e, p)) > NEAR)); });
  }
}
