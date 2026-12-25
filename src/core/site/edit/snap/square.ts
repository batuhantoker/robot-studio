/** Where the sides of what is drawn by its corners go in steps of 45 degrees, and the grid its corners stand on. All in its own frame. */
import { flat, into } from '../../frames';
import type { Spot } from '../../types';
import { neat, stepped } from './grid';

export type Point = readonly [x: number, y: number];

const EIGHTH = Math.PI / 4;

export const apart = ([x, y]: Point, [u, v]: Point): number => Math.hypot(x - u, y - v);
export const along = ([x, y]: Point, [u, v]: Point, by: number): Point => [neat(x + u * by), neat(y + v * by)];

/** The way from one to another, to the nearest 45 degrees. */
export function wayOf([x, y]: Point, [u, v]: Point): Point {
  const a = Math.round(Math.atan2(v - y, u - x) / EIGHTH) * EIGHTH;
  return [neat(Math.cos(a)), neat(Math.sin(a))];
}

/** The nearest point on the grid of the stage, or on one of its own for something at `at` that is turned against that. */
export function gridIn(at: Spot, step: number): (p: Point) => Point {
  const { x, y } = Math.abs(Math.sin(2 * at.yaw)) < 1e-9 ? into(flat(0, 0, at.yaw), at) : flat();
  return ([u, v]) => [neat(stepped(u + x, step) - x), neat(stepped(v + y, step) - y)];
}

/** How far a point is from the line that goes some way from another. */
const aside = ([x, y]: Point, [u, v]: Point, [dx, dy]: Point): number => Math.abs((x - u) * dy - (y - v) * dx);

/** Where a corner held at `to` has square sides to its neighbours: to both, or to the one for which it is nearer to that. Null when neither is within `reach`. A side that `held` it a moment ago counts as so much nearer. */
export function squared(to: Point, neighbours: readonly Point[], reach: number, onGrid: (p: Point) => Point, held: (c: Point, way: Point) => number): { at: Point; sides: Point[] } | null {
  const [first, other] = neighbours.map((c) => { const way = wayOf(c, to), stays = held(c, way); return { c, way, stays, off: aside(to, c, way) - stays }; }).filter((s) => s.off <= reach).sort((a, b) => a.off - b.off);
  if (!first) return null;
  const { c, way } = first, cross = other ? way[0] * other.way[1] - way[1] * other.way[0] : 0;
  if (other && Math.abs(cross) > 0.1) {
    const at = along(c, way, ((other.c[0] - c[0]) * other.way[1] - (other.c[1] - c[1]) * other.way[0]) / cross);
    if (apart(at, to) - Math.min(first.stays, other.stays) <= 1.5 * reach) return { at, sides: [c, other.c] };
  }
  // Along its side it goes on the grid, by the direction that the side runs in more.
  const d = Math.abs(way[0]) > 0.1 ? 0 : 1, there = along(c, way, (to[0] - c[0]) * way[0] + (to[1] - c[1]) * way[1]), at = along(c, way, (onGrid(there)[d] - c[d]) / way[d]);
  return { at, sides: other && aside(at, other.c, other.way) < 1e-9 ? [c, other.c] : [c] };
}
