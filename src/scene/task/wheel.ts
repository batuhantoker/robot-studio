/** A wheel of the car that is made on the stage, lying down with its nuts up. */
import * as THREE from 'three';
import type { Vec3 } from '../../core/math/linear/vec';
import { WHEEL } from '../../core/site/products/car/body/surface';
import { BLACK, RIM, TYRE } from '../site/products/car/looks';
import { wheel } from '../site/products/car/panels/wheel';

export function carWheel([across]: Vec3): THREE.Mesh[] {
  const k = across / (2 * WHEEL.r), all = wheel(TYRE(), RIM(), BLACK());
  for (const m of all) {
    m.geometry.rotateX(Math.PI / 2).scale(k, k, k);
    // The car keeps its own paints when this is thrown away.
    m.material = (m.material as THREE.Material).clone();
  }
  return all;
}
