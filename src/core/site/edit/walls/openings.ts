/** Where a gate goes in a wall, what opens a fence in the fence, and a sign on either of them. */
import { flat, into, out, turned } from '../../frames';
import type { Solid } from '../../kind';
import { made } from '../../kinds';
import { type Layout, type Placed, solidsOn } from '../../layout';
import type { Spot } from '../../types';
import { GRID } from '../place';
import { feetOf, round } from '../snap/foot';
import { stepped } from '../snap/grid';
import { type Span, all, between, bulkIn, holds, meet, nearestFree, plus } from './along';

/** How near a wall has to be, and a fence, of which there may be several close by (m). */
const WALL = 1, FENCE = 0.5;
/** Kept free beside the posts of a hall, for what a gate has next to its way (m). */
const AIR = 0.16;
/** So near it is the same place (m, rad). */
const CLOSE = 0.01;
/** Deeper than any wall (m). */
const DEEP = 0.8;

/** A wall, or a side of a fence: its middle, x across it and out of what it closes in, y along it. */
export interface Wall {
  at: Spot;
  long: number;
  thick: number;
  /** It closes something in, so that one side of it is the inside. */
  closes: boolean;
}

const kept = new WeakMap<Placed, readonly Wall[]>();

export function wallsOf(p: Placed): readonly Wall[] {
  const walls = kept.get(p) ?? feetOf(p).map(({ at, half: [long, thick] }, _, feet): Wall => {
    const inside = into(at, round(p.item.at.yaw, feet)!.at).y;
    return { at: out(at, flat(0, 0, inside > 0 ? -Math.PI / 2 : Math.PI / 2)), long: 2 * long, thick: 2 * thick, closes: Math.abs(inside) > thick + 0.05 };
  });
  kept.set(p, walls);
  return walls;
}

type Use = 'gate' | 'fence' | 'sign';

/** What it is made for: a `gate` opens a wall, a `fence` piece a fence, a `sign` hangs on either. Null for all else. */
export function useOf({ kind, ports }: Placed): { use: Use; told?: { field: string; away: string } } | null {
  if (kind.wall || ports.length) return null;
  for (const [field, f] of Object.entries(kind.fields)) if (f.type === 'choice' && f.options.some(([v]) => v === 'wall')) {
    return { use: kind.opens ? 'gate' : 'sign', told: { field, away: f.options.find(([v]) => v !== 'wall')![0] } };
  }
  return kind.opens ? { use: 'fence' } : null;
}

/** Whether it is told to stand by itself. */
const alone = ({ it }: Placed, told?: { field: string }): boolean => !!told && it.set[told.field] !== 'wall';

const takes = ({ kind }: Placed, use: Use): boolean => !!kind.wall && (use === 'sign' || (use === 'fence') === !!kind.path);

/** What it is made of, turned as it stands in a wall. */
const bulks = ({ kind, it }: Placed, yaw: number) => [...kind.solids(it), ...(kind.opens?.(it) ?? [])].map((s) => bulkIn(flat(0, 0, -yaw), s));

/** Where it stood a moment ago, and how much nearer (m) another place has to be before it goes there. */
interface Stood {
  at: Spot;
  stays: number;
}

/** How it stands to a wall it is held at, `x` from its middle: with what it opens in the middle of it, or with its back on it. */
function across(thing: Placed, use: Use, wall: Wall, held: Spot): { x: number; yaw: number } {
  if (use === 'sign') return held.x >= 0 ? { x: wall.thick / 2, yaw: 0 } : { x: -wall.thick / 2, yaw: Math.PI };
  const yaw = (use === 'gate' && wall.closes) || Math.abs(held.yaw) <= Math.PI / 2 ? 0 : Math.PI;
  const [a, b] = all(thing.kind.opens!(thing.it).map((s) => bulkIn(flat(0, 0, -yaw), s).x));
  return { x: -(a + b) / 2, yaw };
}

/** Where along a wall it can't stand: a gate meets what is left when all of the wall is open, such as posts, and a sign has nothing to hang on where the wall is open. */
function taken(thing: Placed, use: Use, { item, kind, it, solids }: Placed, wall: Wall, { x, yaw }: { x: number; yaw: number }): Span[] {
  const own = bulks(thing, yaw), up = all(own.map((b) => b.z)), wide = all(own.map((b) => b.y)), air = use === 'gate' ? AIR : 0;
  const open: Solid = { part: 'way', shape: 'box', at: { ...into(item.at, wall.at), z: up[0] }, size: [DEEP, wall.long, up[1] - up[0]] };
  const left = (use === 'sign' ? solids : solidsOn({ item, kind, it: { ...it, gaps: [open] } })).map((s) => bulkIn(wall.at, s));
  const met = left.flatMap((s) => own.filter((b) => meet(s.x, plus(b.x, x)) && meet(s.z, b.z)).map((b): Span => [s.y[0] - b.y[1] - air, s.y[1] - b.y[0] + air]));
  if (use !== 'sign') return met;
  const behind = left.filter((s) => meet(s.x, [-wall.thick / 2, wall.thick / 2]) && holds(s.z, up)).map((s) => s.y);
  return [...met, ...between([-wall.long / 2, wall.long / 2], behind).map(([a, b]): Span => [a - wide[1], b - wide[0]])];
}

/** The same thing as it is when it stands in a wall. */
const inWall = (thing: Placed, told?: { field: string }): Placed =>
  (alone(thing, told) ? { ...thing, it: made(thing.kind, { ...thing.item, set: { ...thing.item.set, [told!.field]: 'wall' } }) } : thing);

/** The place in or on one wall nearest to where it is held, and how far that is; null when it is further than `reach`, or there is no room. */
export function placeIn(alike: Placed, p: Placed, wall: Wall, near: Spot, reach = Infinity, stood?: Stood): { at: Spot; far: number } | null {
  const { use, told } = useOf(alike) ?? {}, half = wall.long / 2, held = into(wall.at, near), last = stood && into(wall.at, stood.at);
  if (!use || !takes(p, use)) return null;
  // What hangs on one side of the wall stays on that as well.
  const thing = inWall(alike, told), side = last && Math.abs(last.x) < wall.thick / 2 + CLOSE ? Math.sign(last.x) * stood.stays : 0;
  const to = across(thing, use, wall, { ...held, x: held.x + side }), wide = all(bulks(thing, to.yaw).map((b) => b.y));
  const stays = last && Math.abs(last.x - to.x) < CLOSE && Math.abs(last.y) <= half ? stood.stays : 0;
  if (Math.abs(held.x - to.x) > reach + stays || Math.abs(held.y) > half + reach + stays) return null;
  // Along the wall it goes in steps from the middle; its own place counts like one of them, and the next step like the place it had.
  const was = into(wall.at, thing.item.at).y, along = Math.abs(held.y - was) < GRID / 2 ? was : stepped(held.y, GRID);
  const far = (y: number) => Math.hypot(held.x - to.x, held.y - y) - (last && Math.abs(last.y - y) < GRID + stays ? stays : 0);
  const y = nearestFree(along, [-half - wide[0], half - wide[1]], taken(thing, use, p, wall, to), far);
  return y === null || Math.abs(y - held.y) > reach + stays + (wide[1] - wide[0]) / 2 ? null : { at: out(wall.at, flat(to.x, y, to.yaw)), far: far(y) };
}

/** Where a gate, a piece of a fence or a sign for a wall goes when it is held near one, and in which; null when none is near. */
export function atWalls({ items }: Layout, thing: Placed, near: Spot, reach?: number, stood?: Stood): { at: Spot; in: string } | null {
  let best: { at: Spot; in: string } | null = null, least = Infinity;
  const { use, told } = useOf(thing) ?? {};
  if (use && !(use === 'sign' && alone(thing, told))) for (const [id, p] of items) if (p.kind.wall) for (const wall of wallsOf(p)) {
    const place = placeIn(thing, p, wall, near, reach ?? (p.kind.path ? FENCE : WALL), stood);
    if (place && place.far < least - 1e-6) [best, least] = [{ at: place.at, in: id }, place.far];
  }
  return best;
}

/** Which wall of `p` it stands in or hangs on at this spot, by its place among them; -1 for none. */
export function wallOf(alike: Placed, p: Placed, at = alike.item.at): number {
  const { use, told } = useOf(alike) ?? {};
  if (!use || !takes(p, use)) return -1;
  const thing = inWall(alike, told);
  return wallsOf(p).findIndex((wall) => {
    const held = into(wall.at, at), to = across(thing, use, wall, held);
    return Math.abs(held.x - to.x) < CLOSE && Math.abs(turned(held.yaw - to.yaw)) < CLOSE && Math.abs(held.y) <= wall.long / 2;
  });
}
