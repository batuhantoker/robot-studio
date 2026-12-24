/** Exact lowest points of an assembly's visible solids, for grounding and floor contact. */
import * as THREE from 'three';
import { partOf } from './part';

/** A visible solid mesh with a cheap lower bound on its world z. */
export interface Solid {
  mesh: THREE.Mesh;
  bound: number;
  /** Part of a robot that rides on another one, which never stands on the floor itself. */
  carried: boolean;
}

const box = new THREE.Box3();
const corner = new THREE.Vector3();

/** Visible solid meshes, lowest bound first; kinematic helpers are not solid, nor instanced meshes, whose template sits at the origin. */
export function solids(root: THREE.Object3D): Solid[] {
  const out: Solid[] = [];
  const add = (o: THREE.Object3D, carried: boolean) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || partOf(mesh)?.layer === 'kinematic') return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.copy(mesh.geometry.boundingBox!);
    // An empty mesh has no bound, and one without would upset the order.
    if (box.isEmpty()) return;
    let bound = Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      bound = Math.min(bound, corner.applyMatrix4(mesh.matrixWorld).z);
    }
    out.push({ mesh, bound, carried });
  };
  const visit = (o: THREE.Object3D, above: boolean) => {
    if (!o.visible) return;
    const carried = above || !!o.userData.carried;
    add(o, carried);
    for (const c of o.children) visit(c, carried);
  };
  visit(root, false);
  return out.sort((a, b) => a.bound - b.bound);
}

export const standing = (list: Solid[]): Solid[] => list.filter((s) => !s.carried);

/** Bounds of what is drawn. Box3.setFromObject also counts hidden inertia boxes, which can sit far outside the robot. */
export function solidBox(root: THREE.Object3D, into = new THREE.Box3()): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  const part = new THREE.Box3();
  const list = solids(root);
  for (const { mesh } of list) into.union(part.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld));
  return list.length ? into : into.expandByObject(root);
}

/** Raw vertex positions: x of vertex i at `array[offset + i * stride]`. */
export function vertexArray(mesh: THREE.Mesh): { array: ArrayLike<number>; stride: number; offset: number; count: number } {
  const p = mesh.geometry.attributes.position as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  return 'isInterleavedBufferAttribute' in p && p.isInterleavedBufferAttribute
    ? { array: p.data.array, stride: p.data.stride, offset: p.offset, count: p.count }
    : { array: p.array, stride: p.itemSize, offset: 0, count: p.count };
}

/** Vertices to a run. Neighbours on a part mostly follow each other in its buffer, so few runs come near its lowest point. */
const RUN = 128;
/** Scanned whole below this, which also covers the parts that re-form as the robot moves: their runs would go stale. */
const SMALL = 1024;
const runs = new WeakMap<THREE.BufferGeometry, Float64Array>();

/** Centre and half-size of the box round each run of a mesh's vertices, worked out once. */
function runBoxes(mesh: THREE.Mesh): Float64Array {
  let boxes = runs.get(mesh.geometry);
  if (boxes) return boxes;
  const { array: a, stride, offset, count } = vertexArray(mesh);
  boxes = new Float64Array(6 * Math.ceil(count / RUN));
  for (let r = 0; r < boxes.length / 6; r++) {
    for (let j = 0; j < 3; j++) {
      let lo = Infinity, hi = -Infinity;
      for (let i = r * RUN; i < Math.min(count, (r + 1) * RUN); i++) {
        const v = a[offset + i * stride + j];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      boxes[6 * r + j] = (hi + lo) / 2;
      boxes[6 * r + 3 + j] = (hi - lo) / 2;
    }
  }
  runs.set(mesh.geometry, boxes);
  return boxes;
}

/** Exact lowest world z of a mesh's vertices, or `min` when none is below it. */
export function meshLowest(mesh: THREE.Mesh, min = Infinity): number {
  const { array: a, stride, offset, count } = vertexArray(mesh);
  const e = mesh.matrixWorld.elements;
  const scan = (from: number, to: number) => {
    for (let i = from, k = offset + from * stride; i < to; i++, k += stride) {
      const z = e[2] * a[k] + e[6] * a[k + 1] + e[10] * a[k + 2] + e[14];
      if (z < min) min = z;
    }
  };
  if (count < SMALL) {
    scan(0, count);
    return min;
  }
  const b = runBoxes(mesh), n = b.length;
  const reach = (k: number) => e[2] * b[k] + e[6] * b[k + 1] + e[10] * b[k + 2] + e[14] - Math.abs(e[2]) * b[k + 3] - Math.abs(e[6]) * b[k + 4] - Math.abs(e[10]) * b[k + 5];
  const open = (k: number) => scan((k / 6) * RUN, Math.min(count, (k / 6 + 1) * RUN));
  let first = 0, low = Infinity;
  for (let k = 0; k < n; k += 6) {
    const z = reach(k);
    if (z < low) [low, first] = [z, k];
  }
  // The run that reaches lowest goes first: it rules out nearly all the others.
  if (low < min) open(first);
  for (let k = 0; k < n; k += 6) if (k !== first && reach(k) < min) open(k);
  return min;
}

/** Exact lowest world z. Box corners of rotated meshes reach well below the surface, so they only prune. */
export function lowestZ(list: Solid[]): number {
  let min = Infinity;
  for (const s of list) {
    if (s.bound >= min) break;
    min = meshLowest(s.mesh, min);
  }
  return min;
}

/** Lowest solid point of an assembly as currently posed (world matrices refreshed first). */
export function lowestSolidZ(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  return lowestZ(solids(root));
}
