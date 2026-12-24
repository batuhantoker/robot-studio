/** The floor in cells: what stands on them, and the nearest place where something else fits. */
import type { Solid } from '../../kind';
import type { Spot } from '../../types';

/** A rectangle along the stage's axes: from and to along x, then along y (m). */
export type Box = readonly [x0: number, x1: number, y0: number, y1: number];

/** Something on the floor, and how much is kept free round it (m). */
export interface Taken {
  solid: Solid;
  air: number;
}

/** How far to look for a place, and in what steps (m). */
export interface Look {
  far: number;
  cell: number;
}

const TINY = 1e-6;

/** The rectangle round a solid whose frame is turned by `yaw`. A drum counts as the square round it. */
export function boxOf({ shape, at, size: [l, w] }: Solid, yaw = 0): Box {
  const c = Math.cos(yaw), s = Math.sin(yaw), x = c * at.x - s * at.y, y = s * at.x + c * at.y, turn = shape === 'drum' ? 0 : at.yaw + yaw;
  const [C, S] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))], dx = (C * l + S * w) / 2, dy = (S * l + C * w) / 2;
  return [x - dx, x + dx, y - dy, y + dy];
}

export const grown = ([x0, x1, y0, y1]: Box, by: number): Box => [x0 - by, x1 + by, y0 - by, y1 + by];

/** The rectangle round several. */
export const around = (boxes: readonly Box[]): Box =>
  boxes.reduce<Box>(([a, b, c, d], [x0, x1, y0, y1]) => [Math.min(a, x0), Math.max(b, x1), Math.min(c, y0), Math.max(d, y1)], [Infinity, -Infinity, Infinity, -Infinity]);

/** A square of the floor, `n` cells wide; `left` and `low` number its first ones, 0 being the first right of and behind the stage's origin. */
interface Cells {
  taken: Uint8Array;
  n: number;
  cell: number;
  left: number;
  low: number;
}

const firstOf = (v: number, cell: number): number => Math.floor(v / cell + TINY);
const lastOf = (v: number, cell: number): number => Math.ceil(v / cell - TINY);

/** Whether a cell lies in a box that may be turned: wholly, or with any part of it when `reach` is 1. */
function meets({ at, size: [l, w] }: Solid, cell: number, reach: 1 | -1, air = 0): (x: number, y: number) => boolean {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw), half = (cell / 2) * (Math.abs(c) + Math.abs(s)) - TINY, along = l / 2 + air + reach * half, across = w / 2 + air + reach * half;
  return (x, y) => {
    const dx = (x + 0.5) * cell - at.x, dy = (y + 0.5) * cell - at.y;
    return Math.abs(c * dx + s * dy) <= along && Math.abs(c * dy - s * dx) <= across;
  };
}

function take({ taken, n, cell, left, low }: Cells, { solid, air }: Taken): void {
  const [x0, x1, y0, y1] = grown(boxOf(solid), air), inside = (v: number) => Math.min(Math.max(v, 0), n);
  const [a, b] = [inside(firstOf(x0, cell) - left), inside(lastOf(x1, cell) - left)], to = inside(lastOf(y1, cell) - low);
  const touches = solid.shape === 'box' && Math.abs(Math.sin(2 * solid.at.yaw)) > TINY ? meets(solid, cell, 1, air) : null;
  for (let j = inside(firstOf(y0, cell) - low); j < to; j++) {
    if (!touches) taken.fill(1, j * n + a, j * n + b);
    else for (let i = a; i < b; i++) if (touches(left + i, low + j)) taken[j * n + i] = 1;
  }
}

function keepIn({ taken, n, cell, left, low }: Cells, room: Solid): void {
  const within = meets(room, cell, -1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!within(left + i, low + j)) taken[j * n + i] = 1;
}

/** How many cells below and to the left of each corner are taken, so that any rectangle is a matter of its four corners. */
function sumsOf({ taken, n }: Cells): Int32Array {
  const m = n + 1, sums = new Int32Array(m * m);
  for (let j = 0; j < n; j++) for (let i = 0, row = 0; i < n; i++) {
    row += taken[j * n + i];
    sums[(j + 1) * m + i + 1] = sums[j * m + i + 1] + row;
  }
  return sums;
}

/** The eight places that are `k` steps from the middle one way and `t` the other, as what they take of each to the right and behind. */
const MIRRORED = [[1, 0, 0, 1], [1, 0, 0, -1], [-1, 0, 0, 1], [-1, 0, 0, -1], [0, 1, 1, 0], [0, -1, 1, 0], [0, 1, -1, 0], [0, -1, -1, 0]] as const;

/** The spot nearest to `near`, on the grid, where none of `boxes`, given from that spot, reaches into what is taken or out of `room`; of those as near the one to its right, to its left, behind it, before it. */
export function nearestFree(near: Spot, taken: readonly Taken[], room: Solid | null, boxes: readonly Box[], { far, cell }: Look): Pick<Spot, 'x' | 'y'> | null {
  const steps = Math.floor(far / cell), half = steps + Math.ceil(Math.max(0, ...boxes.flat().map(Math.abs)) / cell) + 1, n = 2 * half;
  const [x, y] = [Math.round(near.x / cell), Math.round(near.y / cell)], cells: Cells = { taken: new Uint8Array(n * n), n, cell, left: x - half, low: y - half };
  for (const t of taken) take(cells, t);
  if (room) keepIn(cells, room);
  const sums = sumsOf(cells), m = n + 1, spans = boxes.map(([x0, x1, y0, y1]) => [firstOf(x0, cell), lastOf(x1, cell), firstOf(y0, cell), lastOf(y1, cell)].map((v) => v + half));
  const isFree = (i: number, j: number) => spans.every(([x0, x1, y0, y1]) => sums[(j + y1) * m + i + x1] - sums[(j + y0) * m + i + x1] - sums[(j + y1) * m + i + x0] + sums[(j + y0) * m + i + x0] === 0);

  const c = Math.round(Math.cos(near.yaw)), s = Math.round(Math.sin(near.yaw));
  let [toX, toY, least] = [0, 0, steps * steps + 1];
  // Square by square outwards: nothing on a later one is nearer than its half width.
  for (let k = 0; k <= steps && k * k < least; k++) for (let t = 0; t <= k && k * k + t * t < least; t++) for (const [A, B, C, D] of MIRRORED) {
    const a = A * k + B * t, b = C * k + D * t, i = c * a - s * b, j = s * a + c * b;
    if (!isFree(i, j)) continue;
    [toX, toY, least] = [i, j, k * k + t * t];
    break;
  }
  return least > steps * steps ? null : { x: (x + toX) * cell, y: (y + toY) * cell };
}
