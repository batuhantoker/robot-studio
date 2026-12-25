/** Draws a wooden pallet: five boards on three cross boards, on nine blocks, on three boards. */
import * as THREE from 'three';
import { rng } from '../../../core/math/random/rng';
import type { PalletSet } from '../../../core/site/storage/pallet';
import { PALLET } from '../../../core/site/storage/parts/stack';
import type { Draw } from '../drawing';
import { Pieces, inTints } from '../goods/pieces';

/** Boards (m): how thick, how wide the broad and the narrow ones are, and how high the blocks. */
const THICK = 0.022, BROAD = 0.145, NARROW = 0.1, BLOCK = 0.078;
const ROWS = [-(PALLET.wide - BROAD) / 2, 0, (PALLET.wide - BROAD) / 2], CROSS = [-(PALLET.long - BROAD) / 2, 0, (PALLET.long - BROAD) / 2];

/** With its length along x. No two boards have quite the same colour; `nailed` is for looking at it from near by. */
export function palletPieces(p: Pieces, look: number, nailed = true): Pieces {
  const { long, wide } = PALLET, next = rng(look * 53), wood = (light = 0.68) => new THREE.Color().setHSL(0.09 + next() * 0.012, 0.38 + next() * 0.1, light + (next() - 0.5) * 0.07, THREE.SRGBColorSpace), top = 2 * THICK + BLOCK;
  for (const y of ROWS) p.box([long, y ? NARROW : BROAD, THICK], wood(0.63), [0, y * (y ? (wide - NARROW) / (wide - BROAD) : 1), 0]);
  for (const x of CROSS) {
    for (const y of ROWS) p.box([BROAD, y ? NARROW : BROAD, BLOCK], wood(0.58), [x, y * (y ? (wide - NARROW) / (wide - BROAD) : 1), THICK]);
    p.box([BROAD, wide, THICK], wood(0.64), [x, 0, THICK + BLOCK]);
  }
  const free = (wide - 3 * BROAD - 2 * NARROW) / 4, at = [0, 1, 2, 3, 4].map((i) => (i - 2) * ((BROAD + NARROW) / 2 + free));
  at.forEach((y, i) => {
    const w = i % 2 ? NARROW : BROAD, yaw = nailed ? (next() - 0.5) * 0.004 : 0;
    p.box([long, w, THICK], wood(), [0, y, top], yaw, nailed ? 0.0025 : 0);
    if (nailed) for (const x of CROSS) for (const s of [-1, 1]) p.sheet('z', nail(x + (next() - 0.5) * 0.03, y + s * w * 0.28), '#6d5c48', [0, 0, PALLET.high]);
  });
  return p;
}

const nail = (x: number, y: number): [number, number][] => Array.from({ length: 6 }, (_, i) => [x + 0.0045 * Math.cos((i * Math.PI) / 3), y + 0.0045 * Math.sin((i * Math.PI) / 3)]);

/** Pallets with the same look share their shape. */
const kept = new Map<number, THREE.BufferGeometry>();

export const drawPallet: Draw<PalletSet> = ({ set: { look } }) => {
  if (!kept.has(look)) kept.set(look, palletPieces(new Pieces(), look).shape().rotateZ(Math.PI / 2));
  return { group: new THREE.Group().add(inTints(kept.get(look)!, undefined, true)) };
};
