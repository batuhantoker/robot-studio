/** A cardboard box: taped flaps, a label and arrows that say which way is up. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { Pieces, type Side, patch } from './pieces';

const CARD = '#c8a278', TAPE = '#ab8757', SEAM = '#8f7050', PRINT = '#77593c', LABEL = '#f1f2f0', INK = '#2b2f34';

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

export function drawCarton([l, w, h]: Readonly<Vec3>): THREE.Group {
  const p = new Pieces(), wide = Math.min(0.05, w * 0.18), down = h * 0.2, edge = 0.0035;
  p.box([l, w, h], CARD, [0, 0, 0], 0, edge);
  p.sheet('z', patch(l - 2 * edge, wide), TAPE, [0, 0, h]).sheet('z', patch(l - 2 * edge, 0.0015), SEAM, [0, 0, h + 0.0004]);
  for (const s of ['x', '-x'] as const) p.sheet(s, patch(wide, down - edge, 0, -(down + edge) / 2), TAPE, [s === 'x' ? l / 2 : -l / 2, 0, h]);
  // Where the board is glued to itself.
  p.sheet('y', patch(0.0015, h - 2 * edge), SEAM, [l / 2 - 0.035, w / 2, h / 2]);
  label(p, 'y', [-0.2 * l, w / 2, h * 0.56], l * 0.3, h * 0.36);
  arrows(p, 'y', [0.27 * l, w / 2, h * 0.3], h * 0.19);
  arrows(p, '-y', [0.27 * l, -w / 2, h * 0.68], h * 0.19);
  return new THREE.Group().add(p.mesh());
}
