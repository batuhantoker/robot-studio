/** The chain that carries a moving head's cables: up from where it is held, over in a bow, and down to the head. */
import * as THREE from 'three';
import { PAINT } from '../../paints';
import { fused } from '../cnc/fused';
import { slab } from '../cnc/plates';

const PITCH = 0.036;

export interface Chain {
  mesh: THREE.InstancedMesh;
  /** Hang it for an end at this height. */
  hang(z: number): void;
}

/** Its ends stand upright at `y`: one is held at `x` and `z`, the other moves up and down at `to`; `highest` is as high as that goes. */
export function chain(x: number, z: number, to: number, highest: number, y: number): Chain {
  const link = fused('chain link', (g) => {
    slab(g, [-PITCH * 0.48, PITCH * 0.48], [-0.036, -0.028], [-0.02, 0.02], PAINT.plastic(), 0.003);
    slab(g, [-PITCH * 0.48, PITCH * 0.48], [0.028, 0.036], [-0.02, 0.02], PAINT.plastic(), 0.003);
    slab(g, [-PITCH * 0.3, PITCH * 0.3], [-0.03, 0.03], [0.012, 0.018], PAINT.trim(), 0.002);
    slab(g, [-PITCH * 0.3, PITCH * 0.3], [-0.03, 0.03], [-0.018, -0.012], PAINT.trim(), 0.002);
    slab(g, [-PITCH * 0.5, PITCH * 0.5], [-0.02, 0.02], [-0.009, 0.009], PAINT.rubber(), 0);
  });
  const r = (to - x) / 2, long = highest - z + 0.03 + Math.PI * r + 0.03, n = Math.round(long / PITCH);
  const mesh = new THREE.InstancedMesh(link.geometry.clone(), link.material, n);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const at = new THREE.Matrix4(), turn = new THREE.Matrix4();
  let was = NaN;
  return {
    mesh,
    hang(end) {
      if (end === was) return;
      was = end;
      const top = (long - Math.PI * r + z + end) / 2, up = top - z;
      for (let i = 0; i < n; i++) {
        const s = ((i + 0.5) * long) / n, a = Math.min(Math.PI, Math.max(0, (s - up) / r));
        const px = x + r - r * Math.cos(a), pz = s < up ? z + s : a < Math.PI ? top + r * Math.sin(a) : top - (s - up - Math.PI * r);
        at.makeTranslation(px, y, pz).multiply(turn.makeRotationY(a - Math.PI / 2));
        mesh.setMatrixAt(i, at);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
