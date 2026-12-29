/** Drawer fronts, each with a grip along its upper edge and a strip for a label. */
import type * as THREE from 'three';
import { PAINT } from '../../paints';
import { block } from '../../shapes';

/** One in a face that looks along x: its lower edge on `z`, its middle at `y`. */
export function drawerFront(parent: THREE.Object3D, x: number, y: number, z: number, wide: number, high: number, m: THREE.Material): void {
  const gap = 0.003, grip = Math.min(0.022, high * 0.34);
  block(parent, [0.018, wide - 2 * gap, high - 2 * gap - grip], m, x + 0.009, y, z + gap);
  block(parent, [0.012, wide - 2 * gap, grip - 0.002], PAINT.trim(), x + 0.006, y, z + high - gap - grip);
  block(parent, [0.03, wide - 2 * gap, 0.005], PAINT.alu(), x + 0.015, y, z + high - gap - 0.005);
  block(parent, [0.004, wide - 2 * gap, grip * 0.7], PAINT.alu(), x + 0.028, y, z + high - gap - grip * 0.7);
  block(parent, [0.0012, wide * 0.3, grip * 0.5], PAINT.panel(), x + 0.0306, y - wide * 0.24, z + high - gap - grip * 0.62);
}
