/** A steel plate as it leaves a machine: broken edges, rounded corners and a bolt hole in each. */
import * as THREE from 'three';
import { circle, plate, roundRect } from '../../cad/parts/shapes/mechanical';
import type { Vec3 } from '../../core/math/linear/vec';
import { matte } from './paint';

export function steelPlate([x, y, z]: Vec3): THREE.Mesh[] {
  const edge = 0.13 * y, rim = roundRect(new THREE.Shape(), x, y, 0.08 * y);
  for (const i of [-1, 1]) for (const j of [-1, 1]) rim.holes.push(circle(0.045 * y, i * (x / 2 - edge), j * (y / 2 - edge)));
  return [new THREE.Mesh(plate(rim, z, 0.1 * z, 24), matte('#a7adb4', 0.36, 0.85))];
}
