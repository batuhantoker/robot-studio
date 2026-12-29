/** The floor cut into cells for the search: the room in each, and which of them can be reached from each other. */
import { type Floor, LEAST, STANDS, WISH, pushAt, roomAt } from './floor';

const CELL = 0.2;
/** A site is cut into this many cells at most: in a larger one they are larger. */
const MOST = 1e6;
/** This near to where they go they squeeze in (m), if there is this much room round their middle at least (m). */
const NEAR = 0.35, TIGHT = 0.18;
/** A shut in place has fewer cells than this. */
const SMALL = 3000;

export interface Grid {
  x0: number;
  y0: number;
  nx: number;
  ny: number;
  cell: number;
  /** The room in each cell where it has the most of it, once somebody has asked. */
  free: Float32Array;
  /** For the cells to its right and above it, two bits each: whether one gets there from it, once somebody has asked. */
  links: Uint8Array;
  /** The same number for all cells that can be reached from each other, and from nowhere else; 0 while that isn't known. */
  isle: Uint32Array;
  isles: number;
  /** 1 for those from which one gets to a lot of others: nobody has to look round from there again. */
  wide: Uint8Array;
}

const grids = new WeakMap<Floor, Grid>();

export function gridOf(floor: Floor): Grid {
  const was = grids.get(floor);
  if (was) return was;
  const x0 = floor.low[0] - 2, y0 = floor.low[1] - 2, w = floor.high[0] + 2 - x0, h = floor.high[1] + 2 - y0, cell = Math.max(CELL, Math.sqrt((w * h) / MOST));
  const nx = Math.ceil(w / cell) + 1, ny = Math.ceil(h / cell) + 1, grid = { x0, y0, nx, ny, cell, free: new Float32Array(nx * ny).fill(NaN), links: new Uint8Array(nx * ny), isle: new Uint32Array(nx * ny), wide: new Uint8Array(nx * ny), isles: 0 };
  grids.set(floor, grid);
  return grid;
}

/** The point of a cell with the most room: a narrow gap may lie between the middles of two cells. */
export function best(floor: Floor, { x0, y0, nx, cell }: Grid, k: number): [x: number, y: number, room: number] {
  const x = x0 + (k % nx) * cell, y = y0 + Math.floor(k / nx) * cell;
  let most: [number, number, number] = [x, y, roomAt(floor, x, y)];
  if (most[2] >= WISH || most[2] < STANDS - 0.7 * cell) return most;
  const [px, py] = pushAt(floor, x, y, most[2] + 1e-3), n = Math.hypot(px, py) || 1;
  for (const by of [0.15 * cell, 0.3 * cell, 0.5 * cell]) {
    const u = x + (px / n) * by, v = y + (py / n) * by, room = roomAt(floor, u, v);
    if (room > most[2]) most = [u, v, room];
  }
  return most;
}

export const roomIn = (floor: Floor, grid: Grid, k: number): number => (Number.isNaN(grid.free[k]) ? (grid.free[k] = best(floor, grid, k)[2]) : grid.free[k]);

/** With so much room in two of them together there is enough on the way from one to the other, too (m). */
const PLENTY = 2 * STANDS + (Math.SQRT2 + 1) * CELL;

/** A place on the floor and the room there (m). */
export type Place = readonly [x: number, y: number, room: number];

/** Whether somebody fits through between two places: both may have room enough, but on two sides of a gap. Where there is little room, there is no less in between. */
export const isBetween = (floor: Floor, [x, y, a]: Place, [u, v, b]: Place): boolean =>
  [0.25, 0.5, 0.75].every((part) => roomAt(floor, x + (u - x) * part, y + (v - y) * part) >= Math.min(STANDS, a - 0.02, b - 0.02));

/** The same for two cells side by side. */
export function leads(floor: Floor, grid: Grid, k: number, to: number): boolean {
  if (roomIn(floor, grid, k) + roomIn(floor, grid, to) >= PLENTY) return true;
  const { nx, links } = grid, low = Math.min(k, to), by = Math.max(k, to) - low, bit = by === 1 ? 0 : 2 * (by - nx + 2), was = (links[low] >> bit) & 3;
  if (was) return was === 1;
  const isWide = isBetween(floor, best(floor, grid, k), best(floor, grid, to));
  links[low] |= (isWide ? 1 : 2) << bit;
  return isWide;
}

const within = (v: number, n: number): number => Math.min(Math.max(Math.round(v), 0), n - 1);

/** The cell nearest to a place. */
export const cellAt = ({ x0, y0, nx, ny, cell }: Grid, x: number, y: number): number => within((y - y0) / cell, ny) * nx + within((x - x0) / cell, nx);

/** All cells whose middle is within `far` metres of a place along x and along y. */
export function cellsIn({ x0, y0, nx, ny, cell }: Grid, x: number, y: number, far: number): number[] {
  const all: number[] = [], from = (v: number) => Math.max(Math.ceil((v - far) / cell), 0), to = (v: number, n: number) => Math.min(Math.floor((v + far) / cell), n - 1);
  for (let j = from(y - y0); j <= to(y - y0, ny); j++) for (let i = from(x - x0); i <= to(x - x0, nx); i++) all.push(j * nx + i);
  return all;
}

/** Whether somebody may squeeze in there, on the way to one of these places. */
export function squeezes(goals: readonly { x: number; y: number }[], x: number, y: number, room: number): boolean {
  return room >= TIGHT && goals.some((g) => (g.x - x) ** 2 + (g.y - y) ** 2 < NEAR * NEAR);
}

function around({ nx, ny }: Grid, k: number): number[] {
  const i = k % nx, j = (k - i) / nx, all: number[] = [];
  for (let v = Math.max(j - 1, 0); v <= Math.min(j + 1, ny - 1); v++) for (let u = Math.max(i - 1, 0); u <= Math.min(i + 1, nx - 1); u++) all.push(v * nx + u);
  return all;
}

/** The cells with room enough from which a place is come to: its own, or the first ones round it; none when nobody fits in there. */
export function mouthsOf(floor: Floor, grid: Grid, place: { x: number; y: number }): number[] {
  const { x0, y0, nx, cell } = grid, own = cellAt(grid, place.x, place.y), seen = new Set(roomIn(floor, grid, own) < TIGHT ? [] : [own]), all: number[] = [];
  for (const k of seen) {
    if (roomIn(floor, grid, k) >= LEAST) all.push(k);
    else for (const to of around(grid, k)) if (roomIn(floor, grid, to) >= LEAST || squeezes([place], x0 + (to % nx) * cell, y0 + Math.floor(to / nx) * cell, roomIn(floor, grid, to))) seen.add(to);
  }
  return all;
}

/** From any of these cells one gets to all others of them, and nowhere else. */
export function belong(grid: Grid, cells: Iterable<number>): void {
  grid.isles++;
  for (const k of cells) if (grid.free[k] >= LEAST) grid.isle[k] = grid.isles;
}

/** Whether there may be a way from one cell to one of some others; false when it is known that there is none. */
export const mayReach = ({ isle }: Grid, from: number, to: readonly number[]): boolean => to.some((k) => isle[k] === isle[from]);

/** Looks round from some cells: if they are shut in somewhere, that is known from now on. */
export function looksOut(floor: Floor, grid: Grid, from: readonly number[]): void {
  const seen = new Set(from);
  for (const k of seen) {
    if (seen.size > SMALL || grid.wide[k]) {
      for (const all of seen) grid.wide[all] = 1;
      return;
    }
    for (const to of around(grid, k)) if (roomIn(floor, grid, to) >= LEAST) seen.add(to);
  }
  belong(grid, seen);
}

/** Whether the floor itself lets somebody get from one place to another, as far as one look round there tells. */
export function isJoined(floor: Floor, from: { x: number; y: number }, to: { x: number; y: number }): boolean {
  const grid = gridOf(floor), [here, there] = [from, to].map((at) => mouthsOf(floor, grid, at));
  if (!there.some((k) => grid.isle[k])) looksOut(floor, grid, there);
  return here.some((k) => mayReach(grid, k, there));
}
