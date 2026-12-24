/** The box round solids, tight for the way each of them is turned, in the frame they are given in. */
import * as THREE from 'three';
import type { Solid } from '../../core/site/kind';

export function extent(solids: Iterable<Solid>): THREE.Box3 {
  const box = new THREE.Box3();
  for (const { at, size: [l, w, h] } of solids) {
    const c = Math.abs(Math.cos(at.yaw)) / 2, s = Math.abs(Math.sin(at.yaw)) / 2, x = c * l + s * w, y = s * l + c * w;
    box.expandByPoint(new THREE.Vector3(at.x - x, at.y - y, at.z)).expandByPoint(new THREE.Vector3(at.x + x, at.y + y, at.z + h));
  }
  return box;
}
