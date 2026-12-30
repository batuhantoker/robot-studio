/** A panel in a robot's hand, turned whichever way: the room it takes up, and whether that is free. */
import { between } from '../../../math/linear/segment';
import { type Transform, applyTransform } from '../../../math/linear/transform';
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';
import { into } from '../../frames';
import type { Solid } from '../../kind';
import { barsOf } from '../../products/bars';
import type { PanelId } from '../../products/car/panels';
import type { Arm, Bar } from '../arm/types';
import { type Held, carriedTo } from './held';

/** Its bars are looked at every so far (m). */
const PIECE = 0.12;
/** The parts next to its tool are always near what that holds, and all others keep so far off it (m). */
const NEXT = 2, AIR = 0.02;

/** All of it as one bar, and more exactly as those that lie on its sheet, each `more` wide than it is (m). */
export function barOf(at: Transform, what: PanelId, more = 0): Bar {
  const { one, all } = barsOf(what), put = ({ from, to, wide }: Bar): Bar => ({ from: applyTransform(at, from), to: applyTransform(at, to), wide: wide + more });
  return { ...put(one), fine: () => all.map(put) };
}

/** The one that an arm has, and how that is fixed to it. */
export const heldBar = (arm: Arm, q: readonly number[], { good, more }: Held, fixed: Transform): Bar => barOf(carriedTo(arm, q, fixed), good.what as PanelId, more);

/** Points along a bar. */
export function dots({ from, to }: Bar, every: number): Vec3[] {
  const way = sub(to, from), n = Math.max(1, Math.ceil(norm(way) / every));
  return Array.from({ length: n + 1 }, (_, i) => add(from, scale(way, i / n)));
}

/** How far a place is from a solid (m). */
export function offFrom({ shape, at, size: [l, w, h] }: Solid, [x, y, z]: Vec3): number {
  const p = into(at, { x, y, yaw: 0 }), aside = shape === 'drum' ? Math.max(Math.hypot(p.x, p.y) - l / 2, 0) : Math.hypot(Math.max(Math.abs(p.x) - l / 2, 0), Math.max(Math.abs(p.y) - w / 2, 0));
  return Math.hypot(aside, Math.max(at.z - z, z - at.z - h, 0));
}

/** Whether it meets none of these, nor the floor, nor the arm that has it. */
export function isFree(bar: Bar, solids: readonly Solid[], arm: Arm, q: readonly number[]): boolean {
  const bars = bar.fine?.() ?? [bar], own = arm.bars(q).filter((b) => !b.tool).slice(0, -NEXT);
  // The ball round all of it: what is further off than that can't meet any of its bars.
  const mid = scale(add(bar.from, bar.to), 0.5), round = Math.max(...[bar, ...bars].map((b) => Math.max(norm(sub(b.from, mid)), norm(sub(b.to, mid))) + b.wide)), near = solids.filter((s) => !s.mark && offFrom(s, mid) <= round);
  const isOff = (b: Bar) => dots(b, PIECE).every((p) => p[2] > b.wide && near.every((s) => offFrom(s, p) > b.wide));
  const isBy = (a: Bar) => between(a.from, a.to, mid, mid) > a.wide + round + AIR || bars.every((b) => between(a.from, a.to, b.from, b.to) > a.wide + b.wide + AIR);
  return (isOff(bar) || bars.every(isOff)) && own.every((o) => (o.fine?.() ?? [o]).every(isBy));
}
