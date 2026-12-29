/** What the bumpers are made in, the inside of their skin, and their other half. */
import * as THREE from 'three';
import { type Net, sunk } from '../sheet/net';
import { type Sheet, THICK } from '../sheet/sheet';

export interface Coat {
  skin: THREE.Material;
  black: THREE.Material;
  gloss: THREE.Material;
  light: THREE.Material;
}

/** The inside of a bumper's skin, which nobody paints. */
export function lined(dark: Sheet, skins: readonly Net[]): void {
  for (const skin of skins) dark.back(sunk(skin, THICK), 0.8);
}

/** A sheet and its mirror on the other side of the car. */
export function both(s: Sheet, m: THREE.Material): THREE.Mesh[] {
  const left = s.mesh(m), right = new THREE.Mesh(left.geometry, m);
  right.scale.y = -1;
  right.castShadow = right.receiveShadow = true;
  return [left, right];
}
