/** Draws the rollers that skids ride on: two rails on feet, wheels on their outside that turn as the cars go on, and the drives between them. */
import * as THREE from 'three';
import { LINE } from '../../../core/site/line/places/size';
import { SKID } from '../../../core/site/products/car/skid';
import { PAINT, paint } from '../paints';
import { bar, block, many, merged } from '../shapes';

/** Of a wheel, how far one is from the next, and how far each rail is from the middle (m). */
const R = 0.075, EVERY = 0.6, RAIL = 0.33;
const AXLE = LINE.high - R, RUNS = SKID.apart / 2;

/** One wheel with its axle along y, its rim on the +y side: five bolts by which its turning can be seen. */
function wheel(): THREE.Mesh {
  const g = new THREE.Group(), along = (r: number, m: THREE.Material, from: number, to: number, sides = 20, x = 0, z = 0) => bar(g, r, m, [x, from, z], [x, to, z], sides);
  along(R, paint('#454c54', 0.7), -0.035, 0.034);
  along(R + 0.014, PAINT.steel(), 0.034, 0.044);
  along(0.046, PAINT.steel(), 0.044, 0.048);
  for (let i = 0; i < 5; i++) along(0.0075, PAINT.plastic(), 0.044, 0.049, 6, 0.029 * Math.cos((i * 2 * Math.PI) / 5), 0.029 * Math.sin((i * 2 * Math.PI) / 5));
  return merged(g).children[0] as THREE.Mesh;
}

function frame(g: THREE.Group, long: number, axles: readonly number[]): void {
  const feet = Math.max(2, Math.round(long / 1.5) + 1), xOf = (i: number) => (i / (feet - 1) - 0.5) * (long - 0.3);
  for (const s of [1, -1]) {
    block(g, [long, 0.06, 0.13], PAINT.frame(), 0, s * RAIL, AXLE - 0.065);
    for (const e of [1, -1]) block(g, [0.012, 0.064, 0.134], PAINT.yellow(), e * (long / 2 - 0.006), s * RAIL, AXLE - 0.067);
    for (let i = 0; i < feet; i++) {
      block(g, [0.07, 0.05, AXLE - 0.075], PAINT.frame(), xOf(i), s * RAIL, 0.01);
      block(g, [0.16, 0.15, 0.01], PAINT.plastic(), xOf(i), s * RAIL);
    }
  }
  for (let i = 0; i < feet; i++) block(g, [0.06, 2 * RAIL - 0.05, 0.05], PAINT.frame(), xOf(i), 0, 0.09);
  for (const x of axles) bar(g, 0.016, PAINT.steel(), [x, -RUNS, AXLE], [x, RUNS, AXLE], 10);
  // A drive for every four axles, with the chain that takes the others along.
  for (let i = 1; i < axles.length - 1; i += 4) {
    block(g, [0.17, 0.12, 0.17], PAINT.alu(), axles[i], 0.04, AXLE - 0.085);
    bar(g, 0.062, PAINT.blue(), [axles[i] - 0.03, -0.02, AXLE - 0.03], [axles[i] - 0.03, -0.25, AXLE - 0.03], 20);
  }
  block(g, [axles[axles.length - 1] - axles[0], 0.03, 0.07], PAINT.plastic(), 0, 0.17, AXLE - 0.035);
}

/** Along x, its middle at x = 0; gives back what turns the wheels once they have run so far (m). */
export function bed(group: THREE.Group, long: number): (ran: number) => void {
  const n = Math.round(long / EVERY), axles = Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * long), { geometry, material } = wheel();
  const still = new THREE.Group();
  frame(still, long, axles);
  group.add(merged(still));
  const all = many(group, 2 * n, geometry, material as THREE.Material, (i) => [axles[i >> 1], 0, AXLE]), at = new THREE.Matrix4(), back = new THREE.Matrix4().makeRotationZ(Math.PI);
  let was = NaN;
  const ran = (m: number) => {
    if (m === was) return;
    was = m;
    for (let i = 0; i < 2 * n; i++) {
      at.makeRotationY(m / R + i * 0.7);
      if (i % 2) at.multiply(back);
      all.setMatrixAt(i, at.setPosition(axles[i >> 1], (i % 2 ? -1 : 1) * RUNS, AXLE));
    }
    all.instanceMatrix.needsUpdate = true;
  };
  ran(0);
  // Else it would be left out of the picture by where its copies were when it was made.
  all.computeBoundingSphere();
  return ran;
}
