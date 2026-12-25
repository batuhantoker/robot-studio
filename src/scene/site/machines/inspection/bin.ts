/** The locked box beside an inspection station for what it turned down, and the plate that goods slide over into it. It stands on the floor, `high` below the belt. */
import * as THREE from 'three';
import { SIDE } from '../../../../core/site/belts/belt';
import { STRIPS } from '../../../../core/site/belts/parts/strips';
import { BIN, IN, OUT, edgeOf, mouthOf } from '../../../../core/site/machines/inspection/size';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';
import { outline, sheet, slab } from '../cnc/plates';
import { at, beside } from './hood';

/** Half the width of its mouth, and its walls. */
export const MOUTH = 0.322;
const WALL = 0.016, PLINTH = 0.06;

/** A cross in a red disc, on a wall that looks along y. */
function mark(g: THREE.Group, x: number, y: number, z: number, looks: number, r: number): void {
  bar(g, r, PAINT.red(), [x, y, z], [x, y + looks * 0.0014, z], 36);
  const arm = r * 0.55, thin = r * 0.13;
  for (const s of [-1, 1]) sheet(g, 'y', outline([[-arm, -thin], [arm, -thin], [arm, thin], [-arm, thin]].map(([a, b]): [number, number] => [x + (a - s * b) * Math.SQRT1_2, z + (s * a + b) * Math.SQRT1_2])), looks > 0 ? [y + 0.0013, y + 0.0022] : [y - 0.0022, y - 0.0013], PAINT.panel(), 0);
}

/** To the right of the lane with `hand` 1, and to the left with -1. */
export function bin(g: THREE.Group, width: number, high: number, hand: number): void {
  const side = -hand, near = mouthOf(width), far = near + BIN.deep, x0 = at(OUT) - BIN.long / 2, x1 = at(OUT) + BIN.long / 2, top = high + BIN.high, sill = high - 0.006;
  const hull = PAINT.panel(), dark = PAINT.trim(), black = PAINT.rubber(), y = (a: number, b: number) => beside(side, a, b), lip = high + STRIPS.up, back = near + IN + 0.01;
  slab(g, [x0 + 0.015, x1 - 0.015], y(near + 0.015, far - 0.015), [0, PLINTH + 0.002], dark, 0.002);
  slab(g, [x0, x1], y(near, near + WALL), [PLINTH, sill], hull, 0.004);
  slab(g, [x0, x1], y(far - WALL, far), [PLINTH, top - 0.02], hull, 0.004);
  for (const [a, b] of [[x0, x0 + WALL], [x1 - WALL, x1]] as const) slab(g, [a, b], y(near + WALL, far - WALL), [PLINTH, top - 0.02], hull, 0);
  // Beside the mouth and over it; the arm of the paddle passes before that.
  for (const [a, b] of [[x0, at(OUT) - MOUTH], [at(OUT) + MOUTH, x1]] as const) {
    slab(g, [a, b], y(near, near + WALL), [sill, top - 0.02], hull, 0.003);
    slab(g, [a === x0 ? b - 0.006 : a, a === x0 ? b : a + 0.006], y(near + 0.002, back + 0.03), [sill, lip + 0.03], black, 0.001);
  }
  slab(g, [at(OUT) - MOUTH, at(OUT) + MOUTH], y(back - 0.003, back + 0.03), [lip, top - 0.018], dark, 0.002);
  slab(g, [x0 - 0.002, x1 + 0.002], y(back - 0.003, far + 0.002), [top - 0.022, top], hull, 0.005);
  for (const [a, b] of [[x0 - 0.002, at(OUT) - MOUTH], [at(OUT) + MOUTH, x1 + 0.002]] as const) slab(g, [a, b], y(near - 0.002, back), [top - 0.022, top], hull, 0.004);
  // Dark inside, as far as one looks in.
  const deep = Math.max(PLINTH, high - 0.5);
  for (const [a, b] of [[x0 + WALL, x0 + WALL + 0.002], [x1 - WALL - 0.002, x1 - WALL]] as const) slab(g, [a, b], y(near + WALL, far - WALL), [deep, top - 0.022], black, 0);
  slab(g, [x0 + WALL, x1 - WALL], y(far - WALL - 0.002, far - WALL), [deep, top - 0.022], black, 0);
  slab(g, [x0 + WALL, x1 - WALL], y(near + WALL, far - WALL), [deep, deep + 0.002], black, 0);
  door(g, [x0 + 0.03, x1 - 0.03], side * far, side, [PLINTH + 0.04, top - 0.08]);
  mark(g, at(OUT), side * far, top - 0.2, side, 0.06);
  for (const s of [-1, 1]) slab(g, beside(s, (s * (x0 + x1)) / 2 + BIN.long / 2 - 0.001, (s * (x0 + x1)) / 2 + BIN.long / 2 + 0.0012), y(near + 0.02, far - 0.004), [top - 0.052, top - 0.038], PAINT.red(), 0);
  slab(g, [x0 + 0.004, x1 - 0.004], y(far - 0.001, far + 0.0012), [top - 0.052, top - 0.038], PAINT.red(), 0);
  // The plate from the belt to its mouth, with its edges folded down.
  const from = width / 2 + 0.004, plate = [at(OUT) - MOUTH + 0.004, at(OUT) + MOUTH - 0.004] as const;
  slab(g, plate, y(from, near + IN), [high - 0.0045, high - 0.001], PAINT.steel(), 0.0005);
  for (const x of plate) slab(g, [x - 0.002, x + 0.002], y(width / 2 + SIDE + 0.001, near), [high - 0.05, high - 0.0015], PAINT.steel(), 0.0005);
  if (near - width / 2 > 0.15) slab(g, [plate[0] + 0.02, plate[1] - 0.02], y(width / 2 + SIDE, edgeOf(width)), [high - 0.05, high - 0.03], PAINT.alu(), 0.002);
}

/** The gap round its door, hinges, a handle and a lock. */
function door(g: THREE.Group, [x0, x1]: [number, number], y: number, looks: number, [low, high]: [number, number]): void {
  const on = (a: number, b: number) => (looks > 0 ? [y + a, y + b] : [y - b, y - a]) as [number, number], black = PAINT.rubber();
  for (const z of [low, high]) slab(g, [x0, x1], on(-0.002, 0.0008), [z - 0.002, z + 0.002], black, 0);
  for (const x of [x0, x1]) slab(g, [x - 0.002, x + 0.002], on(-0.002, 0.0008), [low, high], black, 0);
  for (const z of [low + 0.1, high - 0.1]) bar(g, 0.008, PAINT.steel(), [x0, y + looks * 0.004, z - 0.035], [x0, y + looks * 0.004, z + 0.035], 14);
  const x = x1 - 0.05, z = low + (high - low) * 0.6;
  slab(g, [x - 0.017, x + 0.017], on(-0.001, 0.005), [z - 0.07, z + 0.07], PAINT.trim(), 0.002, 0);
  slab(g, [x - 0.009, x + 0.009], on(0.004, 0.02), [z - 0.055, z + 0.015], PAINT.steel(), 0.003);
  bar(g, 0.0085, PAINT.steel(), [x, y + looks * 0.004, z + 0.045], [x, y + looks * 0.0085, z + 0.045], 20);
  slab(g, [x - 0.001, x + 0.001], on(0.0084, 0.0092), [z + 0.039, z + 0.051], black, 0);
}
