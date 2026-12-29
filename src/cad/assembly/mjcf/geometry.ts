/** three.js geometry for compiled MuJoCo geoms (meshes come from mesh_vert, never raw files). */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { type GeomInfo, type MeshBuffers, readMesh } from '../../../physics/extract/geoms';
import type { ModelHandle } from '../../../physics/model/handle';
import { GEOM, arrays } from '../../../physics/runtime/arrays';

/** The shapes of robots that are the same, for as long as one of them is there; by how much a surface may turn at an edge. */
const shared = new WeakMap<object, Map<number, THREE.BufferGeometry>>();

export function meshGeometry(mesh: MeshBuffers, crease = Math.PI / 6): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mesh.vertices, 3));
  g.setIndex(new THREE.BufferAttribute(mesh.faces, 1));
  // toCreasedNormals welds on a 1/100-unit grid, 1 cm in metres: weld in millimetres instead.
  return toCreasedNormals(g.scale(1000, 1000, 1000), crease).scale(0.001, 0.001, 0.001);
}

/** The drawn shape of one of a model's meshes, which nobody may change: other robots can have the same. */
export function shapeOf(h: ModelHandle, id: number, crease = Math.PI / 6): THREE.BufferGeometry {
  const mesh = h.shown?.meshes[id - arrays(h.model).nmesh];
  if (!mesh) return meshGeometry(readMesh(h, id), crease);
  const known = shared.get(mesh) ?? new Map<number, THREE.BufferGeometry>(), shape = known.get(crease) ?? meshGeometry(readMesh(h, id), crease);
  shared.set(mesh, known.set(crease, shape));
  return shape;
}

/** Primitive geoms; MuJoCo sizes are half-extents/radii, cylinders and capsules along local Z. */
export function primitiveGeometry(geom: GeomInfo): THREE.BufferGeometry | null {
  const [a, b, c] = geom.size;
  switch (geom.type) {
    case GEOM.sphere: return new THREE.SphereGeometry(a, 32, 20);
    case GEOM.ellipsoid: return new THREE.SphereGeometry(1, 32, 20).scale(a, b, c);
    case GEOM.box: return new THREE.BoxGeometry(2 * a, 2 * b, 2 * c);
    case GEOM.cylinder: return new THREE.CylinderGeometry(a, a, 2 * b, 32).rotateX(Math.PI / 2);
    case GEOM.capsule: return new THREE.CapsuleGeometry(a, 2 * b, 8, 24).rotateX(Math.PI / 2);
    default: return null;
  }
}
