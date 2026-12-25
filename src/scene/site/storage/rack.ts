/** Draws a pallet rack: blue frames with slots and struts, orange beams that hook into them, yellow guards at the feet, and its pallets. */
import * as THREE from 'three';
import { RACK, type RackSet, bayOf, clearOf, highOf, slotsOf } from '../../../core/site/storage/parts/loads';
import type { Draw } from '../drawing';
import { Pieces, inTints } from '../goods/pieces';
import { PAINT, paint } from '../paints';
import { block, drum, merged, profile } from '../shapes';
import { palletPieces } from './pallet';
import { holed } from './parts/holes';
import { drawLoads } from './parts/loads';

const BLUE = '#2c64b4', ORANGE = () => paint('#f0792c', 0.48, 0.05);
/** An upright along x, and a beam (m). */
const DEEP = 0.075, THIN = 0.045, SHEET = 0.004;
const FRONT = RACK.depth / 2;

/** A flat strut between two points of a frame. */
function strut(parent: THREE.Object3D, y: number, [x0, z0]: readonly [number, number], [x1, z1]: readonly [number, number]): void {
  const o = block(parent, [Math.hypot(x1 - x0, z1 - z0), 0.022, 0.036], PAINT.blue(), 0, y);
  o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  o.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
}

/** Two uprights on their plates, open at the back as they are folded, with struts between them. */
function frame(parent: THREE.Object3D, y: number, high: number): void {
  const w = RACK.post, inner = FRONT - DEEP;
  for (const s of [1, -1]) {
    const x = s * (FRONT - SHEET / 2);
    holed(parent, [SHEET, w, high], 'slots', BLUE, x, y, 0);
    for (const side of [-1, 1]) {
      block(parent, [DEEP, SHEET, high], PAINT.blue(), s * (FRONT - DEEP / 2), y + (side * (w - SHEET)) / 2, 0);
      block(parent, [SHEET, 0.022, high], PAINT.blue(), s * (inner + SHEET / 2), y + side * (w / 2 - 0.011), 0);
    }
    block(parent, [0.13, 0.15, 0.008], PAINT.steel(), s * (FRONT - 0.045), y);
    for (const side of [-1, 1]) drum(parent, 0.011, 0.02, PAINT.steel(), s * (FRONT - 0.045), y + side * 0.061, 0, 0.011, 6);
  }
  const step = 0.55, n = Math.floor((high - 0.35) / step);
  strut(parent, y, [-inner, 0.15], [inner, 0.15]);
  for (let i = 0; i < n; i++) strut(parent, y, [i % 2 ? inner : -inner, 0.18 + i * step], [i % 2 ? -inner : inner, 0.12 + (i + 1) * step]);
  strut(parent, y, [-inner, high - 0.12], [inner, high - 0.12]);
}

/** Stands round the foot at the aisle, a hand away from it. */
function guard(parent: THREE.Object3D, y: number, s: number): void {
  const x = s * (FRONT + 0.052), half = RACK.post / 2 + 0.032, tall = 0.4;
  block(parent, [0.007, 2 * half, tall], PAINT.yellow(), x, y);
  for (const side of [-1, 1]) {
    const cheek = profile(parent, [[0, 0], [-0.09, 0], [-0.09, tall - 0.07], [0, tall]], 0.007, PAINT.yellow());
    cheek.position.set(x, y + side * half + 0.0035, 0);
    if (s < 0) cheek.scale.x = -1;
  }
  block(parent, [0.012, 2 * half + 0.004, 0.035], PAINT.trim(), x, y, tall * 0.62);
}

/** A beam with the plates at its ends that hook into the slots, and the pin that keeps each from jumping out. */
function beam(parent: THREE.Object3D, s: number, y: number, clear: number, z: number): void {
  const x = s * (FRONT - THIN / 2 - 0.006);
  block(parent, [THIN, clear, RACK.beam], ORANGE(), x, y, z - RACK.beam);
  block(parent, [0.012, clear, 0.026], ORANGE(), s * (FRONT - 0.006 + 0.003), y, z - RACK.beam);
  for (const side of [-1, 1]) {
    const at = y + side * (clear / 2);
    block(parent, [THIN + 0.02, 0.006, 0.19], ORANGE(), x, at - side * 0.003, z - 0.15);
    block(parent, [0.004, 0.034, 0.19], ORANGE(), s * (FRONT + 0.002), at + side * 0.015, z - 0.15);
    for (const up of [-0.125, -0.025]) block(parent, [0.003, 0.012, 0.022], PAINT.trim(), s * (FRONT + 0.0045), at + side * 0.017, z + up);
    drum(parent, 0.006, 0.004, PAINT.yellow(), s * (FRONT + 0.004), at + side * 0.018, z - 0.072, 0.006, 10).rotation.y = Math.PI / 2;
  }
}

export const drawRack: Draw<RackSet> = ({ set }) => {
  const group = new THREE.Group(), { bays, levels, gap } = set, bay = bayOf(set), y0 = (-bays * bay) / 2;
  for (let i = 0; i <= bays; i++) {
    frame(group, y0 + i * bay, highOf(set));
    guard(group, y0 + i * bay, 1);
  }
  for (let i = 0; i < bays; i++) for (let k = 1; k < levels; k++) for (const s of [1, -1]) beam(group, s, y0 + (i + 0.5) * bay, clearOf(set), k * gap);
  merged(group);
  drawLoads(group, set);
  const open = slotsOf(set).find((s) => s.open && s.load);
  if (open) group.add(at(open.y, inTints(bare(), undefined, true)));
  return { group };
};

let empty: THREE.BufferGeometry | undefined;
const bare = (): THREE.BufferGeometry => (empty ??= palletPieces(new Pieces(), 1).shape());
const at = (y: number, o: THREE.Mesh): THREE.Mesh => (o.position.setY(y), o);
