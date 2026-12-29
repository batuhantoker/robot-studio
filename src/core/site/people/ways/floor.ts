/** The floor as someone sees it who walks there: what stands on it, and how much room there is round any spot. */
import type { Solid } from '../../kind';
import type { Layout } from '../../layout';
import { covers, topOf } from '../../solids';

export type Point = readonly [x: number, y: number];

/** Someone or something round that is in the way. */
export interface Disc {
  x: number;
  y: number;
  r: number;
}

/** What hangs lower than this is in the way of a head, and what is lower than a step isn't in the way of a foot (m). */
export const HEAD = 1.95, STEP = 0.05;
/** Room is counted up to here (m). */
export const FAR = 0.9;
/** The least room round someone's middle (m): where they work, and on their way through a gap; and what they like to have. */
export const STANDS = 0.24, LEAST = 0.28, WISH = 0.6;
/** So many times as far they go at the most to have it. */
const DEAR = 4;
/** So near a place has to be for them to get out to it from between two things (m). */
const OUT = 1.5;

/** How many metres a metre counts for with this much room. */
export const dear = (room: number): number => (room >= WISH ? 1 : 1 + DEAR * (1 - room / WISH) ** 2);

/** A box with half its length and width, or a drum with only its radius. */
interface Thing {
  x: number;
  y: number;
  cos: number;
  sin: number;
  l: number;
  w: number;
  r: number;
}

/** Things by the square metres they are within reach of. */
type Near<T> = Map<number, T[]>;
const key = (x: number, y: number): number => Math.floor(x) * 65536 + Math.floor(y);

export interface Floor {
  /** What a body meets there; every solid, for what is carried past it; and the items these are of. */
  things: Near<Thing>;
  solids: Near<Solid>;
  items: Near<string>;
  /** The corners of all that stands there. */
  low: Point;
  high: Point;
  /** So much wider than a person is whoever sees it like this (m): there is that much less room everywhere. */
  wide?: number;
}

const thing = ({ shape, at: { x, y, yaw }, size: [l, w] }: Solid): Thing =>
  ({ x, y, cos: Math.cos(yaw), sin: Math.sin(yaw), l: shape === 'box' ? l / 2 : 0, w: shape === 'box' ? w / 2 : 0, r: shape === 'box' ? 0 : l / 2 });

/** Half of what a solid takes up along the stage's x and y. */
function halves({ at: { yaw }, size: [l, w] }: Solid): Point {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return [(c * l + s * w) / 2, (s * l + c * w) / 2];
}

function put<T>(all: Near<T>, what: T, s: Solid, reach: number): void {
  const [a, b] = halves(s), { x, y } = s.at;
  for (let i = Math.floor(x - a - reach); i <= x + a + reach; i++) for (let j = Math.floor(y - b - reach); j <= y + b + reach; j++) {
    const there = all.get(key(i, j));
    if (!there) all.set(key(i, j), [what]);
    // One item has many solids, which come one after the other.
    else if (there[there.length - 1] !== what) there.push(what);
  }
}

/** Every solid, and every item, within a metre of a place. */
export const solidsNear = ({ solids }: Floor, x: number, y: number): readonly Solid[] => solids.get(key(x, y)) ?? [];
export const itemsNear = ({ items }: Floor, x: number, y: number): readonly string[] => items.get(key(x, y)) ?? [];

/** Whether a solid stands within the outline of another, as legs do under a table. */
const under = (s: Solid, o: Solid): boolean => o.size[0] * o.size[1] > s.size[0] * s.size[1] && covers(o, s.at.x, s.at.y, -Math.hypot(s.size[0], s.size[1]) / 2);

const kept = new WeakMap<Layout, Floor>();

export function floorOf(layout: Layout): Floor {
  const was = kept.get(layout);
  if (was) return was;
  const things: Near<Thing> = new Map(), solids: Near<Solid> = new Map(), items: Near<string> = new Map(), low = [0, 0], high = [0, 0];
  const reaches = (x: number, y: number, a: number, b: number) => {
    [low[0], low[1], high[0], high[1]] = [Math.min(low[0], x - a), Math.min(low[1], y - b), Math.max(high[0], x + a), Math.max(high[1], y + b)];
  };
  for (const { item, kind, solids: all } of layout.items.values()) {
    reaches(item.at.x, item.at.y, 0, 0);
    if (kind.group === 'people') continue;
    const own = all.filter((s) => !s.mark && !s.moves), met = own.filter((s) => s.at.z < HEAD && topOf(s) > STEP);
    for (const s of own) {
      put(solids, s, s, 1);
      put(items, item.id, s, 1);
    }
    for (const s of met) if (!met.some((o) => under(s, o))) {
      put(things, thing(s), s, FAR);
      reaches(s.at.x, s.at.y, ...halves(s));
    }
  }
  const floor: Floor = { things, solids, items, low: [low[0], low[1]], high: [high[0], high[1]] };
  kept.set(layout, floor);
  return floor;
}

/** From a thing to a point (m); below 0 inside it. */
function gap(t: Thing, x: number, y: number): number {
  const dx = x - t.x, dy = y - t.y, u = Math.abs(t.cos * dx + t.sin * dy) - t.l, v = Math.abs(t.cos * dy - t.sin * dx) - t.w;
  return (u > 0 && v > 0 ? Math.sqrt(u * u + v * v) : Math.max(u, v)) - t.r;
}

/** From a solid to a point beside it (m); below 0 inside it. */
export const fromSolid = (s: Solid, x: number, y: number): number => gap(thing(s), x, y);

/** From a spot to the nearest thing (m), `FAR` at most; below 0 inside one. */
export function roomAt({ things, wide = 0 }: Floor, x: number, y: number): number {
  const there = things.get(key(x, y));
  let least = FAR;
  if (there) for (const t of there) least = Math.min(least, gap(t, x, y));
  return least - wide;
}

/** Which way, and how much, all that is nearer than `wish` pushes someone away (m). */
export function pushAt({ things, wide = 0 }: Floor, x: number, y: number, wish: number): [number, number] {
  const there = things.get(key(x, y));
  let [px, py] = [0, 0];
  if (there) for (const t of there) {
    const d = gap(t, x, y) - wide;
    if (d >= wish) continue;
    const dx = x - t.x, dy = y - t.y, a = t.cos * dx + t.sin * dy, b = t.cos * dy - t.sin * dx, u = Math.abs(a) - t.l, v = Math.abs(b) - t.w;
    // Straight away from a side, or from a corner.
    const p = (u > 0 || u >= v ? Math.max(u, 0) || 1 : 0) * Math.sign(a), q = (v > 0 || v > u ? Math.max(v, 0) || 1 : 0) * Math.sign(b), n = Math.hypot(p, q) || 1;
    px += ((wish - d) * (t.cos * p - t.sin * q)) / n;
    py += ((wish - d) * (t.sin * p + t.cos * q)) / n;
  }
  return [px, py];
}

/** The same with one more round `at`, up to `far` metres from it; the lists it had stay as they are. */
function and<T>(all: Near<T>, what: T, { x, y }: Pick<Disc, 'x' | 'y'>, far: number): void {
  for (let i = Math.floor(x - far); i <= x + far; i++) for (let j = Math.floor(y - far); j <= y + far; j++) all.set(key(i, j), [...(all.get(key(i, j)) ?? []), what]);
}

/** The same floor with some more on it: nobody's middle comes nearer to a disc than its `r`, and nothing is carried through a solid. */
export function withMore(floor: Floor, discs: readonly Disc[], solids: readonly Solid[] = []): Floor {
  if (!discs.length && !solids.length) return floor;
  const more = { ...floor, things: new Map(floor.things), solids: new Map(floor.solids) }, least = LEAST + (floor.wide ?? 0);
  for (const { x, y, r } of discs) and(more.things, { x, y, cos: 1, sin: 0, l: 0, w: 0, r: r - least }, { x, y }, r - least + FAR);
  for (const s of solids) and(more.solids, s, s.at, Math.hypot(...halves(s)) + 1);
  return more;
}

/** Where somebody gets out on whom a thing has been put: the way all of it pushes them, until there are `need` metres round them; null when there is no such place near them. */
export function outOf(floor: Floor, x: number, y: number, need: number): Point | null {
  let [u, v] = [x, y];
  for (let i = 0; i < 60 && roomAt(floor, u, v) < need; i++) {
    // Right in the middle nothing pushes.
    const [px, py] = pushAt(floor, u + 1e-3, v, need + 0.02), by = Math.min(1, 0.2 / Math.hypot(px, py));
    [u, v] = [u + px * by, v + py * by];
  }
  return roomAt(floor, u, v) >= need - 1e-6 ? [u, v] : along(floor, x, y, need);
}

/** The same between things that push them from two sides: straight to the nearest place, but not much deeper into anything than they are. */
function along(floor: Floor, x: number, y: number, need: number): Point | null {
  const least = Math.min(roomAt(floor, x, y), 0.1) - 0.1;
  for (let r = 0.1; r <= OUT; r += 0.1) for (let i = 0; i < 32; i++) {
    const [dx, dy] = [Math.cos((i * Math.PI) / 16), Math.sin((i * Math.PI) / 16)];
    if (roomAt(floor, x + r * dx, y + r * dy) < need) continue;
    let by = 0;
    while (by < r && roomAt(floor, x + by * dx, y + by * dy) >= least) by += 0.05;
    if (by >= r) return [x + r * dx, y + r * dy];
  }
  return null;
}
