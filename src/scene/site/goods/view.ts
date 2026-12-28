/** The goods on a site, each where it is now. */
import * as THREE from 'three';
import type { Good } from '../../../core/site/goods';
import type { Plant } from '../../../core/site/run/plant';
import type { Pose } from '../../../core/site/types';
import { release } from '../shapes';
import { drawGood, lookOf } from './draw';
import { fade } from './fade';

/** Stand an object at a pose; a tilt lifts its front, a roll its left side. */
export function stand(o: THREE.Object3D, { x, y, z, yaw, tilt = 0, roll = 0 }: Pose): void {
  o.position.set(x, y, z);
  o.rotation.set(roll, -tilt, yaw, 'ZYX');
}

/** How an object stands in `frame`, wherever it rides. */
export function poseOf(o: THREE.Object3D, frame: THREE.Object3D): Pose {
  o.updateWorldMatrix(true, false);
  frame.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  frame.matrixWorld.clone().invert().multiply(o.matrixWorld).decompose(p, q, new THREE.Vector3());
  const { x: roll, y, z: yaw } = new THREE.Euler().setFromQuaternion(q, 'ZYX');
  return { x: p.x, y: p.y, z: p.z, yaw, tilt: -y, roll };
}

export class GoodsView {
  readonly group = new THREE.Group();
  private readonly shown = new Map<string, { look: string; object: THREE.Object3D }>();

  /** What shows a good. */
  of(good: Good): THREE.Object3D | undefined {
    return this.shown.get(good.id)?.object;
  }

  lay(object: THREE.Object3D, at: Pose): void {
    if (object.parent !== this.group) this.group.add(object);
    stand(object, at);
  }

  pose(plant: Plant): void {
    for (const [id, { object }] of this.shown) if (!plant.goods.has(id)) this.remove(id, object);
    for (const good of plant.goods.values()) {
      const look = lookOf(good), was = this.shown.get(good.id), rides = was?.object.parent && was.object.parent !== this.group;
      // It rides on the tool that has it, unless that is at work here.
      if (good.by && (rides || !plant.team.holds(good))) continue;
      if (was && was.look !== look) this.remove(good.id, was.object);
      let object = this.shown.get(good.id)?.object;
      if (!object) {
        object = drawGood(good);
        this.shown.set(good.id, { look, object });
      }
      fade(object, good.fade);
      this.lay(object, plant.poseOf(good));
    }
  }

  private remove(id: string, object: THREE.Object3D): void {
    release(object);
    this.shown.delete(id);
  }
}
