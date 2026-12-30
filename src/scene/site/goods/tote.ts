/** A plastic container that stacks: ribs under a thick rim, a grip in each short end, and a card with what is in it. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { COLORS } from '../../../core/site/loose/ready';
import { shaded } from '../paints';
import { Pieces, patch } from './pieces';

const BLUE = COLORS.tote;
/** From this size on its walls are as thick, and its rim as wide, as they get (m). */
const LARGE: Readonly<Vec3> = [0.4, 0.3, 0.12];

export function drawTote([l, w, h]: Readonly<Vec3>, color = BLUE): THREE.Group {
  const p = new Pieces(), k = Math.min(1, l / LARGE[0], w / LARGE[1], h / LARGE[2]), shade = color === BLUE ? '#224f90' : shaded(color, 0.62), dark = color === BLUE ? '#152c4e' : shaded(color, 0.2);
  const WALL = 0.012 * k, RIM = 0.018 * k, foot = 0.012 * k, [a, b] = [l - 0.034 * k, w - 0.034 * k];
  const edge = 0.012 * k, thick = 0.024 * k, round = 0.003 * k;
  p.box([a - 0.03 * k, b - 0.03 * k, foot], shade).box([a, b, WALL], color, [0, 0, foot]);
  for (const s of [-1, 1]) {
    p.box([a, WALL, h - foot], color, [0, (s * (b - WALL)) / 2, foot]).box([WALL, b, h - foot], color, [(s * (a - WALL)) / 2, 0, foot]);
    p.box([l, thick, RIM], color, [0, s * (w / 2 - edge), h - RIM], 0, round).box([thick, w - 0.03 * k, RIM], color, [s * (l / 2 - edge), 0, h - RIM], 0, round);
    p.box([l - edge, edge, 0.008 * k], color, [0, s * (w / 2 - edge), h - 0.056 * k]).box([edge, w - thick, 0.008 * k], color, [s * (l / 2 - edge), 0, h - 0.056 * k]);
    for (const u of [-0.42, -0.2, 0.2, 0.42]) p.box([0.007 * k, edge, h - 0.07 * k], color, [u * l, s * (w / 2 - edge), foot]);
    for (const v of [-0.36, 0.36]) p.box([edge, 0.007 * k, h - 0.07 * k], color, [s * (l / 2 - edge), v * w, foot]);
    // The grip, seen as the dark behind it.
    p.sheet(s > 0 ? 'x' : '-x', patch(0.11 * k, 0.026 * k), dark, [(s * a) / 2, 0, h - 0.036 * k]);
    p.sheet(s > 0 ? 'x' : '-x', patch(0.105 * k, 0.06 * k), '#eceeed', [(s * a) / 2, 0, h * 0.42]).sheet(s > 0 ? 'x' : '-x', patch(0.07 * k, 0.009 * k), '#6a7077', [(s * a) / 2 + s * 0.0006, 0, h * 0.46]);
  }
  return new THREE.Group().add(p.mesh(0.5));
}
