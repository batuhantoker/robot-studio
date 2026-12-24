/** The room a robot that drives needs: it stops short of scenery, and what it stopped for is told for a moment. */
import * as THREE from 'three';
import { type Contact, contactText } from '../../../../core/collision/hull';
import { type Vec3, add, norm, scale } from '../../../../core/math/linear/vec';
import type { Command } from '../../../../core/motion/locomotion';
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { RobotSession } from '../../../robots/session';
import type { PilotRig } from './rig';

export class Clearance {
  /** Ground radius the body sweeps, and its height, for stopping short of scenery. */
  footprint = 0.3;
  height = 1;
  /** When something last stood in the way of the commanded motion (ms). */
  private blockedAt = -Infinity;
  /** The contact it would have made, when that was another robot. */
  private met: string | null = null;

  constructor(private readonly viewport: Viewport) {}

  /** Held a moment past the last block: creeping up to an edge would otherwise flicker it. */
  get blocked(): boolean {
    return performance.now() - this.blockedAt < 400;
  }

  /** The contact another robot is in the way with; null for scenery. */
  get blockedBy(): string | null {
    return this.blocked ? this.met : null;
  }

  /** Take the measure of a robot that stands `height` tall. */
  measure(rig: PilotRig, height: number): void {
    this.blockedAt = -Infinity;
    this.height = height;
    this.footprint = this.measureFootprint(rig);
  }

  /** How far from its centre the robot meets the ground: feet or wheels, plus a toe or a tyre. */
  private measureFootprint(rig: PilotRig): number {
    const far = Math.max(...rig.parts.map((p) => Math.hypot(p.role.tip[0], p.role.tip[1])), 0.05);
    return far + 0.08 * this.height;
  }

  /**
   * Hold back motion that would run the body into scenery: anything standing taller than a step within the
   * footprint ahead (a bench, a belt, a shelf), or a wall or machine side the body would meet. Turning stays free.
   */
  clear(s: RobotSession, rig: PilotRig, cmd: Command): Command {
    const left: Vec3 = [-rig.forward[1], rig.forward[0], 0];
    const v = add(scale(rig.forward, cmd.forward), scale(left, cmd.lateral)), speed = norm(v);
    if (speed < 1e-4 || !this.obstructed(s, scale(v, 1 / speed), this.footprint + 0.25 * speed + 0.02)) return cmd;
    this.stopFor(null);
    return { ...cmd, forward: 0, lateral: 0 };
  }

  private obstructed(s: RobotSession, dir: Vec3, reach: number): boolean {
    const { viewport } = this;
    const floor = s.assembly.floorZ, step = Math.min(0.1, 0.1 * this.height);
    for (const a of [-0.5, 0, 0.5]) {
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const d = [c * dir[0] - n * dir[1], n * dir[0] + c * dir[1]];
      if (viewport.supportBelow(d[0] * reach, d[1] * reach, floor + this.height) > floor + step) return true;
    }
    for (const h of [0.2, 0.5, 0.8]) {
      const hit = viewport.sceneryHit(new THREE.Ray(new THREE.Vector3(0, 0, floor + h * this.height), new THREE.Vector3(dir[0], dir[1], 0)));
      if (hit && Math.hypot(hit.point.x, hit.point.y) < reach) return true;
    }
    return false;
  }

  stopFor(robot: Contact | null): void {
    this.blockedAt = performance.now();
    this.met = robot && contactText(robot);
  }
}
