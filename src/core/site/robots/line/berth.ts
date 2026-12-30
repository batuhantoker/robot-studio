/** A place where units stop, as an arm beside it sees it: where they stand, and what of the arm would be in their way. */
import { rodrigues } from '../../../math/linear/mat3';
import { type Transform, applyTransform, compose, identityTransform, invert } from '../../../math/linear/transform';
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';
import { into } from '../../frames';
import type { Layout } from '../../layout';
import { builtAt } from '../../line/built';
import { RIDES, roomOf } from '../../line/places/size';
import type { Product } from '../../products/product';
import type { Spot } from '../../types';
import { pointsAt } from '../arm/aim';
import type { Arm, Bar, Leg } from '../arm/types';
import type { Held } from '../moves/held';
import { roomAt } from '../moves/room';

/** A bar is looked at every so far along it, and an arm keeps so far off a unit (m); a way is looked at every so often (s). */
const PIECE = 0.08, AIR = 0.03, EVERY = 0.05;
/** A tool that takes sheets from both sides is in the unit no further than this from where it does so (m). */
const NEAR = 0.34;
/** Those at other places count when no more than this is between them and what an arm reaches (m). */
const BY = 0.2;

type Check = (p: Vec3, wide: number) => boolean;

/** One that stands somewhere, or may: from its own frame to the stage. */
export interface Unit extends Transform {
  product: Product;
}

function along({ from, to, wide }: Bar, isClear: Check): boolean {
  const way = sub(to, from), n = Math.max(1, Math.ceil(norm(way) / PIECE));
  for (let i = 0; i <= n; i++) if (!isClear(add(from, scale(way, i / n)), wide)) return false;
  return true;
}

/** First as one bar, and more closely only where that isn't clear. */
const every = (bar: Bar, isClear: Check): boolean => along(bar, isClear) || (!!bar.fine && bar.fine().every((b) => along(b, isClear)));

/** Whether a bar is so far off a unit that nobody has to look where that has its panels. */
function isOff({ from, to, wide }: Bar, back: Unit): boolean {
  const a = applyTransform(back, from), b = applyTransform(back, to), far = 2 * (wide + AIR), [lo, hi] = back.product.box;
  return a.some((v, k) => Math.max(v, b[k]) < lo[k] - far || Math.min(v, b[k]) > hi[k] + far);
}

/** Those that stand at each stop of a line. */
export function unitsAt(at: Spot, stops: readonly number[], product: Product): Unit[] {
  const line: Transform = { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, 0] };
  return stops.map((x) => ({ ...compose(line, { ...identityTransform(), p: [x, 0, RIDES] }), product }));
}

/** Those that may stand at other places than this, near to one that reaches so far from there. */
export function unitsNear(layout: Layout, on: string, [x, y]: Vec3, far: number): Unit[] {
  return [...layout.items].flatMap(([id, { item: { at }, kind, it }]) => {
    if (id === on || !kind.stops) return [];
    const product = builtAt(layout, id), { half } = roomOf(product);
    return unitsAt(at, kind.stops(it), product).filter(({ p }) => Math.hypot(p[0] - x, p[1] - y) < far + half + BY);
  });
}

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
    const back = (unit: Unit): Unit => ({ ...invert(unit), product: unit.product });
    this.units = unitsAt(at, stops, product);
    [this.backs, this.nearby] = [this.units.map(back), others.map(back)];
    this.known = stops.map(() => new WeakMap());
  }

  /** Whether all of it, and what it holds, is out of the way of units that come and go. */
  isOut(q: readonly number[], held: Held | null = null): boolean {
    const { side, high } = roomOf(this.product).passes;
    return roomAt(this.arm, q, held).every((bar) => every(bar, ([x, y, z], wide) => Math.abs(into(this.at, { x, y, yaw: 0 }).y) - wide > side || z - wide > high));
  }

  /** Whether it touches nothing of a unit that stands there, nor does what it holds; without its tool, unless `all` counts. */
  isBeside(q: readonly number[], stop: number, all = false, held: Held | null = null): boolean {
    const units = [this.backs[stop], ...this.nearby];
    return roomAt(this.arm, q, held).every((bar) => {
      const near = bar.tool && !all ? [] : units.filter((back) => !isOff(bar, back));
      return !near.length || every(bar, (p, wide) => near.every((back) => back.product.outside(applyTransform(back, p)) > wide + AIR));
    });
  }

  /** Whether that is so all the way, but for what reaches round a sheet where the way begins and ends. */
  passes(leg: Leg, stop: number, held: Held | null = null): boolean {
    const is = this.known[stop].get(leg) ?? this.isClear(leg, stop, held);
    this.known[stop].set(leg, is);
    return is;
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
