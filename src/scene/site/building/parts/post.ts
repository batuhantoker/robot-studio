/** Posts: a tube with its edges taken off, so that they catch the light, on a plate bolted to the floor. */
import * as THREE from 'three';
import { PAINT } from '../../paints';
import { block, drum } from '../../shapes';

/** An upright tube with the middle of its underside at (x, y, z). */
export function tube(parent: THREE.Object3D, [l, w, h]: readonly [number, number, number], m: THREE.Material, x = 0, y = 0, z = 0, edge = 0.005): THREE.Mesh {
  const [a, b] = [l / 2, w / 2], [c, d] = [a - edge, b - edge];
  const shape = new THREE.Shape([[a, -d], [a, d], [c, b], [-c, b], [-a, d], [-a, -d], [-c, -b], [c, -b]].map(([u, v]) => new THREE.Vector2(u, v)));
  const o = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}

/** Its plate on the floor, with a bolt at each of `bolts`. */
export function plate(parent: THREE.Object3D, size: readonly [number, number, number], bolts: readonly (readonly [number, number])[], m: THREE.Material): void {
  block(parent, size, m);
  for (const [x, y] of bolts) {
    drum(parent, 0.012, 0.002, PAINT.steel(), x, y, size[2], 0.012, 12);
    drum(parent, 0.0085, 0.009, PAINT.steel(), x, y, size[2], 0.0085, 6);
  }
}
