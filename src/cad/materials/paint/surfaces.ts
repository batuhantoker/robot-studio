/** The surfaces of a shape as its CAD had them. They end at creases: triangles joined across a soft edge are one. */
import * as THREE from 'three';
import { slotsFor, spotsOf } from '../../common/spots';

const SOFT = Math.cos(Math.PI / 6);
/** Corners in the same cell of this grid are one (cells per m). */
const GRID = 1e5;

export interface Surfaces {
  /** Which one each triangle is of, by the number of a triangle of it. */
  of: Int32Array;
  boxes: Map<number, THREE.Box3>;
}

const p = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

/** `at` has the corners of loose triangles; the boxes are round them after `matrix`. */
export function surfacesOf(at: ArrayLike<number>, matrix: THREE.Matrix4): Surfaces {
  const count = at.length / 9, spots = spotsOf(at, GRID), normals = new Float32Array(3 * count), of = Int32Array.from({ length: count }, (_, t) => t), boxes = new Map<number, THREE.Box3>();
  const mask = slotsFor(3 * count) - 1, slots = new Int32Array(mask + 1), ends = new Int32Array(6 * count), firsts = new Int32Array(3 * count);
  let edges = 0;
  const find = (t: number): number => {
    while (of[t] !== t) t = of[t] = of[of[t]];
    return t;
  };
  for (let t = 0; t < count; t++) {
    p.fromArray(at, 9 * t);
    b.fromArray(at, 9 * t + 3).sub(p).cross(c.fromArray(at, 9 * t + 6).sub(p)).normalize().toArray(normals, 3 * t);
    for (let k = 0; k < 3; k++) {
      const one = spots[3 * t + k], other = spots[3 * t + ((k + 1) % 3)], from = Math.min(one, other), to = Math.max(one, other);
      let s = (Math.imul(from, 73856093) ^ Math.imul(to, 19349663)) & mask;
      while (slots[s] && (ends[2 * slots[s] - 2] !== from || ends[2 * slots[s] - 1] !== to)) s = (s + 1) & mask;
      if (!slots[s]) {
        [ends[2 * edges], ends[2 * edges + 1], firsts[edges]] = [from, to, t];
        slots[s] = ++edges;
        continue;
      }
      const first = firsts[slots[s] - 1], turn = normals[3 * t] * normals[3 * first] + normals[3 * t + 1] * normals[3 * first + 1] + normals[3 * t + 2] * normals[3 * first + 2];
      if (turn >= SOFT) of[find(t)] = find(first);
    }
  }
  for (let t = 0; t < count; t++) {
    const one = (of[t] = find(t)), box = boxes.get(one) ?? new THREE.Box3();
    for (let k = 0; k < 3; k++) box.expandByPoint(p.fromArray(at, 9 * t + 3 * k).applyMatrix4(matrix));
    boxes.set(one, box);
  }
  return { of, boxes };
}
