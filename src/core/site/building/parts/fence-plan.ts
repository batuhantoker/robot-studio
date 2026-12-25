/** How a fence is put together: posts, panels in the width they are sold in, a door, and what stays open where something goes through. */
import { flat, into, out, upon } from '../../frames';
import type { Made, Solid } from '../../kind';
import { overlap } from '../../solids';
import type { Spot } from '../../types';
import { DOOR, type Door, POST, type Place, placeDoor, stillOf } from './fence-door';
import { type Side, corners, sidesOf, winding } from './sides';
import { type Span, less } from './strip';

export interface FenceSet extends Record<string, string> {
  /** Of its posts (m). */
  height: string;
  door: string;
}

/** How far a panel hangs from the posts and above the floor (m). */
export const AIR = 0.01, UNDER = 0.1;
/** The usual width of a panel, the narrowest there is, and the widest that hangs over an opening (m). */
const PANEL = 1, NARROW = 0.25, WIDEST = 2.5;
/** What is lower or narrower is left out (m). */
const LEAST = 0.2, SLIT = 0.08;

/** An upright part of it between two heights; `at` is its middle, looking along it. */
export interface Piece {
  at: Spot;
  length: number;
  low: number;
  high: number;
}

export interface FencePlan {
  posts: { at: Spot; tall: number }[];
  panels: Piece[];
  door: Door | null;
  /** Where along the door the posts are that hold its rail (m). */
  held: number[];
  /** What others meet of all that stands still. */
  walls: Solid[];
}

const on = ({ at }: Side, [from, to]: Span, low: number, high: number): Piece => ({ at: out(at, flat((from + to) / 2)), length: to - from, low, high });
const wall = ({ at, length, low, high }: Piece): Solid => ({ part: 'fence', shape: 'box', at: upon(low, at.x, at.y, at.yaw), size: [length, POST, high - low] });

/** Panels from one post to another, the last one cut to fit. */
export function filled([from, to]: Span): Span[] {
  const step = PANEL + 2 * AIR + POST, more = Math.max(0, Math.floor((to - from - NARROW - 2 * AIR) / step + 1e-9));
  return Array.from({ length: more + 1 }, (_, i): Span => [from + i * step, i < more ? from + (i + 1) * step - POST : to]);
}
const turnedRound = ([a, b]: Span): Span => [-b, -a];

/** The mesh over what goes through, and under it if there is room. */
function besideOpenings(sides: readonly Side[], tall: number, walls: readonly Solid[]): Piece[] {
  const pieces = sides.flatMap((side) => side.open.flatMap(({ span, low, high }) => [on(side, span, UNDER, low), on(side, span, high, tall)]));
  return pieces.filter((p) => p.high - p.low >= LEAST && p.length > SLIT && p.length <= WIDEST).reduce<Piece[]>((kept, p) => {
    const free = ![...walls, ...kept.map(wall)].some((w) => overlap(w, wall(p)) > 1e-6);
    return free ? [...kept, p] : kept;
  }, []);
}

/** Between which posts there are panels on a side. With a door in it they start there, so that the leaf slides along a whole one. */
const stretches = (side: Side, place: Place | null) => side.free.flatMap((free): { span: Span; back: boolean }[] => {
  if (free !== place?.free) return [{ span: free, back: false }];
  const { room, way } = place;
  return [{ span: [room[0], way[0] - POST], back: true }, { span: [way[1] + POST, room[1]], back: false }];
});

export function planFence({ set, path, gaps }: Made<FenceSet>): FencePlan {
  const tall = Number(set.height), { sides, posts } = sidesOf(path, POST, gaps);
  const post = (side: Side, t: number) => {
    const p = out(side.at, flat(t));
    if (!posts.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 1e-3)) posts.push(p);
  };
  const whole = sides.flatMap((side) => side.own.map((s) => wall(on(side, s, 0, tall)))), panels = besideOpenings(sides, tall, whole), hung = panels.map(wall);
  const place = placeDoor(sides, posts, set.door, [...whole, ...hung, ...gaps], winding(corners(path)) > 0 ? -1 : 1);
  if (place) {
    const { side, free, room, way } = place, half = POST / 2;
    for (const t of [room[0] - half, way[0] - half, way[1] + half, room[1] + half]) if (t > free[0] && t < free[1]) post(side, t);
  }
  for (const side of sides) for (const { span, back } of stretches(side, place)) if (span[1] - span[0] > SLIT) {
    const spans = back ? filled(turnedRound(span)).map(turnedRound) : filled(span);
    panels.push(...spans.map((s) => on(side, s, UNDER, tall)));
    for (const [a, b] of spans.slice(1)) post(side, back ? b + POST / 2 : a - POST / 2);
  }
  const walls = place ? sides.flatMap((side) => (side === place.side ? less(side.own, place.way) : side.own).map((s) => wall(on(side, s, 0, tall)))) : whole;
  if (!sides.length) walls.push(...posts.map((at) => wall({ at, length: POST, low: 0, high: tall })));
  if (!place) return { posts: posts.map((at) => ({ at, tall })), panels, door: null, held: [], walls: [...walls, ...hung] };
  const { door } = place, along = posts.map((p) => into(door.at, p)), beyond = 2 * door.bay + POST;
  const inLine = along.map(({ x, y }) => (Math.abs(y) < POST / 2 && x > -POST ? x : Infinity)), end = Math.min(...inLine.filter((x) => x > beyond)), held = inLine.filter((x) => x <= end).sort((a, b) => a - b);
  return {
    posts: posts.map((at, i) => ({ at, tall: inLine[i] <= end ? Math.max(tall, DOOR.tall) : tall })),
    panels, door, held,
    walls: [...walls, ...hung, ...stillOf(door, held[0] - POST / 2, end + POST / 2)],
  };
}
