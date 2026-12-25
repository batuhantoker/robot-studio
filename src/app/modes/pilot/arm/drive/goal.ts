/** Where the tool of an arm is asked to go: after the pointer that drags it, in or out by the wheel, or on at the speed of the keys and the stick. */
import * as THREE from 'three';
import { type Vec3, add, norm, scale, sub } from '../../../../../core/math/linear/vec';
import type { Viewport } from '../../../../../scene/viewport/viewport';
import type { PilotInput } from '../../input';
import type { ArmTool } from '../tool';
import type { ToolDrag } from './drag';

/** Jog speed as a share of the arm's length per second, and how quickly it gets there (s). */
const JOG = 0.17;
const FAST_JOG = 0.45;
const EASE = 0.15;

export class ToolGoal {
  private vel: Vec3 = [0, 0, 0];

  constructor(
    private readonly viewport: Viewport,
    private readonly input: PilotInput,
    private readonly tool: ArmTool,
    private readonly drag: ToolDrag,
    /** The way the keys and the stick want it to go: away from the camera, to its left and up, each -1 to 1. */
    private readonly asks: () => Vec3,
  ) {}

  still(): void {
    this.vel = [0, 0, 0];
  }

  /** The goal for this frame in the robot's frame, from where the tool is; null when nothing is asked of it. */
  next(from: Vec3, dt: number): Vec3 | null {
    const want = this.asked(), reach = ((this.input.fast ? FAST_JOG : JOG) * this.tool.length * dt) / EASE;
    const dv = sub(want, this.vel), n = norm(dv);
    this.vel = n <= reach ? want : add(this.vel, scale(dv, reach / n));
    const moving = norm(this.vel) > 1e-5;
    let goal: Vec3 | null = this.drag.goal ? this.tool.toLocal(this.drag.goal) : moving ? add(from, scale(this.vel, dt)) : null;
    const push = this.drag.takePush();
    if (push) {
      const along = this.tool.dirLocal(this.viewport.stage.camera.getWorldDirection(new THREE.Vector3()));
      goal = add(goal ?? from, scale(along, push));
    }
    return goal;
  }

  /** The keys and the stick as a velocity in the robot's frame. */
  private asked(): Vec3 {
    const [away, left, up] = this.asks(), cam = this.viewport.stage.camera;
    const look = cam.getWorldDirection(new THREE.Vector3());
    const ahead = look.clone().setZ(0).lengthSq() > 1e-4 ? look.clone().setZ(0).normalize() : new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).setZ(0).normalize();
    const right = new THREE.Vector3().crossVectors(ahead, new THREE.Vector3(0, 0, 1));
    const dir = ahead.multiplyScalar(away).addScaledVector(right, -left).add(new THREE.Vector3(0, 0, up));
    return scale(this.tool.dirLocal(dir), (this.input.fast ? FAST_JOG : JOG) * this.tool.length);
  }
}
