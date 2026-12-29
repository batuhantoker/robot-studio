/** Draws a parcel: a taped box in one of three looks, with an address, and a label whose colour and letter say where it goes, over one edge so that it can be read on a pallet too. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { Pieces, patch } from '../goods/pieces';
import { INK, colorOf, outlines } from './letters';

/** The board and the tape, for low ones and for higher ones. */
const LOOKS = [{ upTo: 0.13, board: '#e6e2d8', tape: '#bfc3c4' }, { upTo: 0.2, board: '#c8a278', tape: '#ab8757' }, { upTo: Infinity, board: '#b58a5e', tape: '#dccfb8' }];
const TAPE = 0.045, EDGE = 0.0035, LAID = 0.0004;
/** The label on top, and how far its middle is from that of the parcel; its letter fills so much of it. */
const LABEL = { size: 0.21, x: 0.085, fills: 0.68 };
/** The address beside it: white, with a code of bars. */
const PAPER = { size: [0.115, 0.17], x: -0.105 } as const, BARS = [0.1, 0.05, 0.12, 0.04, 0.08, 0.05, 0.11, 0.06];

function address(p: Pieces, h: number): void {
  const [w, d] = PAPER.size, z = h + 2 * LAID;
  p.sheet('z', patch(w, d), '#f3f4f2', [PAPER.x, 0, h + LAID]);
  BARS.reduce((v, thick) => (p.sheet('z', patch(0.5 * w, 0.42 * thick * d, 0.16 * w, v + (0.21 * thick * d)), '#2b2f34', [PAPER.x, 0, z]), v + 0.62 * thick * d + 0.004), -0.4 * d);
  for (const [v, long] of [[0.3, 0.7], [0.16, 0.55], [0.02, 0.64]]) p.sheet('z', patch(0.05 * w, long * d, (-0.36 + v / 3) * w, (long / 2 - 0.4) * d), '#8b9096', [PAPER.x, 0, z]);
}

export function drawParcel(size: Readonly<Vec3>, letter: string): THREE.Group {
  const p = new Pieces(), [l, w, h] = size, { board, tape } = LOOKS.find((o) => h < o.upTo)!, color = colorOf(letter), low = h - EDGE - 0.012;
  p.box([l, w, h], board, [0, 0, 0], 0, EDGE).sheet('z', patch(l - 2 * EDGE, TAPE), tape, [0, 0, h]);
  p.sheet('-x', patch(TAPE, 0.06, 0, -0.03 - EDGE), tape, [-l / 2, 0, h]);
  p.sheet('z', patch(LABEL.size, LABEL.size), color, [LABEL.x, 0, h + LAID]).sheet('x', patch(LABEL.size, low, 0, -EDGE - low / 2), color, [l / 2, 0, h]);
  for (const o of outlines(letter, LABEL.size * LABEL.fills)) p.sheet('z', o, INK, [LABEL.x, 0, h + 2 * LAID]);
  for (const o of outlines(letter, low * 0.8, 0, -EDGE - low / 2)) p.sheet('x', o, INK, [l / 2 + LAID, 0, h]);
  address(p, h);
  return new THREE.Group().add(p.mesh());
}
