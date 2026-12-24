/** The camera of a robot driven on the ground, behind it or looking out from it, and the stage's own view to go back to. */
import * as THREE from 'three';
import { solidBox } from '../../../cad/common/lowest';
import type { Vec3 } from '../../../core/math/linear/vec';
import type { Viewport } from '../../../scene/viewport/viewport';
import type { RobotSession } from '../../robots/session';

export type PilotCamera = 'chase' | 'pov';

/** The studio lens is a narrow 32°; looking out needs a driver's field of view. */
const POV_FOV = 66;

export class DriveCamera {
  mode: PilotCamera = 'chase';
  /** The look-out camera's tilt, and where on the robot it is. */
  private pitch = -0.4;
  private eye: Vec3 = [0, 0, 1];
  /** Frames left to fit the robot above the bar, which has its height only once it shows. */
  private fitting = 0;
  private saved: { back: () => void; near: number; far: number; fov: number } | null = null;

  constructor(private readonly viewport: Viewport) {}

  /** Remember the stage's view, unless it is kept already. */
  keep(): void {
    const { viewport } = this, { camera } = viewport.stage;
    this.saved ??= { back: viewport.keepView(), near: camera.near, far: camera.far, fov: camera.fov };
  }

  /** Go back to the view that was kept. */
  restore(): void {
    const { camera, controls } = this.viewport.stage;
    controls.enabled = true;
    if (this.saved) {
      this.saved.back();
      camera.near = this.saved.near;
      camera.far = this.saved.far;
      camera.fov = this.saved.fov;
      camera.updateProjectionMatrix();
      this.saved = null;
    }
  }

  /** Where on the robot to look out from, and how far up (rad). */
  aim(eye: Vec3, pitch: number): void {
    this.eye = eye;
    this.pitch = pitch;
  }

  tilt(down: number): void {
    this.pitch = Math.min(Math.max(this.pitch - down, -1.1), 0.8);
  }

  chase(s: RobotSession, forward: Vec3): void {
    const { camera, controls } = this.viewport.stage;
    controls.enabled = true;
    const sphere = solidBox(s.assembly.root).getBoundingSphere(new THREE.Sphere());
    if (this.saved) [camera.near, camera.fov] = [this.saved.near, this.saved.fov];
    const f = new THREE.Vector3(...forward);
    // Far enough back that the whole robot and the ground ahead fit the narrow studio lens.
    const back = (1.15 * sphere.radius) / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
    controls.target.copy(sphere.center).addScaledVector(f, 0.5 * sphere.radius);
    camera.position.copy(sphere.center).addScaledVector(f, -0.88 * back).add(new THREE.Vector3(0, 0, 0.42 * back));
    camera.updateProjectionMatrix();
    controls.update();
    this.fitting = 3;
  }

  /** Once a frame, for a robot that faces `forward`. */
  step(forward: Vec3): void {
    if (this.mode === 'pov') this.lookOut(forward);
    else if (this.fitting) {
      this.fitting--;
      this.viewport.backOff();
    }
  }

  private lookOut(f: Vec3): void {
    const { camera, controls } = this.viewport.stage;
    controls.enabled = false;
    const eye = this.viewport.overlay.localToWorld(new THREE.Vector3(...this.eye));
    const c = Math.cos(this.pitch);
    camera.position.copy(eye);
    controls.target.set(eye.x + f[0] * c, eye.y + f[1] * c, eye.z + Math.sin(this.pitch));
    if (camera.near > 0.01 || camera.fov !== POV_FOV) {
      camera.near = 0.01;
      camera.fov = POV_FOV;
      camera.updateProjectionMatrix();
    }
  }
}

/** A point on the robot to look out from, a humanoid's eyes, else above the front of the body, and how tall the robot stands. */
export function eyeOf(s: RobotSession, f: Vec3, overlay: THREE.Object3D): { eye: Vec3; height: number } {
  const box = solidBox(s.assembly.root);
  const origin = overlay.localToWorld(new THREE.Vector3());
  const ground = overlay.worldToLocal(new THREE.Vector3(0, 0, s.assembly.floorZ)).z;
  const top = box.max.z - origin.z, height = Math.max(top - ground, 0.05);
  const front = Math.max(...[box.min, box.max].flatMap((a) => [box.min, box.max].map((b) => f[0] * (a.x - origin.x) + f[1] * (b.y - origin.y))));
  if (s.category !== 'humanoid') {
    return { eye: [f[0] * 0.5 * front, f[1] * 0.5 * front, top + 0.04 * height], height };
  }
  // Just in front of the face: CAD shells are often double-sided, and from inside one the view is a white wall.
  const z = top - 0.07 * height, dir = new THREE.Vector3(...f);
  const from = new THREE.Vector3(f[0] * 2 * height, f[1] * 2 * height, z).add(origin);
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
  const hit = new THREE.Raycaster(from, dir.clone().negate()).intersectObject(s.assembly.root, true).find((h) => shown(h.object));
  const face = hit ? hit.point.sub(origin).dot(dir) : 0.08 * height;
  const ahead = face + 0.03 * height;
  return { eye: [f[0] * ahead, f[1] * ahead, z], height };
}
