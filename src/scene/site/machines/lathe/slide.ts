/** What carries the lathe's turret: a saddle that runs along the bed, and on it a slide that goes down the slope to the spindle. x goes down the slope, z out of it. */
import type * as THREE from 'three';
import { LATHE } from '../../../../core/site/machines/lathe/size';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';
import { CAST, lit } from '../cnc/fused';
import { sheet, slab } from '../cnc/plates';
import { COVER, tiles } from './inside';

const LOW = -LATHE.bed;

/** Its origin is on the spindle's axis, under the turret's face. */
export function saddle(g: THREE.Group): void {
  const steel = COVER(), m = CAST(), dark = PAINT.rubber(), [from, to] = [-0.585, 0.0];
  slab(g, [from, to], [0.07, 0.35], [LOW + 0.012, LOW + 0.052], m, 0.006);
  for (const y of [0.064, 0.356]) slab(g, [from - 0.004, to + 0.004], [y - 0.006, y + 0.006], [LOW + 0.004, LOW + 0.05], dark, 0.002);
  for (const y of [0.095, 0.325]) slab(g, [from + 0.02, to - 0.02], [y - 0.014, y + 0.014], [LOW + 0.05, LOW + 0.074], PAINT.steel(), 0.002);
  slab(g, [to - 0.022, to + 0.002], [0.08, 0.34], [LOW + 0.05, LOW + 0.092], m, 0.005);
  slab(g, [from + 0.03, to - 0.03], [0.115, 0.305], [LOW + 0.05, LOW + 0.066], steel, 0.001);
}

/** Its origin is the middle of the turret's face. */
export function slide(g: THREE.Group): void {
  const m = CAST(), steel = PAINT.steel(), shell = lit(PAINT.panel(), 0.1);
  slab(g, [-0.15, 0.13], [0.082, 0.338], [LOW + 0.074, LOW + 0.108], m, 0.006);
  slab(g, [-0.118, 0.118], [0.086, 0.27], [LOW + 0.1, 0.02], m, 0.014);
  bar(g, 0.127, m, [0, 0.076, 0], [0, 0.272, 0], 56);
  bar(g, 0.142, m, [0, 0.073, 0], [0, 0.094, 0], 64);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * Math.PI) / 4;
    bar(g, 0.006, steel, [0.1345 * Math.cos(a), 0.09, 0.1345 * Math.sin(a)], [0.1345 * Math.cos(a), 0.1, 0.1345 * Math.sin(a)], 12);
  }
  // The cover over the motor that turns the disc.
  sheet(g, 'x', tiles(0.12, 0.262, 4, 0.128, 0.1, 0.004), [-0.05, 0.05], COVER(), 0);
  bar(g, 0.1, shell, [0, 0.27, 0], [0, 0.335, 0], 48);
  slab(g, [-0.09, 0.09], [0.268, 0.33], [LOW + 0.1, 0], shell, 0.008);
}
