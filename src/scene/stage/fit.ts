/** How far back a camera has to stand for a box to fit into what is left uncovered of its view. */
import * as THREE from 'three';

/** Room left around the fitted box, as a share of the view. */
const MARGIN = 0.88;

/** Where a robot is seen from, as a direction from it. */
export const SIDE: Readonly<THREE.Vector3> = new THREE.Vector3(0.62, -0.68, 0.42).normalize();

/** Nearest distance from `center` along `dir` with every corner of `box` in view; `room` is the uncovered share of the width and height. */
export function fitDistance(box: THREE.Box3, center: THREE.Vector3, dir: THREE.Vector3, camera: THREE.PerspectiveCamera, room: { x: number; y: number }): number {
  const right = new THREE.Vector3().crossVectors(camera.up, dir).normalize();
  const upward = new THREE.Vector3().crossVectors(dir, right);
  const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * MARGIN, tanX = tanY * camera.aspect;
  const r = new THREE.Vector3();
  let d = 0;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    r.set(x, y, z).sub(center);
    const near = r.dot(dir);
    d = Math.max(d, near + Math.abs(r.dot(right)) / (tanX * room.x), near + Math.abs(r.dot(upward)) / (tanY * room.y));
  }
  return d;
}
