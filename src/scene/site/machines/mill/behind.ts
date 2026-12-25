/** What stands behind the mill's housing: the column the head runs on, the electrical cabinet, the coolant tank with its pump, and the air unit. */
import type * as THREE from 'three';
import type { MillSize } from '../../../../core/site/machines/mill/size';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { cabinet } from '../cnc/cabinet';
import { hose, outline, sheet, slab } from '../cnc/plates';
import { air, fitting, tank } from '../cnc/supply';
import { CHAIN } from './head';

/** The top of the column, where the chain with the head's cables is held. */
export const COLUMN = { half: 0.24, top: 2.0, deep: 0.36 };

export function behind(g: THREE.Group, s: MillSize): void {
  const { back: b, rear, axis } = s, { half, top, deep } = COLUMN, cast = PAINT.frame();
  sheet(g, 'x', outline([[axis - half - 0.1, 0.2], [axis + half + 0.1, 0.2], [axis + half + 0.06, 0.8], [axis + half, 1.2], [axis + half, top], [axis - half, top], [axis - half, 1.2], [axis - half - 0.06, 0.8]]), [b - deep, b], cast, 0.012);
  slab(g, [b - deep + 0.03, b - 0.02], [axis - half + 0.03, axis + half - 0.03], [top - 0.01, top + 0.03], PAINT.trim(), 0.006);
  slab(g, [b - deep + 0.065, b - deep + 0.135], [axis + CHAIN.y - 0.045, axis + CHAIN.y + 0.045], [top + 0.025, top + 0.045], PAINT.steel(), 0.003);
  bar(g, 0.055, PAINT.trim(), [b - 0.13, axis + 0.1, top + 0.03], [b - 0.13, axis + 0.1, top + 0.2], 24);
  for (let i = 0; i < 6; i++) drum(g, 0.058, 0.006, PAINT.trim(), b - 0.13, axis + 0.1, top + 0.055 + i * 0.02);
  drum(g, 0.05, 0.02, PAINT.plastic(), b - 0.13, axis + 0.1, top + 0.2);
  cabinet(g, rear, axis, 0.299, 0.34, 1.86);
  const left = 0.09 - s.width / 2, right = Math.min(axis - 0.42, left + 0.62), y = Math.min(axis + 0.56, s.width / 2 - 0.24);
  tank(g, [b - 0.58, b - 0.03], [left, right], [b, (left + right) / 2 + 0.02, 1.02]);
  air(g, b, y, [[b - 0.085, y + 0.11, 0.8], [b - 0.09, y + 0.06, 0.4], [b - 0.055, y + 0.01, 0.29], [b - 0.004, y, 0.28]]);
  fitting(g, 0.008, [b, y, 0.28]);
  // Cables from the cabinet into the housing.
  for (const i of [0, 1, 2]) hose(g, 0.013, [[rear + 0.3, axis + 0.12 + i * 0.04, 1.8], [rear + 0.36, axis + 0.13 + i * 0.045, 1.93], [b - deep + 0.02, axis + 0.14 + i * 0.04, 1.96]], PAINT.rubber(), 12);
}
