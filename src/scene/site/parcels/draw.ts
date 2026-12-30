/** Draws a parcel: a taped box in one of three looks, with an address, and a label whose colour and letter say where it goes, over one edge so that it can be read on a pallet too. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { COLORS, GOODS } from '../../../core/site/loose/ready';
import { Pieces, patch } from '../goods/pieces';
import { INK, colorOf, outlines } from './letters';

/** The board and the tape, for low ones and for higher ones. */
const LOOKS = [{ upTo: 0.13, board: '#e6e2d8', tape: '#bfc3c4' }, { upTo: 0.2, board: COLORS.parcel, tape: '#ab8757' }, { upTo: Infinity, board: '#b58a5e', tape: '#dccfb8' }];
const TAPE = 0.045, EDGE = 0.0035, LAID = 0.0004;
/** The label on top, and how far its middle is from that of the parcel; its letter fills so much of it. */
const LABEL = { size: 0.21, x: 0.085, fills: 0.68 };
/** The address beside it: white, with a code of bars. */
const PAPER = { size: [0.115, 0.17], x: -0.105 } as const, BARS = [0.1, 0.05, 0.12, 0.04, 0.08, 0.05, 0.11, 0.06];

function address(p: Pieces, h: number, k: number, x: number): void {
  const [w, d] = PAPER.size.map((v) => v * k), z = h + 2 * LAID;
  p.sheet('z', patch(w, d), '#f3f4f2', [x, 0, h + LAID]);
  BARS.reduce((v, thick) => (p.sheet('z', patch(0.5 * w, 0.42 * thick * d, 0.16 * w, v + (0.21 * thick * d)), '#2b2f34', [x, 0, z]), v + 0.62 * thick * d + 0.004 * k), -0.4 * d);
  for (const [v, long] of [[0.3, 0.7], [0.16, 0.55], [0.02, 0.64]]) p.sheet('z', patch(0.05 * w, long * d, (-0.36 + v / 3) * w, (long / 2 - 0.4) * d), '#8b9096', [x, 0, z]);
}

/** The size its labels are made for (m): on a smaller one they are smaller. */
const USUAL = GOODS.parcel.size;

export function drawParcel(size: Readonly<Vec3>, letter: string, own?: string): THREE.Group {
  const p = new Pieces(), [l, w, h] = size, { board, tape } = LOOKS.find((o) => h < o.upTo)!, color = colorOf(letter), low = h - EDGE - Math.min(0.012, 0.1 * h);
  const k = Math.min(1, l / USUAL[0], w / USUAL[1]), wide = LABEL.size * k, x = (LABEL.x * l) / USUAL[0], tall = Math.min(low, 1.1 * wide);
  p.box([l, w, h], own ?? board, [0, 0, 0], 0, EDGE).sheet('z', patch(l - 2 * EDGE, TAPE * k), tape, [0, 0, h]);
  const down = Math.min(0.06, 0.8 * low);
  p.sheet('-x', patch(TAPE * k, down, 0, -down / 2 - EDGE), tape, [-l / 2, 0, h]);
  p.sheet('z', patch(wide, wide), color, [x, 0, h + LAID]).sheet('x', patch(wide, tall, 0, -EDGE - tall / 2), color, [l / 2, 0, h]);
  for (const o of outlines(letter, wide * LABEL.fills)) p.sheet('z', o, INK, [x, 0, h + 2 * LAID]);
  for (const o of outlines(letter, tall * 0.8, 0, -EDGE - tall / 2)) p.sheet('x', o, INK, [l / 2 + LAID, 0, h]);
  address(p, h, k, (PAPER.x * l) / USUAL[0]);
  return new THREE.Group().add(p.mesh());
}
