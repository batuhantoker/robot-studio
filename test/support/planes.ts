/** A convex hull as its sides, to tell how far a point is from being inside. */
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';

/** Normal and offset of each side of a hull. */
export const planesOf = (p: ArrayLike<number>) => {
  const corners = Array.from({ length: p.length / 3 }, (_, i) => new THREE.Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]));
  return Float64Array.from(new ConvexHull().setFromPoints(corners).faces.flatMap(({ normal: { x, y, z }, constant }) => [x, y, z, constant]));
};
