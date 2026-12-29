/** What the bumpers are made in, and their other half. */
import * as THREE from 'three';
import type { Sheet } from '../sheet/sheet';

export interface Coat {
  skin: THREE.Material;
  black: THREE.Material;
  gloss: THREE.Material;
  light: THREE.Material;
}

/** A sheet and its mirror on the other side of the car. */
export function both(s: Sheet, m: THREE.Material): THREE.Mesh[] {
  const left = s.mesh(m), right = new THREE.Mesh(left.geometry, m);
  right.scale.y = -1;
  right.castShadow = right.receiveShadow = true;
  return [left, right];
}
