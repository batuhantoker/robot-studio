/** What is drawn by its corners: its sides, cut where something goes through and where an earlier one stands, and the posts that hold them. */
import { flat, into, out } from '../../frames';
import type { Solid } from '../../kind';
import { topOf } from '../../solids';
import type { Path, Spot } from '../../types';
import { type Span, less, within } from './strip';

/** What is left open in a side, from post to post, between two heights. */
export interface Opening {
  span: Span;
  low: number;
  high: number;
}

export interface Side {
  /** Its first corner, looking along it. */
  at: Spot;
  length: number;
  /** What stands of it, posts included. */
  own: Span[];
  /** What is free in that, from post to post. */
  free: Span[];
  open: Opening[];
}

/** Corners nearer to each other than this are one, and between an opening and a post nothing narrower is put in (m). */
const NEAR = 0.1, STRIP = 0.12;

/** The corners that count. A round is closed when it ends where it began. */
export function corners(path: Path): Path {
  const apart = (a: Path[number], b: Path[number]) => Math.hypot(a[0] - b[0], a[1] - b[1]), kept: Path[number][] = [];
  for (const p of path) if (!kept.length || apart(p, kept.at(-1)!) >= NEAR) kept.push(p);
  if (kept.length > 2 && apart(kept[0], kept.at(-1)!) < NEAR) kept[kept.length - 1] = kept[0];
  return kept;
}

export const isClosed = (path: Path): boolean => path.length > 3 && path[0] === path.at(-1);

/** Twice the area inside, the ends joined: positive where the path goes round to the left. */
export const winding = (path: Path): number => path.reduce((sum, [x, y], i) => sum + path.at(i - 1)![0] * y - x * path.at(i - 1)![1], 0);

/** The sides along a path and the posts, `wide` each way. A later side gives way to an earlier one, and a crossing gets a post. */
export function sidesOf(path: Path, wide: number, gaps: readonly Solid[]): { sides: Side[]; posts: Spot[] } {
  const half = wide / 2, points = corners(path), posts: Spot[] = [];
  const near = (p: Spot, far: number) => posts.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < far);
  const held = (at: Spot) => posts.map((p) => into(at, p)).filter((p) => Math.abs(p.y) < half).map((p) => p.x);
  const sides = points.slice(1).map(([x, y], i) => {
    const [x0, y0] = points[i], length = Math.hypot(x - x0, y - y0), at = { x: x0, y: y0, yaw: Math.atan2(y - y0, x - x0) };
    const holes = gaps.flatMap((gap): Opening[] => {
      const span = within(at, half, gap.at, gap.size[0], gap.size[1]);
      return span ? [{ span, low: gap.at.z, high: topOf(gap) }] : [];
    });
    return { at, length, holes, own: holes.map((h) => h.span).reduce(less, [[-half, length + half]]), stops: [0, length] };
  });
  sides.forEach((side, j) => {
    for (const other of sides.slice(0, j)) for (const [a, b] of other.own) {
      const hit = within(side.at, half - 1e-7, out(other.at, flat((a + b) / 2)), b - a, wide);
      if (!hit) continue;
      side.own = less(side.own, hit);
      const { x, y, yaw } = into(other.at, side.at);
      if (Math.abs(Math.sin(yaw)) > 0.1) other.stops.push(x - (y * Math.cos(yaw)) / Math.sin(yaw));
    }
  });
  for (const { at, own, stops } of sides) for (const t of stops.sort((a, b) => a - b)) {
    const p = out(at, flat(t));
    if (own.some(([a, b]) => t - half > a - 1e-6 && t + half < b + 1e-6) && !near(p, wide)) posts.push(p);
  }
  /** One end of a piece that goes `way` from there: back to a post that is close if something goes through beside it, else with a post of its own. */
  const ended = ({ at, holes }: (typeof sides)[number], from: number, to: number, way: 1 | -1): number => {
    const first = Math.min(...held(at).map((t) => (t - from) * way).filter((t) => t > 0 && t < (to - from) * way)) - half, p = out(at, flat(from + way * half));
    if (first < wide + STRIP && holes.some((h) => h.span.some((e) => Math.abs(e - from) < 1e-6))) return from + way * first;
    if (!near(p, 2 * wide)) posts.push(p);
    return from;
  };
  return {
    posts,
    sides: sides.map((side): Omit<Side, 'free'> => {
      const own = side.own.filter(([a, b]) => b - a > wide - 1e-6).map(([a, b]): Span => {
        const from = ended(side, a, b, 1);
        return [from, ended(side, b, from, -1)];
      });
      const open = own.slice(1).flatMap(([to], i): Opening[] => {
        const from = own[i][1], through = side.holes.filter((h) => h.span[0] < to && h.span[1] > from);
        return through.length ? [{ span: [from, to], low: Math.min(...through.map((h) => h.low)), high: Math.max(...through.map((h) => h.high)) }] : [];
      });
      return { at: side.at, length: side.length, own, open };
    }).map((side) => ({ ...side, free: held(side.at).reduce((free, t) => less(free, [t - half, t + half]), side.own) })),
  };
}
