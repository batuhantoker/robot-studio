/** Rolled steel: girders with two flanges and a web, on foot plates with bolts. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { PAINT } from '../../../paints';
import { block, drum } from '../../../shapes';

/** How thick its flanges and its web are (m). */
export const FLANGE = 0.014, WEB = 0.01;

/** A girder from one point to another, `deep` across its web towards `over` and `wide` across its flanges. */
export function girder(parent: THREE.Object3D, m: THREE.Material, from: Vec3, to: Vec3, deep: number, wide: number, over: Vec3): void {
  const a = new THREE.Vector3(...from), along = new THREE.Vector3(...to).sub(a), length = along.length(), x = along.clone().normalize();
  const y = new THREE.Vector3(...over).cross(x).normalize(), z = x.clone().cross(y);
  const turn = new THREE.Matrix4().makeBasis(x, y, z), mid = a.addScaledVector(along, 0.5);
  for (const [w, h, at] of [[wide, FLANGE, (deep - FLANGE) / 2], [wide, FLANGE, (FLANGE - deep) / 2], [WEB, deep - 2 * FLANGE, 0]]) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(length, w, h), m);
    o.quaternion.setFromRotationMatrix(turn);
    o.position.copy(mid).addScaledVector(z, at);
    o.castShadow = true;
    parent.add(o);
  }
}

/** Plate and four bolts that hold a post to the floor. */
export function footPlate(parent: THREE.Object3D, m: THREE.Material, long: number, wide: number, x: number, y: number, yaw = 0): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  block(parent, [long, wide, 0.02], m, x, y, 0, yaw);
  for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const u = i * (long / 2 - 0.035), v = j * (wide / 2 - 0.035);
    drum(parent, 0.014, 0.02, PAINT.steel(), x + c * u - s * v, y + s * u + c * v, 0.02, 0.014, 6);
  }
}
