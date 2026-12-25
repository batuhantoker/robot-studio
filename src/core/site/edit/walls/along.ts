/** Stretches along a wall: which are taken, and the free place nearest to a wanted one. */
import { into } from '../../frames';
import type { Solid } from '../../kind';
import { topOf } from '../../solids';
import type { Spot } from '../../types';
import { reachOf } from '../snap/foot';

export type Span = readonly [from: number, to: number];

/** From where to where something reaches along the axes of a frame, and up. */
interface Bulk {
  x: Span;
  y: Span;
  z: Span;
}

/** Touching isn't meeting (m). */
const TOUCH = 0.01, TINY = 1e-9;

export function bulkIn(at: Spot, solid: Solid): Bulk {
  const { x, y, yaw } = into(at, solid.at), [dx, dy] = reachOf([solid.size[0] / 2, solid.size[1] / 2], yaw);
  return { x: [x - dx, x + dx], y: [y - dy, y + dy], z: [solid.at.z, topOf(solid)] };
}

export const meet = ([a, b]: Span, [c, d]: Span): boolean => Math.min(b, d) - Math.max(a, c) > TOUCH;
export const holds = ([a, b]: Span, [c, d]: Span): boolean => a <= c + TOUCH && b >= d - TOUCH;
export const plus = ([a, b]: Span, by: number): Span => [a + by, b + by];
export const all = (spans: readonly Span[]): Span => [Math.min(...spans.map((s) => s[0])), Math.max(...spans.map((s) => s[1]))];

/** What is left of a stretch between others. */
export function between([from, to]: Span, others: readonly Span[]): Span[] {
  const left: Span[] = [];
  let at = from;
  for (const [a, b] of [...others].sort((p, q) => p[0] - q[0])) {
    if (a > at + TINY) left.push([at, Math.min(a, to)]);
    at = Math.max(at, b);
  }
  return at < to - TINY ? [...left, [at, to]] : left;
}

/** The place at `v` within a stretch, or where that is taken the free one beside what takes it that is least `off`; null when there is none. */
export function nearestFree(v: number, [from, to]: Span, taken: readonly Span[], off: (p: number) => number): number | null {
  if (from > to + TINY) return null;
  const free = (p: number) => p >= from - TINY && p <= to + TINY && !taken.some(([a, b]) => p > a + TINY && p < b - TINY), there = Math.min(Math.max(v, from), to);
  return free(there) ? there : taken.flat().filter(free).sort((a, b) => off(a) - off(b) || a - b)[0] ?? null;
}
