/** Draws a trolley: wooden trays in a blue tube frame that is drawn up into a handle at one end, on two fixed wheels and two that swivel. */
import * as THREE from 'three';
import { TROLLEY, type TrolleySet, traysOf } from '../../../core/site/storage/trolley';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { bar, block, drum, merged } from '../shapes';

const { deep, long, low, top, tube, tray, handle, wheel } = TROLLEY, R = tube / 2;
/** From where on the handle leans out, and how far (m). */
const LEANS = top - 0.1, OUT = 0.07;

/** A tube bent into a gate: up one side, over and down the other; it leans out by `out` from `z1` on. */
function hoop(parent: THREE.Object3D, y: number, z0: number, z1: number, high: number, out: number): void {
  const x = deep / 2 - R, bend = 0.07, path = new THREE.CurvePath<THREE.Vector3>(), at = (u: number, z: number) => new THREE.Vector3(u, y + (z > z1 ? (out * (z - z1)) / (high - z1) : 0), z), up = high - R;
  const line = (a: THREE.Vector3, b: THREE.Vector3) => path.add(new THREE.LineCurve3(a, b));
  line(at(-x, z0), at(-x, z1));
  if (up - bend > z1) line(at(-x, z1), at(-x, up - bend));
  path.add(new THREE.QuadraticBezierCurve3(at(-x, Math.max(z1, up - bend)), at(-x, up), at(-x + bend, up)));
  line(at(-x + bend, up), at(x - bend, up));
  path.add(new THREE.QuadraticBezierCurve3(at(x - bend, up), at(x, up), at(x, Math.max(z1, up - bend))));
  if (up - bend > z1) line(at(x, up - bend), at(x, z1));
  line(at(x, z1), at(x, z0));
  const o = new THREE.Mesh(new THREE.TubeGeometry(path, 72, R, 10), PAINT.blue());
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
}

/** A wheel in its fork; one that swivels trails behind its pin, and has a brake to step on. */
function castor(parent: THREE.Object3D, x: number, y: number, swivels: boolean): void {
  const r = wheel / 2, off = swivels ? 0.035 : 0, head = low - tray - 0.03, tyre = drum(parent, r, 0.036, PAINT.rubber(), x, y - off, r - 0.018, r, 28), hub = drum(parent, r * 0.62, 0.04, PAINT.alu(), x, y - off, r - 0.02, r * 0.62, 24);
  for (const o of [tyre, hub]) o.rotation.y = Math.PI / 2;
  for (const s of [-1, 1]) {
    block(parent, [0.004, 0.05, head - r + 0.012], PAINT.steel(), x + s * 0.026, y - off * 0.6, r - 0.012);
    drum(parent, 0.009, 0.006, PAINT.steel(), x + s * 0.03, y - off, r - 0.003, 0.009, 8).rotation.y = Math.PI / 2;
  }
  block(parent, [0.1, 0.085, 0.006], PAINT.steel(), x, y, head - 0.006);
  drum(parent, 0.028, 0.012, PAINT.steel(), x, y, head - 0.018, 0.028, 16);
  if (swivels) block(parent, [0.06, 0.05, 0.012], PAINT.red(), x, y + 0.06, head - 0.07).rotation.x = -0.35;
}

export const drawTrolley: Draw<TrolleySet> = ({ set: { trays } }) => {
  const group = new THREE.Group(), y = long / 2 + R, grip = y + (OUT * (handle - R - LEANS)) / (handle - LEANS);
  hoop(group, y, low - tray - 0.03, LEANS, handle, OUT);
  hoop(group, -y, low - tray - 0.03, top - 0.05, top + 0.035, 0);
  for (const z of traysOf(trays)) {
    block(group, [deep - 0.05, long - 0.006, tray], PAINT.top(), 0, 0, z - tray);
    for (const s of [-1, 1]) {
      block(group, [0.024, long, 0.034], PAINT.blue(), s * (deep / 2 - 0.012), 0, z - 0.034);
      block(group, [deep - 0.06, 0.02, 0.03], PAINT.blue(), 0, s * (long / 2 - 0.01), z - tray - 0.03);
    }
  }
  for (const s of [-1, 1]) {
    castor(group, s * (deep / 2 - 0.09), long / 2 - 0.12, true);
    castor(group, s * (deep / 2 - 0.09), 0.12 - long / 2, false);
    // Where hands go.
    bar(group, R + 0.003, PAINT.rubber(), [s * 0.02, grip, handle - R], [s * 0.2, grip, handle - R], 14);
  }
  for (const v of [1, -1]) block(group, [deep - 0.03, 0.03, 0.03], PAINT.blue(), 0, v * (long / 2 - 0.12), low - tray - 0.03);
  return { group: merged(group) };
};
