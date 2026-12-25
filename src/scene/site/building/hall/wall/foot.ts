/** What stays of walls and posts when they are cut away. */
import * as THREE from 'three';
import { block } from '../../../shapes';
import { SKIN } from '../made-of/skins';
import { FLANGE, WEB, footPlate } from '../made-of/steel';

/** How high it is (m). */
export const FOOT = 0.12;

/** A box that is sawn off at its top: in place of its upper face there is a dark one, for two close under each other would flicker from far away. */
export function sawn(parent: THREE.Object3D, size: readonly [number, number, number], m: THREE.Material, x: number, y: number, z: number, yaw: number): void {
  const o = block(parent, size, m, x, y, z, yaw), lid = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), SKIN.cut());
  // Only its four sides.
  o.geometry.setIndex([...o.geometry.index!.array].slice(0, 24));
  lid.position.set(x, y, z + size[2]);
  lid.rotation.z = yaw;
  parent.add(lid);
}

/** The lowest end of a girder that stands on its plate. */
export function stub(parent: THREE.Object3D, m: THREE.Material, [x, y]: readonly [number, number], deep: number, wide: number, yaw: number): void {
  for (const [l, w, off] of [[FLANGE, wide, (deep - FLANGE) / 2], [FLANGE, wide, (FLANGE - deep) / 2], [deep - 2 * FLANGE, WEB, 0]]) {
    sawn(parent, [l, w, FOOT - 0.02], m, x + off * Math.cos(yaw), y + off * Math.sin(yaw), 0.02, yaw);
  }
  footPlate(parent, m, deep + 0.05, wide + 0.08, x, y, yaw);
}
