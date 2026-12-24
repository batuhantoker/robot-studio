/** Pallet racking with cartons and totes on it, each kind of box one draw call. */
import * as THREE from 'three';
import { paint } from '../kit';

const Z = new THREE.Vector3(0, 0, 1);
const X = new THREE.Vector3(1, 0, 0);

/** Many boxes as one draw call. */
class Boxes {
  private readonly items: { m: THREE.Matrix4; c?: THREE.Color }[] = [];

  /** A box with its base centred on (x, y, z). */
  add(w: number, d: number, h: number, x: number, y: number, z: number, c?: THREE.Color, yaw = 0): void {
    this.matrix(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z + h / 2), new THREE.Quaternion().setFromAxisAngle(Z, yaw), new THREE.Vector3(w, d, h)), c);
  }

  matrix(m: THREE.Matrix4, c?: THREE.Color): void {
    this.items.push({ m, c });
  }

  build(material: THREE.Material): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, this.items.length);
    this.items.forEach(({ m, c }, i) => {
      mesh.setMatrixAt(i, m);
      if (c) mesh.setColorAt(i, c);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  }
}

/** A run of racking along +x from the origin, `bays` wide, front face at y = 0 and depth toward +y. */
export function racking(s: number, bays: number, rand: () => number): THREE.Group {
  const bay = 1.7 * s, depth = 0.55 * s, tall = 2.45 * s, post = 0.06 * s;
  const levels = [0, 0.8 * s, 1.6 * s];
  const posts = new Boxes(), beams = new Boxes(), braces = new Boxes(), pallets = new Boxes(), cartons = new Boxes(), totes = new Boxes();
  for (let i = 0; i <= bays; i++) {
    const x = i * bay;
    for (const y of [post / 2, depth - post / 2]) posts.add(post, post, tall, x, y, 0);
    const run = depth - post, rise = 0.44 * s, l = Math.hypot(run, rise);
    for (let k = 0; k < 5; k++) {
      const tilt = (k % 2 ? -1 : 1) * Math.atan2(rise, run);
      braces.matrix(new THREE.Matrix4().compose(
        new THREE.Vector3(x, depth / 2, 0.15 * s + (k + 0.5) * rise),
        new THREE.Quaternion().setFromAxisAngle(X, tilt),
        new THREE.Vector3(post * 0.35, l, post * 0.35)));
    }
  }
  for (let b = 0; b < bays; b++) {
    const cx = (b + 0.5) * bay;
    for (const z of [...levels.slice(1), tall]) {
      for (const y of [post * 0.6, depth - post * 0.6]) beams.add(bay - post, post * 0.6, 0.1 * s, cx, y, z - 0.1 * s);
    }
    for (const z of levels) {
      for (const side of [-1, 1]) {
        if (rand() < 0.12) continue;
        const px = cx + side * 0.41 * s, py = depth / 2;
        pallets.add(0.7 * s, 0.5 * s, 0.022 * s, px, py, z + 0.048 * s);
        for (const ry of [-0.21, 0, 0.21]) pallets.add(0.7 * s, 0.06 * s, 0.048 * s, px, py + ry * s, z);
        const top = z + 0.07 * s;
        if (rand() < 0.62) {
          const high = rand() < 0.5 ? 2 : 1;
          for (let k = 0; k < high; k++) {
            for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
              if (k === 1 && rand() < 0.3) continue;
              const tone = new THREE.Color().setHSL(0.08 + rand() * 0.02, 0.36 + rand() * 0.1, 0.52 + rand() * 0.1);
              cartons.add(0.32 * s, 0.22 * s, 0.24 * s, px + ox * 0.17 * s, py + oy * 0.12 * s, top + k * 0.245 * s, tone, (rand() - 0.5) * 0.05);
            }
          }
        } else {
          const tone = new THREE.Color(rand() < 0.5 ? '#2f6fd0' : '#59626e');
          for (let k = 0; k < 3; k++) totes.add(0.6 * s, 0.4 * s, 0.17 * s, px, py, top + k * 0.175 * s, tone);
        }
      }
    }
  }
  const blue = paint('#2c5aa0', 0.45, 0.35);
  const g = new THREE.Group();
  g.add(posts.build(blue), beams.build(paint('#e8742c', 0.45, 0.25)), braces.build(blue), pallets.build(paint('#b8895a', 0.8)),
    cartons.build(paint('#ffffff', 0.85)), totes.build(paint('#ffffff', 0.55)));
  return g;
}
