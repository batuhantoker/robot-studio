/** The floor a robot takes up: a box round all of it that is low, turned as it stands. */
import * as THREE from 'three';
import { solids } from '../../../cad/common/lowest';
import { into } from '../../../core/site/frames';
import type { Solid } from '../../../core/site/kind';
import type { Spot } from '../../../core/site/types';

/** What is higher than this is out of the way of things beside it (m). */
const LOW = 0.5;

/** In its own frame, for a robot that is drawn at `drawn` on the stage, whose frame the object `stage` has. */
export function footOf(root: THREE.Object3D, stage: THREE.Object3D, drawn: Spot): Solid {
  for (const o of [root, stage]) o.updateWorldMatrix(true, true);
  const back = stage.matrixWorld.clone().invert(), box = new THREE.Box2();
  for (const { mesh } of solids(root)) {
    const { min, max } = mesh.geometry.boundingBox!, own = back.clone().multiply(mesh.matrixWorld);
    const corners = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(own));
    if (corners.every((c) => c.z > LOW)) continue;
    for (const c of corners) {
      const { x, y } = into(drawn, { x: c.x, y: c.y, yaw: 0 });
      box.expandByPoint(new THREE.Vector2(x, y));
    }
  }
  if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector2(), new THREE.Vector2(0.2, 0.2));
  const mid = box.getCenter(new THREE.Vector2()), size = box.getSize(new THREE.Vector2());
  return { part: 'robot', shape: 'box', at: { x: mid.x, y: mid.y, z: 0, yaw: 0 }, size: [size.x, size.y, LOW] };
}
