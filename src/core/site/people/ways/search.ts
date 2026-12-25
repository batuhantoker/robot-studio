/** Finds a way over the floor from cell to cell: short, but not along the walls where there is room beside them. */
import { type Disc, type Floor, LEAST, type Point, WISH, dear, roomAt } from './floor';
import { type Grid, type Place, belong, best, cellAt, cellsIn, gridOf, isBetween, leads, looksOut, mayReach, mouthsOf, roomIn, squeezes } from './grid';

/** How much more what is left counts than what is behind: a little less than the shortest way, found in a part of the time. */
const EAGER = 1.15;
/** After so many cells it may be that there is no way. */
const DOUBTS = 6000;
/** A step leads past what it comes this near to (m). */
const PAST = 0.15;

export interface Goal {
  x: number;
  y: number;
  /** What it costs besides the way there (m): of two goals the one that is cheaper altogether is taken. */
  more?: number;
}

export interface Found {
  /** Which of the goals it leads to. */
  goal: number;
  points: Point[];
  cost: number;
}

/** Used by one search after the other: what a cell has cost, where it was come to from, and by which search; and the room beside those who stand near it. */
let cost = new Float32Array(0), from = new Int32Array(0), seen = new Uint32Array(0), done = new Uint32Array(0), beside = new Uint32Array(0), less = new Float32Array(0), run = 0;
let keys = new Float32Array(1 << 16), cells = new Int32Array(1 << 16), many = 0;

function push(k: number, f: number): void {
  if (many === keys.length) {
    const [a, b] = [keys, cells];
    [keys, cells] = [new Float32Array(2 * many), new Int32Array(2 * many)];
    keys.set(a);
    cells.set(b);
  }
  const ks = keys, cs = cells;
  let i = many++;
  while (i) {
    const up = (i - 1) >> 1;
    if (ks[up] <= f) break;
    ks[i] = ks[up];
    cs[i] = cs[up];
    i = up;
  }
  ks[i] = f;
  cs[i] = k;
}

function pop(): number {
  const ks = keys, cs = cells, top = cs[0], f = ks[--many], k = cs[many], n = many;
  let i = 0;
  for (let next = 1; next < n; next = 2 * i + 1) {
    if (next + 1 < n && ks[next + 1] < ks[next]) next++;
    if (ks[next] >= f) break;
    ks[i] = ks[next];
    cs[i] = cs[next];
    i = next;
  }
  ks[i] = f;
  cs[i] = k;
  return top;
}

const ACROSS = [1, -1, 0, 0, 1, -1, 1, -1], UPWARD = [0, 0, 1, -1, 1, 1, -1, -1];

export interface Asked {
  /** Who and what else is in the way: nobody's middle comes nearer to it than its `r`, and they like to keep further away. */
  blocks?: readonly Disc[];
  /** Places that have turned out too narrow: no step leads past one of them. */
  shut?: readonly Point[];
  /** What the way may cost at the most (m). */
  most?: number;
  /** Ends the search at the first place it likes, where there are no goals. */
  until?(x: number, y: number, room: number): boolean;
}

/** Whether a step from one place to another leads past one of some others, and not only away from it. */
const isPast = (all: readonly Point[], [ax, ay]: Place, [bx, by]: Place): boolean => all.some(([x, y]) => {
  const dx = bx - ax, dy = by - ay, part = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
  return part > 0 && part < 1 && Math.hypot(ax + part * dx - x, ay + part * dy - y) < PAST;
});

/** The least it can cost from a place to the nearest goal. */
function atLeast(goals: readonly Goal[], x: number, y: number): number {
  let least = goals.length ? Infinity : 0;
  for (let g = 0; g < goals.length; g++) {
    const goal = goals[g], dx = Math.abs(goal.x - x), dy = Math.abs(goal.y - y);
    least = Math.min(least, Math.max(dx, dy) + 0.4142 * Math.min(dx, dy) + (goal.more ?? 0));
  }
  return least;
}

export function search(floor: Floor, start: Point, goals: readonly Goal[], { blocks = [], shut = [], most = Infinity, until }: Asked = {}): Found | null {
  const grid = gridOf(floor), { x0, y0, nx, ny, cell } = grid, n = nx * ny, first = cellAt(grid, ...start), ends = goals.map((g) => cellAt(grid, g.x, g.y)), mouths = goals.map((g) => mouthsOf(floor, grid, g));
  const isVain = () => !until && !mouths.some((cells) => mayReach(grid, first, cells));
  if (isVain()) return null;
  if (cost.length < n) [cost, from, seen, done, beside, less, run] = [new Float32Array(n), new Int32Array(n), new Uint32Array(n), new Uint32Array(n), new Uint32Array(n), new Float32Array(n), 0];
  run++;
  many = 0;
  const begins = [...start, roomAt(floor, ...start)] as const, now = run, costs = cost, was = seen, gone = done, near = beside, rest = less;
  for (const { x, y, r } of blocks) for (const k of cellsIn(grid, x, y, r - LEAST + WISH)) {
    const [u, v] = best(floor, grid, k), room = Math.hypot(u - x, v - y) - r + LEAST;
    rest[k] = near[k] === now ? Math.min(rest[k], room) : room;
    near[k] = now;
  }
  costs[first] = 0;
  from[first] = -1;
  was[first] = now;
  push(first, 0);
  for (let looked = 1; many; looked++) {
    const k = pop();
    if (k < 0) return { goal: -1 - k, points: trace(floor, grid, start, goals[-1 - k], ends[-1 - k]), cost: costs[ends[-1 - k]] };
    if (gone[k] === now) continue;
    gone[k] = now;
    if (looked === DOUBTS) {
      for (const cells of mouths) looksOut(floor, grid, cells);
      if (isVain()) return null;
    }
    const i = k % nx, j = (k - i) / nx, own = roomIn(floor, grid, k), here = near[k] === now ? Math.min(own, rest[k]) : own, at = costs[k];
    if (at > most) continue;
    if (until && here >= LEAST && until(...(k === first ? begins : best(floor, grid, k)))) return { goal: -1, points: trace(floor, grid, start, null, k), cost: at };
    for (let g = 0; g < ends.length; g++) if (ends[g] === k) push(-1 - g, at + (goals[g].more ?? 0));
    for (let d = 0; d < 8; d++) {
      const u = i + ACROSS[d], v = j + UPWARD[d], to = v * nx + u;
      if (u < 0 || v < 0 || u >= nx || v >= ny || gone[to] === now) continue;
      const free = roomIn(floor, grid, to), there = near[to] === now ? Math.min(free, rest[to]) : free, x = x0 + u * cell, y = y0 + v * cell;
      // Who stands too near to something may get away from it; and only between things one squeezes in.
      if (there < LEAST && there <= here && (there < free || !squeezes(goals, x, y, there))) continue;
      if (k === first ? !isBetween(floor, begins, best(floor, grid, to)) : !leads(floor, grid, k, to)) continue;
      if (shut.length && isPast(shut, k === first ? begins : best(floor, grid, k), best(floor, grid, to))) continue;
      const c = at + cell * (d < 4 ? 1 : Math.SQRT2) * dear(there);
      if (was[to] === now && costs[to] <= c + 1e-6) continue;
      costs[to] = c;
      from[to] = k;
      was[to] = now;
      push(to, c + atLeast(goals, x, y) * EAGER);
    }
  }
  // Only the floor itself has ended it: whoever starts there gets nowhere else.
  if (!blocks.length && !shut.length && !until && most === Infinity) belong(grid, Array.from({ length: n }, (_, k) => k).filter((k) => gone[k] === now));
  return null;
}

function trace(floor: Floor, grid: Grid, start: Point, goal: Goal | null, end: number): Point[] {
  const points: Point[] = goal ? [[goal.x, goal.y]] : [];
  for (let k = goal ? from[end] : end; k >= 0 && from[k] >= 0; k = from[k]) {
    const [x, y] = best(floor, grid, k);
    points.push([x, y]);
  }
  return [start, ...points.reverse()];
}
