/** What a camera has before it: the first thing along a ray, how near the nearest of all is, and the side with the least in the way. */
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

/** Other sides to look from: round from the usual one, and further up (rad). What a half turn and a radian up cost, as shares of what is hidden. */
const ROUND = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8].map((i) => (i * Math.PI) / 8), UP = [0, 0.25, 0.5];
const TURNING = 0.15, RISING = 0.2;

/** The direction to look from, `far` from the middle of these points: the usual one, or one that much less stands in the way of. */
export function openSide(usual: Readonly<THREE.Vector3>, points: readonly THREE.Vector3[], far: number, hides: (eye: THREE.Vector3, p: THREE.Vector3) => boolean): THREE.Vector3 {
  const middle = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length), turn = Math.atan2(usual.y, usual.x), lift = Math.asin(usual.z);
  let best = new THREE.Vector3().copy(usual), least = Infinity;
  for (const up of UP) for (const round of ROUND) {
    const cost = (TURNING * Math.abs(round)) / Math.PI + RISING * up;
    if (cost >= least) continue;
    const flat = Math.cos(lift + up), dir = new THREE.Vector3().copy(usual);
    if (up || round) dir.set(flat * Math.cos(turn + round), flat * Math.sin(turn + round), Math.sin(lift + up));
    const eye = middle.clone().addScaledVector(dir, far), hidden = cost + points.filter((p) => hides(eye, p)).length / points.length;
    if (hidden < least) [best, least] = [dir, hidden];
  }
  return best;
}
