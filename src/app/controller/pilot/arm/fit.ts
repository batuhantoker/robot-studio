/** How a loose part comes to lie in the tool that takes it: jaws and fingers push it square and central, cups and poles draw its top flat against them. */
import * as THREE from 'three';
import type { GripControl } from '../../../../cad/parts/effectors/types';
import type { ToolGeometry } from '../../../../core/task/types';
import { jawAxes } from './straddle';

export interface Fit {
  /** Opening at which the tool holds the part (m). */
  gap: number;
  /** Lay the part, while it is `held`, as jaws this far open have pushed it. Pairs of fingers each stop at its width. */
  pushed(gap: number, held: boolean): void;
}

const { clamp } = THREE.MathUtils;

/** What a part measures along its own axes. */
export function ownBox(o: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3(), piece = new THREE.Box3(), m = new THREE.Matrix4();
  o.updateWorldMatrix(true, true);
  const toOwn = o.matrixWorld.clone().invert();
  o.traverse((n) => {
    const { isMesh, geometry, matrixWorld } = n as THREE.Mesh;
    if (!isMesh) return;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    box.union(piece.copy(geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(toOwn, matrixWorld)));
  });
  return box;
}

/** `part` already rides in the frame `tool` is given in, with the jaws `open` far; null for a tool that holds it as it lies. */
export function fitPart(part: THREE.Object3D, grip: GripControl, tool: ToolGeometry, open: number): Fit | null {
  const { takes, min, max } = grip;
  if (!takes) return null;
  const down = new THREE.Vector3(...tool.approach).normalize(), top = takes === 'top', axes = top ? [down] : jawAxes(grip, tool);
  const box = ownBox(part), half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5), middle = box.getCenter(new THREE.Vector3());
  const q0 = part.quaternion.clone(), at = middle.clone().applyQuaternion(q0).add(part.position);
  const faces = (q: THREE.Quaternion) => [0, 1, 2].map((k) => new THREE.Vector3().setComponent(k, 1).applyQuaternion(q));
  /** Half of what the part measures along an axis when it is turned by `q`. */
  const extent = (axis: THREE.Vector3, q: THREE.Quaternion) => faces(q).reduce((sum, f, k) => sum + Math.abs(f.dot(axis)) * half.getComponent(k), 0);
  const nearest = faces(q0).reduce((best, f) => (Math.abs(f.dot(axes[0])) > Math.abs(best.dot(axes[0])) ? f : best));
  const q1 = new THREE.Quaternion().setFromUnitVectors(nearest.multiplyScalar(Math.sign(nearest.dot(axes[0]))), axes[0]).multiply(q0);
  const pushes = axes.map((axis) => {
    const off = at.dot(axis) - tool.beyond * down.dot(axis), size = extent(axis, q1), width = top ? min : clamp(2 * size, min, max);
    // Jaws meet a part that lies askew or off the middle before they are down to its width.
    const meets = top ? open : Math.min(open, 2 * (Math.abs(off) + extent(axis, q0)));
    const share = (now: number) => (meets - width > 1e-9 ? clamp((meets - now) / (meets - width), 0, 1) : 1);
    return { by: axis.clone().multiplyScalar((top ? size : 0) - off), width, share };
  });
  return {
    gap: Math.min(...pushes.map((p) => p.width)),
    pushed(now, held) {
      if (takes === 'around') grip.set(Math.max(now, pushes[0].width), Math.max(now, pushes[1].width));
      if (!held) return;
      part.quaternion.slerpQuaternions(q0, q1, pushes[0].share(now));
      part.position.copy(middle).applyQuaternion(part.quaternion).negate().add(at);
      for (const p of pushes) part.position.addScaledVector(p.by, p.share(now));
    },
  };
}
