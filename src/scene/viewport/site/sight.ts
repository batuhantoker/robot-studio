/** What a camera has before it: the first thing along a ray, and how near the nearest of all is. */
import * as THREE from 'three';
import { into } from '../../../core/site/frames';
import type { Solid } from '../../../core/site/kind';

/** From a point to a solid (m), 0 inside it. */
function gapTo({ at, size: [l, w, h] }: Solid, p: THREE.Vector3): number {
  const q = into(at, { x: p.x, y: p.y, yaw: 0 }), out = (d: number, half: number) => Math.max(Math.abs(d) - half, 0);
  return Math.hypot(out(q.x, l / 2), out(q.y, w / 2), out(p.z - at.z - h / 2, h / 2));
}

export const gapToSolids = (solids: readonly Solid[], p: THREE.Vector3): number => solids.reduce((gap, s) => Math.min(gap, gapTo(s, p)), Infinity);

const eachMesh = (root: THREE.Object3D, fn: (mesh: THREE.Mesh) => void): void => root.traverseVisible((o) => void (o instanceof THREE.Mesh && fn(o)));

const local = new THREE.Vector3(), scale = new THREE.Vector3(), back = new THREE.Matrix4();

/** From a point to the boxes round a model's meshes (m), both in the scene's frame. */
export function gapToModel(root: THREE.Object3D, p: THREE.Vector3): number {
  let gap = Infinity;
  eachMesh(root, ({ geometry, matrixWorld }) => {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const d = geometry.boundingBox!.distanceToPoint(local.copy(p).applyMatrix4(back.copy(matrixWorld).invert()));
    gap = Math.min(gap, d * scale.setFromMatrixScale(matrixWorld).x);
  });
  return gap;
}

/** Where a ray first meets something that is drawn; rays by themselves also stop at what is hidden. */
export function firstSeen(ray: THREE.Raycaster, roots: readonly THREE.Object3D[]): THREE.Vector3 | null {
  const hits: THREE.Intersection[] = [];
  for (const root of roots) eachMesh(root, (mesh) => mesh.raycast(ray, hits));
  return hits.length ? hits.reduce((a, b) => (b.distance < a.distance ? b : a)).point : null;
}
