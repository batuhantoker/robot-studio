/** A hall in numbers: its walls, the steel that stands along them, the line of its roof, and the ways through its walls. */
import { into, out } from '../../frames';
import type { Solid } from '../../kind';
import type { Setting, Spot } from '../../types';

export interface HallSet extends Record<string, Setting> {
  type: string;
  /** Of the clear floor between the walls, and up to the roof where it meets them. */
  length: number;
  width: number;
  height: number;
  walls: string;
  floor: string;
  open: boolean;
}

/** A film set has only the back and the left one. */
export type Side = 'back' | 'left' | 'front' | 'right';

/** How thick the walls are, out from their inner faces, and how wide the posts of the frames (m). */
export const THICK = 0.22;
const POST = 0.2;
const SLOPE = (6 * Math.PI) / 180;

/** Every wall has its own frame: the middle of its inner face on the floor, x out of the hall and y along the wall. */
export interface Wall {
  side: Side;
  at: Spot;
  length: number;
}

export function wallsOf({ length, width, walls }: HallSet): Wall[] {
  const all: Wall[] = [
    { side: 'back', at: { x: -length / 2, y: 0, yaw: Math.PI }, length: width },
    { side: 'left', at: { x: 0, y: width / 2, yaw: Math.PI / 2 }, length },
    { side: 'front', at: { x: length / 2, y: 0, yaw: 0 }, length: width },
    { side: 'right', at: { x: 0, y: -width / 2, yaw: -Math.PI / 2 }, length },
  ];
  return walls === 'back' ? all.slice(0, 2) : all;
}

/** Whether a wall closes an end of the hall; the frames stand along the other two. */
export const isEnd = (side: Side): boolean => side === 'back' || side === 'front';

/** How far the roof rises over the walls at a place across the hall. */
export function rise({ type, width }: HallSet, y: number): number {
  const half = width / 2, across = Math.min(Math.abs(y), half);
  if (type !== 'hangar') return (half - across) * Math.tan(SLOPE);
  const high = width * 0.18, r = (half * half + high * high) / (2 * high);
  return Math.sqrt(r * r - across * across) - (r - high);
}

/** Where the frames stand along the hall: one at each end, and one every 6 m at most. */
export function framesOf({ length }: HallSet): number[] {
  const bays = Math.max(1, Math.ceil(length / 6 - 0.01)), end = length / 2 - POST / 2 - 0.03;
  return Array.from({ length: bays + 1 }, (_, i) => -end + (2 * end * i) / bays);
}

/** A steel post at a wall: its place along it, how far it stands into the room, and its width. */
export interface Post {
  side: Side;
  along: number;
  deep: number;
  wide: number;
}

/** What a gate has beside its way: rails, motor, buttons and lamp (m). */
export const BESIDE = 0.32;

/** The posts of the frames, and between them those that hold the end walls, which make room for a gate. */
export function postsOf(set: HallSet, ways: readonly Way[] = []): Post[] {
  const deep = Math.min(Math.max(set.width / 60, 0.2), 0.5), between = Math.ceil(set.width / 6 - 0.01) - 1;
  return wallsOf(set).flatMap(({ side, length }): Post[] => {
    if (!isEnd(side)) return framesOf(set).map((x) => ({ side, along: side === 'left' ? -x : x, deep, wide: POST }));
    if (side === 'back' && set.type === 'hangar') return [];
    const posts = Array.from({ length: between }, (_, i) => ({ side, along: (length * (i + 1)) / (between + 1) - length / 2, deep: 0.2, wide: 0.16 }));
    return posts.filter((p) => !ways.some((w) => w.side === side && Math.abs(p.along - w.along) < (w.width + p.wide) / 2 + BESIDE));
  });
}

/** A way through a wall: its middle along it, and from `low` to `high` over the floor. */
export interface Way {
  side: Side;
  along: number;
  width: number;
  low: number;
  high: number;
}

/** Where a box goes right through a wall: from where to where along it; null when it doesn't, as when it only touches it. */
function through({ at, length }: Wall, { at: box, size: [l, w] }: Solid): [number, number] | null {
  const { x, y, yaw } = into(at, box), c = Math.cos(yaw), s = Math.sin(yaw), ys: number[] = [];
  const corners = [[l, w], [-l, w], [-l, -w], [l, -w]].map(([i, j]) => [x + (c * i - s * j) / 2, y + (s * i + c * j) / 2]);
  if (Math.min(...corners.map((p) => p[0])) > 0.01 || Math.max(...corners.map((p) => p[0])) < THICK - 0.01) return null;
  corners.forEach(([x0, y0], i) => {
    const [x1, y1] = corners[(i + 1) % 4];
    if (x0 >= 0 && x0 <= THICK) ys.push(y0);
    for (const face of [0, THICK]) if ((face - x0) * (face - x1) < 0) ys.push(y0 + ((y1 - y0) * (face - x0)) / (x1 - x0));
  });
  const [a, b] = [Math.max(Math.min(...ys), -length / 2), Math.min(Math.max(...ys), length / 2)];
  return b > a ? [a, b] : null;
}

/** The ways through its walls: a hangar's own, whether its door is open or shut, and what others open in them, as boxes in the hall's frame. */
export function waysOf(set: HallSet, gaps: readonly Solid[]): Way[] {
  const { width, height } = slidingDoor(set), own: Way[] = set.type === 'hangar' ? [{ side: 'back', along: 0, width, low: 0, high: height }] : [];
  return wallsOf(set).flatMap((wall) => gaps.flatMap((gap): Way[] => {
    const at = through(wall, gap);
    return at ? [{ side: wall.side, along: (at[0] + at[1]) / 2, width: at[1] - at[0], low: gap.at.z, high: gap.at.z + gap.size[2] }] : [];
  })).reduce(withWay, own);
}

/** Another way through a wall; it is one with those that lie in the same place for the most part, as with what stands on a housing, or with the next conveyor. */
function withWay(ways: Way[], way: Way): Way[] {
  const shared = (o: Way) => Math.min(o.along + o.width / 2, way.along + way.width / 2) - Math.max(o.along - o.width / 2, way.along - way.width / 2);
  const same = ways.filter((o) => o.side === way.side && shared(o) > Math.min(o.width, way.width) / 2), all = [way, ...same];
  const [a, b] = [Math.min(...all.map((o) => o.along - o.width / 2)), Math.max(...all.map((o) => o.along + o.width / 2))];
  return [...ways.filter((o) => !same.includes(o)), { side: way.side, along: (a + b) / 2, width: b - a, low: Math.min(...all.map((o) => o.low)), high: Math.max(...all.map((o) => o.high)) }];
}

/** The door across the back of a hangar: half of its leaves for each side, each on a rail of its own, so that they slide behind each other. */
export function slidingDoor({ width, height, open }: HallSet) {
  const across = width - 0.7, rails = Math.max(2, Math.round(across / 5.2)), next = (across / 2 - LAP) / rails, leaf = next + LAP;
  const leaves = [-1, 1].flatMap((side) => Array.from({ length: rails }, (_, rail) => ({ rail, along: side * (open ? (across - leaf) / 2 : rail * next + leaf / 2) })));
  return { width: across, height: Math.min(height - 0.45, 8), leaf, leaves, rails };
}

/** From one rail to the next, how thick a leaf is, and how far it covers the next one (m). */
export const RAIL = 0.13, LEAF = 0.09;
const LAP = 0.08;

/** The lengths of a wall something can stand in: between the frames' posts, or anywhere in an end wall. */
export function baysOf(set: HallSet, side: Side): [number, number][] {
  if (side === 'back' && set.type === 'hangar') return [];
  if (isEnd(side)) return [[0.6 - set.width / 2, set.width / 2 - 0.6]];
  const xs = framesOf(set);
  return xs.slice(1).map((x, i) => [xs[i] + POST / 2, x - POST / 2]);
}

/** The wall something stands in, looking out of the hall, so that it can stay there when the hall becomes another. */
export const sideOf = (set: HallSet, spot: Spot): Side | null =>
  wallsOf(set).find(({ at }) => { const p = into(at, spot); return Math.abs(p.x) < 0.01 && Math.abs(p.yaw) < 0.01; })?.side ?? null;

/**
 * Where something `width` wide stands in the nearest wall, or in this one `only`, when it is held at `near`: looking out
 * of the hall, and beside a post it is held in front of. Null when no wall is within `reach`, or it is too wide.
 */
export function inWall(set: HallSet, near: Spot, width: number, reach = 1, only?: Side): Spot | null {
  let best: Spot | null = null, least = Infinity;
  for (const { side, at } of wallsOf(set)) {
    const { x, y } = into(at, near);
    if (Math.abs(x) <= reach && (!only || side === only)) for (const [a, b] of baysOf(set, side)) {
      const along = Math.min(Math.max(y, a + width / 2), b - width / 2), d = Math.hypot(x, y - along);
      if (b - a >= width && Math.abs(y - along) <= reach + width / 2 && d < least) [best, least] = [out(at, { x: 0, y: along, yaw: 0 }), d];
    }
  }
  return best;
}
