/** What a casting stays clear of beside a joint with hardware of its own. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { hullOf } from '../../common/hull';
import { inset } from '../../parts/castings/field/combine';
import type { Field } from '../../parts/castings/field/primitives';
import type { JointModule } from '../../parts/types';

/** The solid a hull marker stands for, at the zero pose. */
function markerField(o: THREE.Object3D, origin: Vec3): Field {
  const inverse = new THREE.Matrix4().makeTranslation(...origin).multiply(o.matrixWorld).invert();
  const { shape, size } = hullOf(o)!;
  const p = new THREE.Vector3();
  return (x, y, z) => {
    p.set(x, y, z).applyMatrix4(inverse);
    if (shape === 'sphere') return p.length() - size[0];
    if (shape === 'box') {
      const qx = Math.abs(p.x) - size[0], qy = Math.abs(p.y) - size[1], qz = Math.abs(p.z) - size[2];
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
    }
    const qr = Math.hypot(p.x, p.y) - size[0], qz = Math.abs(p.z) - size[1];
    return Math.hypot(Math.max(qr, 0), Math.max(qz, 0)) + Math.min(Math.max(qr, qz), 0);
  };
}

/** Hardware a neighbouring casting has to stay clear of, from a non-revolute joint's own hull. */
export function moduleClearance(m: JointModule, origin: Vec3, gap: number): Field[] {
  const out: Field[] = [];
  for (const stage of m.stages) {
    stage.updateWorldMatrix(true, true);
    stage.traverse((o) => void (hullOf(o) && out.push(inset(markerField(o, origin), -gap))));
  }
  return out;
}
