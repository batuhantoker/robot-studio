/** The signs beside a machine's door: live wires, take care, wear glasses. */
import * as THREE from 'three';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';
import { outline, sheet, slab } from './plates';

const SIZE = 0.052;

/** On a plate that looks along x and is at `x`; the middle of the upper sign is at (y, z), the others are below it. */
export function signs(g: THREE.Group, x: number, y: number, z: number): void {
  const dark = PAINT.rubber(), h = (SIZE * Math.sqrt(3)) / 2, step = SIZE + 0.014;
  const triangle = (at: number, size: number, from: number, m: THREE.Material) =>
    sheet(g, 'x', outline([[y - (SIZE / 2) * size, at - (h / 3) * size], [y + (SIZE / 2) * size, at - (h / 3) * size], [y, at + ((2 * h) / 3) * size]]), [from, from + 0.0006], m, 0);
  for (const at of [z - 0.006, z - step - 0.006]) {
    triangle(at, 1, x + 0.0006, dark);
    triangle(at, 0.78, x + 0.001, PAINT.yellow());
  }
  sheet(g, 'x', outline([[y + 0.003, z + 0.011], [y - 0.005, z - 0.004], [y - 0.0005, z - 0.004], [y - 0.003, z - 0.015], [y + 0.005, z], [y + 0.0005, z]]), [x + 0.0014, x + 0.0018], dark, 0);
  const low = z - step - 0.006;
  sheet(g, 'x', outline([[y - 0.0014, low - 0.005], [y + 0.0014, low - 0.005], [y + 0.0024, low + 0.014], [y - 0.0024, low + 0.014]]), [x + 0.0014, x + 0.0018], dark, 0);
  bar(g, 0.0021, dark, [x + 0.0014, y, low - 0.0085], [x + 0.0018, y, low - 0.0085], 14);
  const round = z - 2 * step;
  bar(g, SIZE / 2 - 0.001, PAINT.blue(), [x, y, round], [x + 0.0012, y, round], 32);
  for (const i of [-1, 1]) bar(g, 0.0072, PAINT.panel(), [x + 0.001, y + i * 0.0092, round], [x + 0.0018, y + i * 0.0092, round], 18);
  slab(g, [x + 0.001, x + 0.0018], [y - 0.019, y + 0.019], [round + 0.0025, round + 0.0055], PAINT.panel(), 0);
}
