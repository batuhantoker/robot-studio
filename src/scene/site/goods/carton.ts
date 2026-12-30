/** A cardboard box: its flaps shut, and taped or not yet; with a label, and arrows that say which way is up. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { COLORS } from '../../../core/site/loose/ready';
import { shaded } from '../paints';
import { Pieces, type Side, patch } from './pieces';

export const TAPED = '#ab8757', SEAM = '#8f7050';
const CARD = COLORS.carton, INSIDE = '#4b3a27', PRINT = '#77593c', LABEL = '#f1f2f0', INK = '#2b2f34';
/** Of the tape, with how far it runs up and down both ends (m). */
export const TAPE = { wide: 0.048, down: 0.06 } as const;
/** Of the board, and between the two flaps (m). */
const BOARD = 0.003, GAP = 0.004;

/** Two arrows over a line. */
function arrows(p: Pieces, side: Side, at: Vec3, s: number): void {
  for (const u of [-0.3, 0.3]) {
    p.sheet(side, patch(0.12 * s, 0.5 * s, u * s, -0.1 * s), PRINT, at);
    p.sheet(side, [[(u - 0.2) * s, 0.13 * s], [(u + 0.2) * s, 0.13 * s], [u * s, 0.45 * s]], PRINT, at);
  }
  p.sheet(side, patch(1.05 * s, 0.09 * s, 0, -0.48 * s), PRINT, at);
}

/** White, with a code of bars and two lines of an address. */
function label(p: Pieces, side: Side, [x, y, z]: Vec3, w: number, h: number): void {
  const off = side === 'y' ? 0.0006 : -0.0006, on: Vec3 = [x, y + off, z];
  p.sheet(side, patch(w, h), LABEL, [x, y, z]);
  [0.12, 0.05, 0.09, 0.03, 0.08, 0.12, 0.04, 0.07].reduce((u, wide, i) => (p.sheet(side, patch(0.6 * wide * w, 0.4 * h, (u + 0.3 * wide) * w, 0.16 * h), INK, on), u + wide + (i % 2 ? 0.035 : 0.02)), -0.42);
  for (const [v, long] of [[-0.2, 0.72], [-0.33, 0.5]]) p.sheet(side, patch(long * w, 0.05 * h, (long / 2 - 0.42) * w, v * h), '#8b9096', on);
}

/** Tape along the seam, and up and down both ends. */
function taped(p: Pieces, [l, w, h]: Readonly<Vec3>, edge: number, card: string): void {
  // Narrow and low ones have less of it.
  const wide = Math.min(TAPE.wide, 0.5 * w), down = Math.min(TAPE.down, h / 2), runs = down - edge, mid = (down + edge) / 2;
  p.box([l, w, h], card, [0, 0, 0], 0, edge);
  p.sheet('z', patch(l - 2 * edge, wide), TAPED, [0, 0, h]).sheet('z', patch(l - 2 * edge, 0.0015), SEAM, [0, 0, h + 0.0004]);
  for (const s of ['x', '-x'] as const) for (const [z, up] of [[h, -1], [0, 1]]) p.sheet(s, patch(wide, runs, 0, up * mid), TAPED, [s === 'x' ? l / 2 : -l / 2, 0, z]);
}

/** Its long flaps lie side by side on the ends, and nothing holds them yet. */
function untaped(p: Pieces, [l, w, h]: Readonly<Vec3>, edge: number, card: string): void {
  p.box([l, w, h], card, [0, 0, 0], 0, edge).sheet('z', patch(l - 2 * edge, GAP), INSIDE, [0, 0, h]);
  for (const s of ['x', '-x'] as const) {
    const end = s === 'x' ? 1 : -1;
    p.sheet(s, patch(w - 2 * edge, 0.0012), SEAM, [(end * l) / 2, 0, h - edge]);
    // The seam goes on over the rounded edge.
    p.box([edge, GAP, edge + BOARD], INSIDE, [(end * (l - edge + 0.0012)) / 2, 0, h - edge - BOARD + 0.0006]);
  }
}

export function drawCarton(size: Readonly<Vec3>, done: readonly string[], _to = '', color = CARD): THREE.Group {
  const p = new Pieces(), [l, w, h] = size, edge = 0.0035;
  (done.includes('sealed') ? taped : untaped)(p, size, edge, color);
  // Where the board is glued to itself.
  p.sheet('y', patch(0.0015, h - 2 * edge), color === CARD ? SEAM : shaded(color, 0.6), [l / 2 - Math.min(0.035, l / 8), w / 2, h / 2]);
  label(p, 'y', [-0.2 * l, w / 2, h * 0.56], l * 0.3, h * 0.36);
  const high = Math.min(0.19 * h, 0.25 * l);
  arrows(p, 'y', [0.27 * l, w / 2, h * 0.3], high);
  arrows(p, '-y', [0.27 * l, -w / 2, h * 0.68], high);
  return new THREE.Group().add(p.mesh());
}
