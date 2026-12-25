/** Rollers beside each other that all turn alike: steel tubes with a seam, by which it can be seen that they turn. */
import * as THREE from 'three';
import { PAINT, paint } from '../../paints';
import { bar } from '../../shapes';
import { fused } from '../cnc/fused';

/** Of a roller (m). */
const R = 0.025;

/** `xs` is where they are along the way; goods ride on them at `z`. With a `slant` (m) each is two halves whose outer ends lie so much further on, which brings goods to the middle. */
export function rolls(parent: THREE.Object3D, xs: readonly number[], width: number, z: number, slant = 0): (ran: number) => void {
  const halves = slant ? [-1, 1] : [0], long = slant ? Math.hypot(width / 2, slant) : width, half = long / 2 - 0.006;
  const one = fused(`roll ${long.toFixed(4)}`, (g) => {
    bar(g, R, paint('#b3b9bf', 0.42, 0.62), [0, 0.012 - half, 0], [0, half - 0.012, 0], 24);
    for (const s of [-1, 1]) bar(g, R - 0.0005, PAINT.rubber(), [0, s * (half - 0.012), 0], [0, s * half, 0], 24);
    bar(g, 0.0009, PAINT.frame(), [0, 0.02 - half, R - 0.0003], [0, half - 0.02, R - 0.0003], 6);
  });
  const all = new THREE.InstancedMesh(one.geometry.clone(), one.material, xs.length * halves.length), turn = new THREE.Matrix4(), lie = new THREE.Matrix4();
  all.castShadow = all.receiveShadow = true;
  parent.add(all);
  let stood = NaN;
  const pose = (ran: number) => {
    if (ran === stood) return;
    stood = ran;
    // Their seams lie anywhere, as they were put in.
    xs.forEach((x, i) => halves.forEach((side, k) => {
      lie.makeRotationZ(-side * Math.atan2(slant, width / 2)).setPosition(x, (side * width) / 4, z - R);
      all.setMatrixAt(i * halves.length + k, lie.multiply(turn.makeRotationY(ran / R + i * 2.4 + side)));
    }));
    all.instanceMatrix.needsUpdate = true;
  };
  pose(0);
  return pose;
}

/** As many as fit between two places, evenly apart, their middles `clear` of both. */
export function placed(from: number, to: number, clear: number): number[] {
  const span = to - from - 2 * clear, n = Math.max(1, Math.floor(span / 0.057));
  return Array.from({ length: n + 1 }, (_, i) => from + clear + (span * i) / n);
}
