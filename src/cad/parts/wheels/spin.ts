/** Mecanum wheels turned by how far each hub has rolled; the rollers take the slip along their own axis. */
import * as THREE from 'three';

interface Spun {
  g: THREE.Object3D;
  r: number;
  hand: number;
  last: THREE.Vector3 | null;
  angle: number;
}

/** Call after every pose: each wheel tagged `userData.spin` turns by its hub's travel since the last call. */
export function wheelSpinner(root: THREE.Object3D): () => void {
  const wheels: Spun[] = [];
  root.traverse((o) => o.userData.spin && wheels.push({ g: o, ...o.userData.spin, last: null, angle: 0 }));
  if (!wheels.length) return () => undefined;
  const at = new THREE.Vector3(), q = new THREE.Quaternion();
  return () => {
    for (const w of wheels) {
      const parent = w.g.parent;
      if (!parent) continue;
      parent.updateWorldMatrix(true, false);
      at.copy(w.g.position).applyMatrix4(parent.matrixWorld);
      if (w.last) {
        // The bottom roller's axis runs along (1, hand), so only travel across it turns the hub.
        const d = w.last.sub(at).negate().applyQuaternion(parent.getWorldQuaternion(q).invert());
        w.angle = (w.angle + (d.x - w.hand * d.y) / w.r) % (2 * Math.PI);
        w.g.rotation.y = w.angle;
      }
      w.last = (w.last ?? new THREE.Vector3()).copy(at);
    }
  };
}
