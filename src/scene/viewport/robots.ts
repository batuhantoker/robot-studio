/** Every robot on the stage, the active one included: where each one stands, and which is under a point of the canvas. */
import * as THREE from 'three';
import { moduleOf } from '../../cad/assembly/types';
import { type Transform, compose, quatToMat } from '../../core/math/linear/transform';
import type { Stage } from '../stage/renderer';
import type { ActiveRobot } from './active-robot';
import type { Bystanders } from './bystanders';
import type { World } from './world';

/** An object's own transform in its parent. */
const localOf = ({ position: p, quaternion: q }: THREE.Object3D): Transform => ({ R: quatToMat([q.w, q.x, q.y, q.z]), p: [p.x, p.y, p.z] });

/** Ink outlines are lines, which rays catch from a metre away; only solid meshes count. */
const solidHit = (ray: THREE.Raycaster, root: THREE.Object3D) =>
  ray.intersectObject(root, true).find((h) => (h.object as THREE.Mesh).isMesh && h.object.visible);

export class Robots {
  constructor(
    private readonly stage: Stage,
    private readonly world: World,
    private readonly active: ActiveRobot,
    private readonly others: Bystanders,
    private readonly activeKey: () => string,
  ) {}

  /**
   * Where a robot's own frame is on the stage as drawn, a drag and Pilot's drive included but not a clip's body
   * pose; the floor is z = 0. Null when it isn't drawn on the stage.
   */
  placeOf(key: string): Transform | null {
    const active = key === this.activeKey();
    const holder = this.robotRoot(key), root = active ? this.active.root : this.others.get(key)?.assembly.root;
    if (this.world.flying || !holder || !root) return null;
    // A hand laid down for the cube turns its root, not its carrier.
    const drawn = compose(localOf(holder), localOf(root));
    drawn.p[2] -= this.active.floorZ;
    return active ? this.world.onStage(drawn) : drawn;
  }

  /** The object that carries a robot's base, for gizmos to follow. */
  robotRoot(key: string): THREE.Object3D | null {
    return key === this.activeKey() ? this.active.holder : this.others.get(key)?.holder ?? null;
  }

  /** Every robot's model, for rays that should stop at robots but not at overlays. */
  robotBodies(): THREE.Object3D[] {
    return this.models().map(([, root]) => root);
  }

  /** With the stands under them, each by its robot's key. */
  private models(): [string, THREE.Object3D][] {
    const { root, stand } = this.active, key = this.activeKey(), own: [string, THREE.Object3D][] = root ? [[key, root], [key, stand.group]] : [];
    // One without a stand has nothing there, and the box round nothing is everywhere.
    return [...own, ...this.others.models()].filter(([, o]) => o.children.length);
  }

  /** Camera ray through a client pixel. */
  ray(x: number, y: number): THREE.Raycaster {
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.stage.camera);
    return ray;
  }

  /** The placement key of the robot under a canvas pixel, the active one included, and how far away it is (m). */
  robotHit(x: number, y: number): { key: string; d: number } | null {
    const ray = this.ray(x, y);
    let best: { key: string; d: number } | null = null;
    for (const [key, root] of this.models()) {
      const hit = solidHit(ray, root);
      if (hit && (!best || hit.distance < best.d)) best = { key, d: hit.distance };
    }
    return best;
  }

  /** Module id under a canvas pixel, for click-to-isolate. */
  pick(x: number, y: number): string | null {
    if (!this.active.root) return null;
    const hit = solidHit(this.ray(x, y), this.active.root);
    return hit ? moduleOf(hit.object) : null;
  }
}
