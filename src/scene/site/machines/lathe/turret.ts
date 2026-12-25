/** The lathe's turret: a disc with twelve places, wedges that clamp the tools between them. Its face looks along z, and the tool at work points along x. */
import * as THREE from 'three';
import { TURRET } from '../../../../core/site/machines/lathe/size';
import { PAINT, paint } from '../../paints';
import { bar } from '../../shapes';
import { black, bright } from '../cnc/cutters';
import { lit } from '../cnc/fused';
import { outline, sheet, turnedBody } from '../cnc/plates';
import { type Fitted, FITTED } from './tools';

const { r: R, thick, stations } = TURRET, STEP = (2 * Math.PI) / stations;
/** How deep and half how wide the slots are that the tools lie in, and where they begin. */
const DEEP = 0.022, SLOT = 0.0108, HUB = 0.1;

const steel = () => lit(paint('#9aa1a8', 0.32, 0.8), 0.1);

const turnedTo = (at: readonly [number, number], a: number): [number, number] => [at[0] * Math.cos(a) - at[1] * Math.sin(a), at[0] * Math.sin(a) + at[1] * Math.cos(a)];

/** The turret as it lies in the machine: x to the spindle, z to the chuck. */
export const FACING = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2), new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2), new THREE.Vector3(0, -1, 0)));

/** Where coolant comes out beside the tool at work, in the machine as seen from the middle of the face. */
export const JETS = [0.158, 0.176].map((x) => new THREE.Vector3(x, 0.0245, 0.012).applyQuaternion(FACING));

export function turret(g: THREE.Group): void {
  const m = steel(), dark = PAINT.rubber(), corner: [number, number] = [R, R * Math.tan(STEP / 2)], start = Math.sqrt(HUB * HUB - SLOT * SLOT);
  sheet(g, 'z', outline(Array.from({ length: stations }, (_, k) => turnedTo(corner, k * STEP))), [-thick, -DEEP], m, 0.003);
  turnedBody(g, [[0, -DEEP], [HUB, -DEEP], [HUB, 0.002], [HUB - 0.003, 0.005], [0.066, 0.005]], m, 0, 0, 64);
  turnedBody(g, [[0.066, 0.004], [0.066, 0.013], [0.06, 0.018], [0, 0.021]], PAINT.trim(), 0, 0, 48);
  for (let k = 0; k < 6; k++) bar(g, 0.0055, dark, [...turnedTo([0.083, 0], (k + 0.5) * (Math.PI / 3)), 0.004] as const, [...turnedTo([0.083, 0], (k + 0.5) * (Math.PI / 3)), 0.0056] as const, 14);
  // A wedge between every two places, each on two screws.
  const wedge = outline([[start, SLOT], [R, SLOT], corner, turnedTo([R, -SLOT], STEP), turnedTo([start, -SLOT], STEP)]);
  for (let k = 0; k < stations; k++) {
    const o = new THREE.Group(), fitted: Fitted | null = FITTED[k];
    sheet(o, 'z', wedge, [-DEEP - 0.001, 0], m, 0.0016);
    for (const at of [0.122, 0.152]) {
      const [x, y] = turnedTo([at, 0], STEP / 2);
      bar(o, 0.0058, dark, [x, y, -0.002], [x, y, 0.0004], 16);
      bar(o, 0.0044, black(), [x, y, -0.002], [x, y, 0.0003], 6);
    }
    // The nozzle beside the tool, and the bolt holes on the flat.
    for (const at of [0.158, 0.176]) {
      bar(o, 0.0052, bright(), [at - 0.012, 0.026, 0], [at - 0.012, 0.026, 0.006], 14);
      if (fitted && !fitted.inside) bar(o, 0.0026, PAINT.alu(), [at - 0.012, 0.026, 0.004], [at, 0.0245, 0.012], 10);
    }
    for (const z of [-0.036, -0.056]) bar(o, 0.0048, dark, [R - 0.004, 0, z], [R + 0.0004, 0, z], 14);
    fitted?.draw(o);
    o.rotation.z = k * STEP;
    g.add(o);
  }
}
