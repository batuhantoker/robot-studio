/** Between the canvas and the stage's own frame, whose floor is z = 0. */
import * as THREE from 'three';
import type { Vec3 } from '../../core/math/linear/vec';
import type { Stage } from '../stage/renderer';

export class Aim {
  private readonly caster = new THREE.Raycaster();

  /** `frame` is an object that has the stage's frame. */
  constructor(private readonly stage: Pick<Stage, 'renderer' | 'camera'>, private readonly frame: THREE.Object3D) {}

  /** The ray through a client pixel. */
  ray(x: number, y: number): { from: Vec3; dir: Vec3 } {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    this.caster.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.stage.camera);
    const { origin, direction } = this.caster.ray;
    this.frame.updateWorldMatrix(true, false);
    const to = this.frame.worldToLocal(origin.clone().add(direction)), from = this.frame.worldToLocal(origin.clone());
    return { from: from.toArray(), dir: to.sub(from).toArray() };
  }

  /** The client pixel a point of the stage is drawn at; null for one behind the camera. */
  pixel(p: Vec3): { x: number; y: number } | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    this.frame.updateWorldMatrix(true, false);
    const n = this.frame.localToWorld(new THREE.Vector3(...p)).project(this.stage.camera);
    return n.z > 1 ? null : { x: r.left + ((n.x + 1) / 2) * r.width, y: r.top + ((1 - n.y) / 2) * r.height };
  }
}
