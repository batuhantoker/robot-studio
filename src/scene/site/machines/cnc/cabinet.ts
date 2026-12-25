/** The electrical cabinet on a machine's back: two doors with their locks, the main switch, filters it breathes through, and a cooler on top. */
import type * as THREE from 'three';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { slab } from './plates';

/** Its doors look back from `rear`, `axis` is its middle along y, and it goes from `low` to `high` on legs that stand at `floor` (m). */
export function cabinet(g: THREE.Group, rear: number, axis: number, floor: number, low: number, high: number): void {
  const x0 = rear + 0.03, x1 = rear + 0.31, half = 0.47, y0 = axis - half, y1 = axis + half, shell = PAINT.panel(), dark = PAINT.trim();
  slab(g, [x0, x1], [y0, y1], [low, high], shell, 0.006);
  for (const y of [y0 + 0.12, y1 - 0.12]) {
    slab(g, [x0 + 0.03, x1 - 0.03], [y - 0.04, y + 0.04], [floor + 0.004, low + 0.01], PAINT.frame(), 0.006);
    slab(g, [x0 + 0.015, x1 - 0.015], [y - 0.06, y + 0.06], [floor, floor + 0.01], PAINT.steel(), 0.002);
    for (const i of [-0.05, 0.05]) for (const x of [x0 + 0.06, x1 - 0.06]) drum(g, 0.007, 0.007, dark, x, y + i, floor + 0.008, 0.007, 6);
  }
  for (const [a, c] of [[y0 + 0.012, axis - 0.003], [axis + 0.003, y1 - 0.012]] as const) {
    slab(g, [rear + 0.008, x0 + 0.002], [a, c], [low + 0.014, high - 0.014], shell, 0.005);
    for (const z of [low + 0.2, high - 0.2]) bar(g, 0.008, PAINT.steel(), [rear + 0.018, a < axis - 0.1 ? a - 0.004 : c + 0.004, z - 0.03], [rear + 0.018, a < axis - 0.1 ? a - 0.004 : c + 0.004, z + 0.03], 10);
  }
  for (const z of [low + 0.45, high - 0.45]) {
    slab(g, [rear + 0.001, rear + 0.01], [axis + 0.03, axis + 0.055], [z - 0.045, z + 0.045], dark, 0.003);
    slab(g, [rear - 0.004, rear + 0.004], [axis + 0.036, axis + 0.049], [z - 0.035, z + 0.02], PAINT.steel(), 0.002);
  }
  // The main switch, red on yellow, and the two filters it breathes through.
  slab(g, [rear + 0.002, rear + 0.01], [axis - 0.2, axis - 0.12], [high - 0.44, high - 0.36], PAINT.yellow(), 0.002);
  bar(g, 0.024, PAINT.red(), [rear + 0.004, axis - 0.16, high - 0.4], [rear - 0.012, axis - 0.16, high - 0.4], 20);
  slab(g, [rear - 0.024, rear - 0.01], [axis - 0.166, axis - 0.154], [high - 0.426, high - 0.374], PAINT.red(), 0.002);
  for (const z of [low + 0.2, high - 0.26]) {
    slab(g, [rear + 0.001, rear + 0.01], [axis + 0.17, axis + 0.33], [z - 0.08, z + 0.08], dark, 0.003);
    for (let k = 0; k < 7; k++) slab(g, [rear - 0.003, rear + 0.003], [axis + 0.18, axis + 0.32], [z - 0.066 + k * 0.02, z - 0.056 + k * 0.02], PAINT.frame(), 0.001);
  }
  slab(g, [x0 + 0.02, x1 - 0.02], [axis - 0.32, axis - 0.02], [high, high + 0.13], dark, 0.008);
  for (let k = 0; k < 5; k++) slab(g, [x0 + 0.018, x0 + 0.024], [axis - 0.3, axis - 0.04], [high + 0.02 + k * 0.02, high + 0.03 + k * 0.02], PAINT.rubber(), 0);
}
