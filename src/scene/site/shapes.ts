/** Shapes in metres that stand on a height, and merging of what never moves into one mesh per material. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isShared } from './paints';

const shade = <T extends THREE.Mesh>(m: T): T => {
  m.castShadow = m.receiveShadow = true;
  return m;
};

/** A box with the middle of its underside at (x, y, z). */
export function block(parent: THREE.Object3D, [l, w, h]: readonly [number, number, number], m: THREE.Material, x = 0, y = 0, z = 0, yaw = 0): THREE.Mesh {
  const o = shade(new THREE.Mesh(new THREE.BoxGeometry(l, w, h), m));
  o.position.set(x, y, z + h / 2);
  o.rotation.z = yaw;
  parent.add(o);
  return o;
}

/** An upright drum with the middle of its underside at (x, y, z); `top` is its upper radius. */
export function drum(parent: THREE.Object3D, r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, top = r, sides = 24): THREE.Mesh {
  const o = shade(new THREE.Mesh(new THREE.CylinderGeometry(top, r, h, sides).rotateX(Math.PI / 2), m));
  o.position.set(x, y, z + h / 2);
  parent.add(o);
  return o;
}

/** A round bar from one point to another. */
export function bar(parent: THREE.Object3D, r: number, m: THREE.Material, from: readonly [number, number, number], to: readonly [number, number, number], sides = 16): THREE.Mesh {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), along = b.clone().sub(a);
  const o = shade(new THREE.Mesh(new THREE.CylinderGeometry(r, r, along.length(), sides), m));
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  parent.add(o);
  return o;
}

/** A flat outline in (x, z) drawn out to `width` along y, its middle on y = 0: side plates, hoods and covers. */
export function profile(parent: THREE.Object3D, outline: readonly (readonly [number, number])[], width: number, m: THREE.Material, y = 0): THREE.Mesh {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).rotateX(Math.PI / 2);
  const o = shade(new THREE.Mesh(g, m));
  o.position.y = y + width / 2;
  parent.add(o);
  return o;
}

/** Left as it is by `merged`, for parts that `pose` stands elsewhere. */
export const moving = <T extends THREE.Object3D>(o: T): T => ((o.userData.moving = true), o);

/** Merge what doesn't move into one mesh per material: a stage has hundreds of these, and each mesh costs a draw. */
export function merged(root: THREE.Group): THREE.Group {
  const still = new Map<string, THREE.Mesh[]>();
  const visit = (o: THREE.Object3D) => {
    if (o.userData.moving) return;
    const mesh = o as THREE.Mesh, alone = mesh.isMesh && !Array.isArray(mesh.material) && !(o as THREE.InstancedMesh).isInstancedMesh;
    if (alone) {
      const key = `${(mesh.material as THREE.Material).uuid} ${o.castShadow} ${o.receiveShadow} ${o.renderOrder}`;
      still.set(key, [...(still.get(key) ?? []), mesh]);
    }
    o.children.forEach(visit);
  };
  visit(root);
  root.updateMatrixWorld(true);
  const home = root.matrixWorld.clone().invert();
  for (const meshes of still.values()) {
    if (meshes.length < 2 || meshes.some((m) => m.children.length)) continue;
    const parts = meshes.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      return g.applyMatrix4(home.clone().multiply(m.matrixWorld));
    });
    const [first] = meshes, one = new THREE.Mesh(mergeGeometries(parts), first.material);
    [one.castShadow, one.receiveShadow, one.renderOrder] = [first.castShadow, first.receiveShadow, first.renderOrder];
    for (const m of meshes) {
      m.geometry.dispose();
      m.removeFromParent();
    }
    parts.forEach((g) => g.dispose());
    root.add(one);
  }
  return root;
}

/** Take a drawing away and free what only it has used. */
export function release(root: THREE.Object3D): void {
  root.removeFromParent();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    // Where its copies stand is its own, also when their shape is shared.
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    if (!mesh.geometry || o.userData.shared) return;
    mesh.geometry.dispose();
    for (const m of [mesh.material].flat()) if (m && !isShared(m)) m.dispose();
  });
}
