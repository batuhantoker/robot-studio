/** A plastic container that stacks: ribs under a thick rim, a grip in each short end, and a card with what is in it. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { Pieces, patch } from './pieces';

const WALL = 0.012, RIM = 0.018;

export function drawTote([l, w, h]: Readonly<Vec3>, color = '#2c64b4', shade = '#224f90'): THREE.Group {
  const p = new Pieces(), [a, b] = [l - 0.034, w - 0.034], foot = 0.012;
  p.box([a - 0.03, b - 0.03, foot], shade).box([a, b, WALL], color, [0, 0, foot]);
  for (const s of [-1, 1]) {
    p.box([a, WALL, h - foot], color, [0, (s * (b - WALL)) / 2, foot]).box([WALL, b, h - foot], color, [(s * (a - WALL)) / 2, 0, foot]);
    p.box([l, 0.024, RIM], color, [0, s * (w / 2 - 0.012), h - RIM], 0, 0.003).box([0.024, w - 0.03, RIM], color, [s * (l / 2 - 0.012), 0, h - RIM], 0, 0.003);
    p.box([l - 0.012, 0.012, 0.008], color, [0, s * (w / 2 - 0.012), h - 0.056]).box([0.012, w - 0.024, 0.008], color, [s * (l / 2 - 0.012), 0, h - 0.056]);
    for (const u of [-0.42, -0.2, 0.2, 0.42]) p.box([0.007, 0.012, h - 0.07], color, [u * l, s * (w / 2 - 0.012), foot]);
    for (const v of [-0.36, 0.36]) p.box([0.012, 0.007, h - 0.07], color, [s * (l / 2 - 0.012), v * w, foot]);
    // The grip, seen as the dark behind it.
    p.sheet(s > 0 ? 'x' : '-x', patch(0.11, 0.026), '#152c4e', [(s * a) / 2, 0, h - 0.036]);
    p.sheet(s > 0 ? 'x' : '-x', patch(0.105, 0.06), '#eceeed', [(s * a) / 2, 0, h * 0.42]).sheet(s > 0 ? 'x' : '-x', patch(0.07, 0.009), '#6a7077', [(s * a) / 2 + s * 0.0006, 0, h * 0.46]);
  }
  return new THREE.Group().add(p.mesh(0.5));
}
