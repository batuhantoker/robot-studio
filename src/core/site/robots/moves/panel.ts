/** A panel in a robot's hand, turned whichever way: the room it takes up, and whether that is free. */
import { matVec } from '../../../math/linear/mat3';
import { between } from '../../../math/linear/segment';
import { type Transform, applyTransform } from '../../../math/linear/transform';
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';
import { into } from '../../frames';
import type { Solid } from '../../kind';
import type { Arm, Bar } from '../arm/types';

/** It is made of bars that lie side by side, each about as wide as that, and is looked at every so far along them (m). */
const THIN = 0.18, THICK = 0.28, PIECE = 0.12;
/** So much of its round ends is past the end of the panel, as a share. */
const PAST = 0.4;
/** The parts next to its tool are always near what that holds, and all others keep so far off it (m). */
const NEXT = 2, AIR = 0.02;

/** Its box as one bar, and more exactly as some that are about as wide as it is thick. */
export function barOf(at: Transform, size: Vec3): Bar {
  const all = [0, 1, 2].sort((a, b) => size[b] - size[a]), [long, wide, thin] = all.map((k) => size[k]), middle = applyTransform(at, [0, 0, size[2] / 2]), [along, across, through] = all.map((k) => matVec(at.R, [0, 1, 2].map((i) => Number(i === k)) as Vec3));
  const by = Math.min(Math.max(thin, THIN), THICK), n = Math.max(1, Math.round(wide / by)), m = Math.max(1, Math.round(thin / by)), r = Math.hypot(wide / n, thin / m) / 2, end = scale(along, Math.max(long / 2 - (1 - PAST) * r, 0));
  const rows = (k: number, far: number) => Array.from({ length: k }, (_, i) => ((i + 0.5) / k - 0.5) * far), bar = (aside: number, deep: number, w = r): Bar => {
    const p = add(middle, add(scale(across, aside), scale(through, deep)));
    return { from: add(p, end), to: sub(p, end), wide: w };
  };
  // The one bar has all the others in it, or what is clear of it might not be clear of them.
  return { ...bar(0, 0, r + Math.hypot(wide * (1 - 1 / n), thin * (1 - 1 / m)) / 2), fine: () => rows(n, wide).flatMap((a) => rows(m, thin).map((d) => bar(a, d))) };
}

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
  const near = solids.filter((s) => !s.mark), bars = bar.fine?.() ?? [bar], own = arm.bars(q).filter((b) => !b.tool).slice(0, -NEXT);
  const isOff = (b: Bar) => dots(b, PIECE).every((p) => p[2] > b.wide && near.every((s) => offFrom(s, p) > b.wide));
  return (isOff(bar) || bars.every(isOff)) && own.every((o) => (o.fine?.() ?? [o]).every((a) => bars.every((b) => between(a.from, a.to, b.from, b.to) > a.wide + b.wide + AIR)));
}
