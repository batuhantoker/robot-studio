/** Where the outside of a part is, and where on it a gripper has it. */
import { type Vec3, add, scale } from '../../../math/linear/vec';
import type { Place } from '../product';
import { type Body, boxed, within } from './body';
import type { PartData, Side } from './data';

export const OUT: Readonly<Record<Side, Vec3>> = { front: [1, 0, 0], back: [-1, 0, 0], left: [0, 1, 0], right: [0, -1, 0], top: [0, 0, 1], bottom: [0, 0, -1] };

export const middleOf = ({ lo, hi }: Pick<Body, 'lo' | 'hi'>): Vec3 => [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2) as Vec3;
/** Which axis a side is square to. */
export const axisOf = (side: Side): 0 | 1 | 2 => OUT[side].findIndex(Boolean) as 0 | 1 | 2;
/** How far along its axis a side of a box is. */
export const faceOf = ({ lo, hi }: Pick<Body, 'lo' | 'hi'>, side: Side): number => { const k = axisOf(side); return OUT[side][k] > 0 ? hi[k] : lo[k]; };

/** The box round some of them. */
export const around = (all: readonly Pick<Body, 'lo' | 'hi'>[]): Pick<Body, 'lo' | 'hi'> =>
  ({ lo: [0, 1, 2].map((k) => Math.min(...all.map((b) => b.lo[k]))) as Vec3, hi: [0, 1, 2].map((k) => Math.max(...all.map((b) => b.hi[k]))) as Vec3 });

/** What is no thicker than this share of how wide it is counts as a sheet. */
const THIN = 0.3;

/** A sheet that stands has it away from the middle of the whole; all else is put on from above. */
export function sideOf({ size, at, side }: PartData, whole: Pick<Body, 'lo' | 'hi'>): Side {
  const [least, next] = [...size].sort((a, b) => a - b), thin = size.indexOf(least);
  if (side || thin === 2 || least > THIN * next) return side ?? 'top';
  const isBefore = at[thin] < middleOf(whole)[thin];
  return thin ? (isBefore ? 'right' : 'left') : isBefore ? 'back' : 'front';
}

/** What lies over something else by no more than this counts as beside it (m). */
const OVER = 0.01;

/** Whether something is in the way of a part that goes in from a side: further out there, and over it. */
export function shuts(other: Pick<Body, 'lo' | 'hi'>, box: Pick<Body, 'lo' | 'hi'>, side: Side): boolean {
  const k = axisOf(side), isBeyond = OUT[side][k] > 0 ? other.lo[k] >= box.hi[k] - OVER : other.hi[k] <= box.lo[k] + OVER;
  return isBeyond && [0, 1, 2].every((j) => j === k || Math.min(other.hi[j], box.hi[j]) - Math.max(other.lo[j], box.lo[j]) > OVER);
}

/** Where a line leaves the last of them that it goes through; null where it goes past all. */
export function comesOut(bodies: readonly Body[], from: Vec3, way: Vec3): Vec3 | null {
  const far = Math.max(...bodies.map((b) => within(b, from, way)?.[1] ?? -Infinity));
  return far > -Infinity ? add(from, scale(way, far)) : null;
}

/** In the middle of its outside, unless it is said where. */
export function holdOf({ size, at, hold }: PartData, bodies: readonly Body[], side: Side): Place {
  const n = OUT[side], box = boxed(at, size), from = hold ? add(at, hold) : middleOf(box), k = axisOf(side), flat = [...from] as Vec3;
  flat[k] = faceOf(box, side);
  return { p: comesOut(bodies, from, n) ?? flat, n };
}
