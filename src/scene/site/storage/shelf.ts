/** Draws shelving: posts with holes, boards, crossed rods at the back, and bins; or lanes with rollers. */
import * as THREE from 'three';
import { SHELF, type ShelfSet, boardsOf, deepOf, highOf, isOpen } from '../../../core/site/storage/shelf';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { bar, block, merged } from '../shapes';
import { type BinRow, drawBins } from './parts/bins';
import { holed } from './parts/holes';
import { drawLanes } from './parts/lanes';

const GREY = '#c3c8ce';

/** Two posts on feet, and what holds them together. */
function frame(parent: THREE.Object3D, y: number, deep: number, high: number): void {
  const { post } = SHELF, x = (deep - post) / 2;
  for (const s of [1, -1]) {
    holed(parent, [post, post, high - 0.012], 'dots', GREY, s * x, y, 0.012);
    block(parent, [post + 0.012, post + 0.006, 0.02], PAINT.plastic(), s * x, y);
    block(parent, [post + 0.003, post + 0.003, 0.006], PAINT.plastic(), s * x, y, high - 0.003);
  }
  for (const z of [0.05, high / 2, high - 0.09]) block(parent, [deep - 2 * post, 0.018, 0.035], PAINT.alu(), 0, y, z);
}

function boards(group: THREE.Group, set: ShelfSet): void {
  const { bays, depth, filled, look } = set, { bay, post, board } = SHELF, rows: BinRow[] = [], y0 = (-(bays - 1) * bay) / 2, high = highOf(set);
  for (let i = 0; i < bays; i++) {
    const y = y0 + i * bay, half = (bay - post) / 2;
    for (const z of boardsOf(set)) {
      block(group, [depth, bay - post, 0.004], PAINT.panel(), 0, y, z - 0.004);
      for (const s of [1, -1]) block(group, [0.012, bay - post, board], PAINT.panel(), s * (depth / 2 - 0.006), y, z - board);
      if (!isOpen(z)) rows.push({ x: depth / 2, y, z, large: z < 0.4 });
    }
    // Every other bay is braced.
    if (i % 2 === 0) for (const s of [1, -1]) bar(group, 0.004, PAINT.steel(), [-depth / 2 + 0.006, y - s * half, 0.12], [-depth / 2 + 0.006 - s * 0.004, y + s * half, high - 0.1], 6);
  }
  if (filled) drawBins(group, rows, filled / 100, depth, look);
}

export const drawShelf: Draw<ShelfSet> = ({ set }) => {
  const group = new THREE.Group(), { bays, type } = set;
  for (let i = 0; i <= bays; i++) frame(group, (i - bays / 2) * SHELF.bay, deepOf(set), highOf(set));
  if (type === 'flow') drawLanes(group, bays);
  else boards(group, set);
  return { group: merged(group) };
};
