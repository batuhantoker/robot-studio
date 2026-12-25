/** The steel stand an arm is bolted to when it works higher than the floor. */
import * as THREE from 'three';
import type { Assembly } from '../../cad/assembly/types';
import { solids, vertexArray } from '../../cad/common/lowest';
import { type Foot, STAND } from '../../core/site/robots/stand';
import { plate, tube } from '../site/building/parts/post';
import { PAINT } from '../site/paints';
import { merged, profile, release } from '../site/shapes';

/** What is this near to the bottom of an arm is its foot; narrower or wider than this no stand is (m). */
const LOW = 0.06, LEAST = 0.16, MOST = 0.9;

const known = new WeakMap<THREE.Object3D, Foot>();

/** Where an arm is bolted on. */
export function boltedAt({ root, floorZ, stand = 0 }: Assembly): Foot {
  const was = known.get(root);
  if (was) return was;
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert(), box = new THREE.Box3(), v = new THREE.Vector3(), low = floorZ + stand + LOW;
  for (const { mesh } of solids(root)) {
    const to = back.clone().multiply(mesh.matrixWorld), { array: a, stride, offset, count } = vertexArray(mesh);
    if (new THREE.Box3().copy(mesh.geometry.boundingBox!).applyMatrix4(to).min.z > low) continue;
    for (let i = 0, k = offset; i < count; i++, k += stride) if (v.set(a[k], a[k + 1], a[k + 2]).applyMatrix4(to).z < low) box.expandByPoint(v);
  }
  const mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const foot = box.isEmpty() ? { x: 0, y: 0, wide: LEAST } : { x: mid.x, y: mid.y, wide: Math.min(Math.max(size.x, size.y, LEAST), MOST) };
  known.set(root, foot);
  return foot;
}

/** From the floor up to the arm's foot. */
function drawn(wide: number, high: number): THREE.Group {
  const group = new THREE.Group(), steel = PAINT.trim(), { thick } = STAND, floor = wide + 2 * STAND.floor, top = wide + 2 * STAND.top, post = STAND.post * wide, bolt = floor / 2 - 0.045;
  plate(group, [floor, floor, thick], [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * bolt, y * bolt]), steel);
  tube(group, [post, post, Math.max(high - 2 * thick, 0.01)], steel, 0, 0, thick, 0.012);
  tube(group, [top, top, thick], steel, 0, 0, high - thick, 0.012);
  // Ribs from the plate up to the post, as far as there is room.
  const rib = Math.min(STAND.floor + (wide - post) / 2 - 0.03, high - 3 * thick);
  for (let i = 0; rib > 0.02 && i < 4; i++) {
    const turn = new THREE.Group();
    turn.rotation.z = (i * Math.PI) / 2;
    profile(turn, [[post / 2, thick], [post / 2 + rib, thick], [post / 2, thick + 1.4 * rib]].map(([x, z]) => [x, Math.min(z, high - thick)] as const), 0.012, steel);
    group.add(turn);
  }
  return merged(group);
}

export class Stand {
  readonly group = new THREE.Group();
  private high = 0;
  private on: THREE.Object3D | null = null;

  /** Under this arm, if it stands on one. */
  fit(assembly: Assembly): void {
    const { root, stand = 0, floorZ } = assembly;
    if (root === this.on && stand === this.high) return;
    [this.on, this.high] = [root, stand];
    for (const o of [...this.group.children]) release(o);
    if (!stand) return;
    const { x, y, wide } = boltedAt(assembly);
    this.group.add(drawn(wide, stand));
    this.group.position.set(x, y, floorZ);
  }
}
