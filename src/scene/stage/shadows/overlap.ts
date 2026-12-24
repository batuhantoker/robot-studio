/** The corners of what two convex solids share, each given by its own eight corners: a piece of the view, and the box round a stage. */
import * as THREE from 'three';

/** Numbered by bits, x + 2y + 4z, along any three directions. */
export type Eight = readonly THREE.Vector3[];

const FACES = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];

export const cornersOf = ({ min, max }: THREE.Box3): Eight =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z));

/** The planes a solid lies in front of. */
function planesOf(solid: Eight): THREE.Plane[] {
  const middle = solid.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(solid.length);
  return FACES.map(([a, b, c]) => {
    const plane = new THREE.Plane().setFromCoplanarPoints(solid[a], solid[b], solid[c]);
    return plane.distanceToPoint(middle) < 0 ? plane.negate() : plane;
  });
}

/** What is left of a flat outline in front of a plane. */
function cut(outline: THREE.Vector3[], plane: THREE.Plane): THREE.Vector3[] {
  const left: THREE.Vector3[] = [];
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length], a = plane.distanceToPoint(p), b = plane.distanceToPoint(q);
    if (a >= 0) left.push(p);
    if (a >= 0 !== b >= 0) left.push(new THREE.Vector3().lerpVectors(p, q, a / (a - b)));
  });
  return left;
}

/** No points when the two don't meet. */
export function shared(a: Eight, b: Eight): THREE.Vector3[] {
  const [front, back] = [planesOf(a), planesOf(b)];
  const pieces = (solid: Eight, planes: THREE.Plane[]) => FACES.flatMap((face) => planes.reduce(cut, face.map((i) => solid[i])));
  return [...pieces(a, back), ...pieces(b, front)];
}
