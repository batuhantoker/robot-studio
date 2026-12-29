/** Where there is room for something: clear of everything, and with a way round it for people where the floor allows it. */
import type { Vec3 } from '../../math/linear/vec';
import { flat, into, out } from '../frames';
import type { Kind, Solid } from '../kind';
import { made } from '../kinds';
import { type Layout, type Placed, solidsOn } from '../layout';
import type { Body } from '../run/behaviour';
import { type Standing, overlap, topOf } from '../solids';
import type { Path, Settings, Spot } from '../types';
import { type Box, type Look, type Taken, around, boxOf, grown, nearestFree } from './landing/floor';
import { waysOn } from './lines/joined';

/** Robots as they stand, by their key. */
export type Robots = ReadonlyMap<string, Standing>;

/** So many things can be put on a stage by hand. */
export const FULL = 200;

/** Items stand on a grid of this (m), and are looked for a place near by first, then further away in bigger steps. */
export const GRID = 0.1;
const NEAR: Look = { far: 12, cell: GRID }, FAR: Look = { far: 40, cell: 2 * GRID };
/** People walk ways this wide; and where it is too narrow for one, this is kept free round robots, and between things (m). */
export const WAY = 0.8;
const AIR = 0.3, APART = GRID;
/** What begins higher than this is over everyone's head (m). */
const OVERHEAD = 2.2;
/** Things that only touch, or by rounding seem to stand in each other, are clear (m). */
const TOUCH = 1e-3;

export const onGrid = (v: number): number => Math.round(v / GRID) * GRID;

/** Something that looks for a place, in a frame of its own. */
export interface Thing {
  solids: readonly Solid[];
  /** Where people work at it. */
  stands?: readonly Spot[];
  /** Floor that is kept for what comes next in its line, or for the round someone walks. */
  ahead?: readonly Solid[];
}

/** One that isn't loaded yet counts as a metre wide. */
const bodyOf = ({ at, solids }: Standing): Solid[] =>
  (solids.length ? [...solids] : [{ part: 'robot', shape: 'box' as const, at: { ...at, z: 0 }, size: [1, 1, 2] as Vec3 }]).map((s) => ({ ...s, at: { ...s.at, z: 0 }, size: [s.size[0], s.size[1], Math.max(topOf(s), 2)] }));

/** Solids given in the frame of `at`, where they are on the stage. */
export const onStage = (at: Spot, solids: readonly Solid[]): Solid[] => solids.map((s) => ({ ...s, at: out(at, s.at) }));

/** The floor between the walls of the hall; null where there is none. Its size can be dragged on all four sides, and there it ends. */
export function indoors({ items }: Layout): Solid | null {
  const hall = [...items.values()].find((p) => p.kind.single && p.kind.wall), ends = hall?.kind.grips?.(hall.it) ?? [];
  if (!hall || ends.length < 4) return null;
  const xs = ends.map((g) => g.at.x), ys = ends.map((g) => g.at.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { part: 'floor', shape: 'box', at: { ...out(hall.item.at, flat((x0 + x1) / 2, (y0 + y1) / 2)), z: 0 }, size: [x1 - x0, y1 - y0, 1] };
}

const NOBODY: ReadonlySet<string> = new Set();

/** The solids of an item, which gives way to what `opens` it if it is a wall. */
export function cutBy(p: Placed, opens: readonly Solid[]): readonly Solid[] {
  const gaps = p.kind.wall ? opens.filter((gap) => p.solids.some((s) => overlap(s, gap) > 0)).map((s) => ({ ...s, at: into(p.item.at, s.at) })) : [];
  return gaps.length ? solidsOn({ ...p, it: { ...p.it, gaps: [...p.it.gaps, ...gaps] } }) : p.solids;
}

/** The solids of everything that stands there but what is `gone`, with walls cut by what `opens` them. */
export const obstacles = ({ items }: Layout, robots: Robots, opens: readonly Solid[] = [], gone = NOBODY): Solid[] =>
  [...[...items].flatMap(([id, p]) => (gone.has(id) ? [] : cutBy(p, opens))), ...[...robots].flatMap(([key, r]) => (gone.has(key) ? [] : bodyOf(r)))];

const reachOf = ({ size: [l, w] }: Solid): number => (l + w) / 2;

/** Those of `others` that are anywhere near some solids. */
export function nearBy(solids: readonly Solid[], others: readonly Solid[]): Solid[] {
  const [x0, x1, y0, y1] = around(solids.map((s) => boxOf(s)));
  return others.filter((o) => { const r = reachOf(o); return o.at.x + r > x0 && o.at.x - r < x1 && o.at.y + r > y0 && o.at.y - r < y1; });
}

/** Whether solids on the stage are clear of others, without the arithmetic for those that are far apart. */
export function isClear(solids: readonly Solid[], others: readonly Solid[]): boolean {
  const near = nearBy(solids, others);
  return !solids.some((a) => near.some((b) => {
    const reach = reachOf(a) + reachOf(b);
    return Math.abs(a.at.x - b.at.x) < reach && Math.abs(a.at.y - b.at.y) < reach && overlap(a, b) > TOUCH;
  }));
}

const round = (bodies: readonly Body[]): Robots => new Map(bodies.map(({ id, x, y, r }) => [id, { at: flat(x, y), solids: [{ part: 'robot', shape: 'drum', at: { ...flat(x, y), z: 0 }, size: [2 * r, 2 * r, 2] }] }]));

export function clearAt(layout: Layout, kind: Kind, at: Spot, bodies: readonly Body[], set: Settings = {}): boolean {
  const it = made(kind, { set }), air = bodies.map((b) => ({ ...b, r: b.r + AIR }));
  return isClear(onStage(at, kind.solids(it)), obstacles(layout, round(air), onStage(at, kind.opens?.(it) ?? [])));
}

/** What is on the floor for something `top` high, what else is kept free, and in what steps it is searched. */
interface Pass {
  taken: Taken[];
  boxes: Box[];
}

const place = (at: Spot): Solid => ({ part: 'place', shape: 'box', at: { ...at, z: 0 }, size: [WAY, WAY, 1] });

/** Floor that is kept free ahead of a line for what comes next, and the least where it is narrow: nearer than that, two ends look as if they were to meet (m). */
const AHEAD = 2, LEAST = 0.32;
export const wayOn = (at: Spot, width = WAY, long = AHEAD): Solid => ({ part: 'way', shape: 'box', at: { ...out(at, flat(long / 2)), z: 0 }, size: [long, width, 1] });

/** The floor someone needs who walks along a path. */
export const roundOf = (path: Path): Solid[] => path.slice(1).map(([x, y], i) => {
  const [a, b] = path[i];
  return { part: 'way', shape: 'box', at: { ...flat((a + x) / 2, (b + y) / 2, Math.atan2(y - b, x - a)), z: 0 }, size: [Math.hypot(x - a, y - b) + WAY, WAY, 1] };
});

/** First with a way for people all round, off their rounds and where a line goes on; then just clear, but not on a place someone works at. Paint only keeps off other paint and things. */
function passes(layout: Layout, robots: Robots, { solids, stands = [], ahead = [] }: Thing, yaw: number, gone: ReadonlySet<string>): Pass[] {
  const paint = solids.every((s) => s.mark), own = solids.filter((s) => paint || !s.mark), top = Math.max(OVERHEAD, ...own.map(topOf));
  const there = [...layout.items.values()].filter((p) => !gone.has(p.item.id)), bodies = [...robots].filter(([key]) => !gone.has(key)).flatMap(([, r]) => bodyOf(r));
  // A marked way, and one through a wall, are there to be walked.
  const things = there.flatMap((p) => [...p.solids.filter((s) => (paint || !s.mark || p.kind.path) && s.at.z < top), ...(p.kind.group === 'belts' ? [] : onStage(p.item.at, p.kind.opens?.(p.it) ?? []))]);
  const places = there.flatMap((p) => (p.kind.group === 'belts' ? [] : onStage(p.item.at, (p.kind.stands?.(p.it) ?? []).slice(0, 1).map(place))));
  const of = (all: readonly Solid[], air = 0): Taken[] => all.map((solid) => ({ solid, air })), boxes = (all: readonly Solid[], more = 0) => all.map((s) => grown(boxOf(s, yaw), more));
  const ways = there.flatMap((p) => waysOn(layout, p.item.id)), ends = paint ? [] : ways.map((w) => wayOn(w.at, w.width, LEAST));
  const tight: Pass = { taken: [...of([...things, ...ends]), ...of(bodies, AIR - APART), ...of(paint ? [] : places)], boxes: [...boxes(own, APART), ...boxes(stands.slice(0, 1).map(place))] };
  const rounds = there.flatMap((p) => (p.kind.group === 'people' ? onStage(p.item.at, roundOf(p.it.path)) : []));
  return paint ? [tight] : [{ taken: of([...things, ...bodies, ...rounds, ...ways.map((w) => wayOn(w.at, w.width))]), boxes: [...boxes(own, WAY), ...boxes(ahead)] }, tight];
}

/** The free place nearest to a spot, in the hall if there is one; the spot itself, on the grid, when there is none far and wide. `close` is for what had better stay near: there needn't be a way round it. */
export function freeSpot(layout: Layout, robots: Robots, thing: Thing, near: Spot, gone = NOBODY, close = false): Spot {
  const room = indoors(layout), all = passes(layout, robots, thing, near.yaw, gone).slice(close ? -1 : 0);
  for (const where of room ? [room, null] : [null]) for (const look of [NEAR, FAR]) for (const { taken, boxes } of all) {
    const at = nearestFree(near, taken, where, boxes, look);
    if (at) return { x: at.x + 0, y: at.y + 0, yaw: near.yaw };
  }
  return { ...near, x: onGrid(near.x) + 0, y: onGrid(near.y) + 0 };
}

/** The place nearest to a spot where a new item is just clear of everything. */
export function roomFor(layout: Layout, kind: Kind, near: Spot, bodies: readonly Body[], set: Settings = {}): Spot {
  const [{ taken, boxes }] = passes(layout, round(bodies), { solids: kind.solids(made(kind, { set })) }, near.yaw, NOBODY).slice(-1), at = nearestFree(near, taken, null, boxes, NEAR);
  return { ...near, x: at?.x ?? onGrid(near.x), y: at?.y ?? onGrid(near.y) };
}

/** Where a ray meets the floor; null when it looks up, or only meets it far away. */
export function onFloor(from: Vec3, dir: Vec3, far = 200): { x: number; y: number } | null {
  const t = -from[2] / dir[2];
  return dir[2] < 0 && t >= 0 && t * Math.hypot(...dir) <= far ? { x: from[0] + t * dir[0], y: from[1] + t * dir[1] } : null;
}
