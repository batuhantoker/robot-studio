/** The goods on a site, each where it is now. */
import * as THREE from 'three';
import type { Plant } from '../../../core/site/run/plant';
import type { Pose } from '../../../core/site/types';
import { release } from '../shapes';
import { drawGood, lookOf } from './draw';

/** Stand an object at a pose; a tilt lifts its front, a roll its left side. */
export function stand(o: THREE.Object3D, { x, y, z, yaw, tilt = 0, roll = 0 }: Pose): void {
  o.position.set(x, y, z);
  o.rotation.set(roll, -tilt, yaw, 'ZYX');
}

export class GoodsView {
  readonly group = new THREE.Group();
  private readonly shown = new Map<string, { look: string; object: THREE.Object3D }>();

  pose(plant: Plant): void {
    for (const [id, { object }] of this.shown) if (!plant.goods.has(id)) this.remove(id, object);
    for (const good of plant.goods.values()) {
      const look = lookOf(good), was = this.shown.get(good.id);
      if (was && was.look !== look) this.remove(good.id, was.object);
      let object = this.shown.get(good.id)?.object;
      if (!object) {
        object = drawGood(good);
        this.group.add(object);
        this.shown.set(good.id, { look, object });
      }
      stand(object, plant.poseOf(good));
    }
  }

  private remove(id: string, object: THREE.Object3D): void {
    release(object);
    this.shown.delete(id);
  }
}
