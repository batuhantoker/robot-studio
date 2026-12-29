/** What is drawn of a model: where the corners of its triangles and the ends of its lines are in the scene. */
import * as THREE from 'three';
import { partOf } from '@/cad/common/part';

const isShown = (o: THREE.Object3D | null): boolean => !o || (o.visible && isShown(o.parent));

/** `see` gets a vector that is used again. Three corners in a row are a triangle, two ends a line. */
export function eachCorner(root: THREE.Object3D, see: (at: THREE.Vector3, isLine: boolean) => void): void {
  const at = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.InstancedMesh, isLine = (o as unknown as THREE.LineSegments).isLineSegments;
    if (!(mesh.isMesh || isLine) || !isShown(o) || partOf(isLine ? o.parent! : o)?.layer === 'kinematic') return;
    const { index, attributes: { position, skinIndex } } = mesh.geometry, { skeleton } = o as unknown as { skeleton?: { boneTexture: THREE.DataTexture } };
    // The parts of a skin whose bones are a table, or the copies there are of a mesh.
    const table = (skeleton?.boneTexture.image.data ?? mesh.instanceMatrix?.array) as Float32Array | undefined, many = skeleton ? table!.length / 32 : mesh.count ?? 1;
    const frames = Array.from({ length: many }, (_, i) => (table ? new THREE.Matrix4().fromArray(table, 16 * i) : new THREE.Matrix4()));
    // All corners of a part that is hidden are at one place, so that there is nothing to see of it.
    const seen = frames.map((f) => f.elements.some(Boolean));
    frames.forEach((f) => f.premultiply(o.matrixWorld));
    const count = index?.count ?? position.count, corner = (i: number, frame: number) => seen[frame] && see(at.fromBufferAttribute(position, i).applyMatrix4(frames[frame]), isLine);
    for (let copy = 0; copy < (skeleton ? 1 : many); copy++) for (let k = 0; k < count; k++) {
      const i = index ? index.getX(k) : k;
      corner(i, skeleton ? skinIndex.getX(i) : copy);
    }
  });
}

export function cornersOf(root: THREE.Object3D): { faces: THREE.Vector3[]; lines: THREE.Vector3[] } {
  const faces: THREE.Vector3[] = [], lines: THREE.Vector3[] = [];
  eachCorner(root, (at, isLine) => (isLine ? lines : faces).push(at.clone()));
  return { faces, lines };
}
