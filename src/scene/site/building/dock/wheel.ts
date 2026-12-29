/** The wheels of a lorry whose floor is as low as that of a hall. */
import * as THREE from 'three';
import { sheet } from '../../machines/cnc/plates';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';

/** What a wheel at the side of a lorry is seen of, in the arch that is cut out of its skirt. */
export function wheelAt(g: THREE.Object3D, x: number, y: number, r: number): void {
  const s = Math.sign(y), arch = new THREE.Shape(), a = r + 0.1;
  arch.moveTo(x - a, 0).absarc(x, r, a, Math.PI, 0, true).lineTo(x + a, 0).lineTo(x - a, 0);
  sheet(g, 'y', arch, s > 0 ? [y, y + 0.004] : [y - 0.004, y], PAINT.rubber(), 0, 12);
  bar(g, r, PAINT.rubber(), [x, y, r], [x, y + s * 0.02, r], 32);
  bar(g, r * 0.58, PAINT.alu(), [x, y, r], [x, y + s * 0.026, r], 24);
  bar(g, r * 0.2, PAINT.steel(), [x, y, r], [x, y + s * 0.04, r], 16);
}
