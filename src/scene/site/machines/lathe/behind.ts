/** What stands behind the lathe: the electrical cabinet, the coolant tank with its pump, the air unit, and the pump that closes the chuck. */
import type * as THREE from 'three';
import { LATHE } from '../../../../core/site/machines/lathe/size';
import { PAINT } from '../../paints';
import { bar, block, drum } from '../../shapes';
import { cabinet } from '../cnc/cabinet';
import { hose, slab } from '../cnc/plates';
import { air, fitting, tank } from '../cnc/supply';

export function behind(g: THREE.Group): void {
  const { back: b, rear } = LATHE;
  cabinet(g, rear, -0.44, 0, 0.36, 1.6);
  tank(g, [b - 0.29, b - 0.02], [0.12, 0.78], [b, 0.635, 0.86]);
  air(g, b, 0.42, [[b - 0.072, 0.535, 1.08], [b - 0.07, 0.51, 0.975], [b - 0.035, 0.44, 0.955], [b - 0.004, 0.42, 0.955]]);
  fitting(g, 0.008, [b, 0.42, 0.955]);
  hydraulics(g, b - 0.16, 0.86);
  for (const i of [0, 1, 2]) hose(g, 0.013, [[b - 0.05, -0.12 + i * 0.045, 1.55], [b - 0.07, -0.05 + i * 0.045, 1.66], [b + 0.002, 0.02 + i * 0.045, 1.68]], PAINT.rubber(), 12);
  slab(g, [b - 0.005, b + 0.001], [0.72, 1.2], [1.0, 1.6], PAINT.panel(), 0.002);
  for (const y of [0.745, 1.175]) for (const z of [1.03, 1.57]) bar(g, 0.0085, PAINT.steel(), [b - 0.004, y, z], [b - 0.008, y, z], 16);
}

/** A small tank with a motor on it, and two hoses to the spindle. */
function hydraulics(g: THREE.Group, x: number, y: number): void {
  const m = PAINT.blue(), steel = PAINT.steel(), z = 0.42;
  slab(g, [x - 0.12, x + 0.12], [y - 0.02, y + 0.26], [0.09, z], m, 0.012);
  for (const i of [-0.09, 0.09]) for (const j of [0.01, 0.23]) block(g, [0.04, 0.04, 0.095], PAINT.frame(), x + i, y + j, 0);
  bar(g, 0.062, PAINT.frame(), [x - 0.02, y + 0.03, z + 0.08], [x - 0.02, y + 0.19, z + 0.08], 24);
  for (let k = 0; k < 7; k++) bar(g, 0.067, PAINT.frame(), [x - 0.02, y + 0.045 + k * 0.021, z + 0.08], [x - 0.02, y + 0.051 + k * 0.021, z + 0.08], 24);
  bar(g, 0.066, PAINT.plastic(), [x - 0.02, y + 0.19, z + 0.08], [x - 0.02, y + 0.235, z + 0.08], 24);
  block(g, [0.09, 0.05, 0.05], steel, x + 0.02, y + 0.0, z);
  drum(g, 0.012, 0.05, steel, x + 0.05, y + 0.14, z);
  drum(g, 0.02, 0.012, PAINT.rubber(), x + 0.05, y + 0.14, z + 0.05);
  for (const i of [0, 1]) {
    const to = y + 0.03 - i * 0.055;
    hose(g, 0.009, [[x + 0.01 + i * 0.03, y - 0.01, z + 0.03], [x + 0.01 + i * 0.03, y - 0.035, z + 0.12], [x + 0.05, to - 0.01, z + 0.38], [x + 0.11, to, z + 0.47], [x + 0.156, to, z + 0.47]], PAINT.rubber(), 24);
    fitting(g, 0.009, [x + 0.16, to, z + 0.47]);
  }
}
