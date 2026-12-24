/** A line on the floor round the item that is picked. */
import * as THREE from 'three';
import { into, out } from '../../../core/site/frames';
import type { Placed } from '../../../core/site/layout';
import { PALETTE } from '../../stage/palette';

const AIR = 0.06, WIDE = 0.02;

export class Outline {
  readonly group = new THREE.Group();
  private readonly sides = [0, 1, 2, 3].map(() => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false })));

  constructor() {
    this.group.add(...this.sides);
    this.group.visible = false;
  }

  show(placed: Placed | null): void {
    this.group.visible = !!placed?.solids.length;
    if (!placed || !this.group.visible) return;
    const box = new THREE.Box2(), { x, y, yaw } = placed.item.at;
    for (const { at, size: [l, w] } of placed.solids) {
      const own = into(placed.item.at, at);
      for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const p = out(own, { x: (i * l) / 2, y: (j * w) / 2, yaw: 0 });
        box.expandByPoint(new THREE.Vector2(p.x, p.y));
      }
    }
    box.expandByScalar(AIR);
    const size = box.getSize(new THREE.Vector2()), mid = box.getCenter(new THREE.Vector2());
    this.sides.forEach((s, i) => {
      const along = i < 2, sign = i % 2 ? 1 : -1;
      s.scale.set(along ? size.x + WIDE : WIDE, along ? WIDE : size.y, 1);
      s.position.set(mid.x + (along ? 0 : (sign * size.x) / 2), mid.y + (along ? (sign * size.y) / 2 : 0), 0.004);
    });
    this.group.position.set(x, y, 0);
    this.group.rotation.z = yaw;
  }
}
