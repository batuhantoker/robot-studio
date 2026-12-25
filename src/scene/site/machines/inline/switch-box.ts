/** The small box by which a machine in a line is switched: a green and a white key, a turning switch, and the red button that stops it all. */
import * as THREE from 'three';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';
import { outline, sheet, slab } from '../cnc/plates';

export const SWITCH = { long: 0.13, deep: 0.075, high: 0.19 } as const;

/** Its back is on a wall at `y`, with the middle of its upper edge at (x, z); it looks along y, to the left (1) or to the right (-1). */
export function switchBox(g: THREE.Object3D, x: number, y: number, z: number, looks: 1 | -1): void {
  const { long, deep, high } = SWITCH, body = new THREE.Group(), h = high, steel = PAINT.steel();
  body.position.set(x, y, z);
  body.rotation.z = (looks * Math.PI) / 2;
  g.add(body);
  // From here on it looks along x, and leans back a little.
  sheet(body, 'y', outline([[0, -h], [deep, -h], [deep, -h + 0.02], [deep - 0.02, 0], [0, 0]]), [-long / 2, long / 2], PAINT.panel(), 0.004);
  const lean = 0.02 / (h - 0.02), at = (dz: number) => deep + (dz - 0.02 + h) * -lean, knob = (r: number, out: number, m: THREE.Material, dy: number, dz: number, from = 0) =>
    bar(body, r, m, [at(dz) + from, dy, dz], [at(dz) + from + out, dy, dz + (out + from) * lean], 24);
  slab(body, [at(-0.02) - 0.002, at(-0.02) + 0.0012], [-long / 2 + 0.012, long / 2 - 0.012], [-0.03, -0.017], PAINT.blue(), 0);
  knob(0.029, 0.004, PAINT.yellow(), 0, -0.125);
  knob(0.012, 0.02, steel, 0, -0.125);
  knob(0.021, 0.013, PAINT.red(), 0, -0.125, 0.018);
  for (const [dy, m] of [[-0.036, PAINT.green()], [0, PAINT.panel()]] as const) {
    knob(0.0145, 0.004, steel, dy, -0.062);
    knob(0.0112, 0.008, m, dy, -0.062);
  }
  knob(0.0145, 0.004, steel, 0.036, -0.062);
  knob(0.0112, 0.017, PAINT.rubber(), 0.036, -0.062);
}
