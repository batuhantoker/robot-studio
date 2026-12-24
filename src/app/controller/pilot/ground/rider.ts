/** The arm on a robot that drives: steered by its tool as a bolted one is, while the base goes its own way. */
import * as THREE from 'three';
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { enforceLimits } from '../../../../core/chain/limbs/limits';
import { limbQ } from '../../../../core/chain/limbs/types';
import { type Contact, contactText } from '../../../../core/collision/hull';
import { type Vec3, add, norm, scale } from '../../../../core/math/linear/vec';
import { type Command, STILL } from '../../../../core/motion/locomotion';
import { carriedArm } from '../../../../core/motion/roles';
import { bodyFor } from '../../../robots/body';
import type { RobotSession } from '../../../robots/session';
import type { RobotBase } from '../../../state/types';
import type { Studio } from '../../studio/studio';
import { WayHome } from '../arm/home';
import { ArmSteering } from '../arm/steering';
import type { PilotInput } from '../input';
import { Guard } from './guard';
import type { PilotRig } from './rig';

/** The arm stops this far short of scenery (m), and looks as far ahead as it goes in this time (s). */
const ROOM = 0.03, AHEAD = 0.25;
/** The eye that looks out over an arm is this far behind and above its foot, in reaches, and looks this far down (rad). */
const BEHIND = 0.45, ABOVE = 0.75, DOWN = 0.6;

/** `q` with these joints as they are in `from`. */
const over = (q: number[], joints: number[], from: number[]) => {
  const out = [...q];
  for (const i of joints) out[i] = from[i];
  return out;
};

export class Rider {
  readonly steering: ArmSteering;
  /** The joints it moves; the drive leaves them alone. */
  joints: number[] = [];
  /** The robot as it stands where it was driven to. */
  private here: RobotSession | null = null;
  private readonly guard = new Guard();

  constructor(private readonly studio: Studio, input: PilotInput, private readonly at: () => RobotBase, changed: () => void) {
    const { jog, clear } = this.guard;
    this.steering = new ArmSteering(studio, input, { asks: () => input.hand(), jog, home: new WayHome(clear) }, changed);
  }

  /** Takes up the arm as it was left, and returns the pose to start from: `ready` but for the arm. */
  enter(s: RobotSession, ready: number[]): number[] {
    this.joints = carriedArm(s.limbs);
    if (!this.joints.length) return ready;
    this.here = { ...s, neighbours: (q) => s.neighbours?.(q, this.at()) ?? [] };
    const q = over(ready, this.joints, enforceLimits(s.joints, this.studio.store.state.q));
    this.guard.enter(s, q);
    this.steering.enter(this.here, q);
    return q;
  }

  /** Lets go of the arm; `q` with the arm as it was left, null where there was none. */
  exit(q: number[]): number[] | null {
    const { here, joints } = this;
    if (!here) return null;
    this.level(here.assembly.floorZ);
    this.here = null;
    this.joints = [];
    return over(q, joints, this.steering.exit());
  }

  /** The poses with the arm as it is in `q`. */
  carried(poses: number[][], q: number[]): number[][] {
    return this.joints.length ? poses.map((p) => over(p, this.joints, q)) : poses;
  }

  /** Where to look out from, with the tool and the ground before it in view, and how far up (rad); null without an arm. */
  eye([x, y]: Vec3): { eye: Vec3; pitch: number } | null {
    const { shoulder, reach } = (this.here && bodyFor(this.here).partOf[this.steering.tool.limb]) ?? {};
    return shoulder && reach ? { eye: add(shoulder, scale([-BEHIND * x, -BEHIND * y, ABOVE], reach)), pitch: -DOWN } : null;
  }

  /** As much of a command as keeps the arm out of the scenery; null where that is all of it. */
  spare(cmd: Command, { forward, drive }: PilotRig): Command | null {
    if (!this.here || !this.runs(cmd, forward)) return null;
    // Steered wheels turn the body only as they roll.
    const parts = drive.kind === 'wheels' && drive.curvature ? [] : [{ ...cmd, turn: 0 }, { ...STILL, turn: cmd.turn }];
    return parts.find((c) => !this.runs(c, forward)) ?? { ...STILL };
  }

  /** Whether the tool or a joint of the arm would run into scenery. */
  private runs({ forward, lateral, turn }: Command, [x, y]: Vec3): boolean {
    const { tool, q } = this.steering, l = this.here!.limbs[tool.limb];
    return [...chainFrames(l.chain, limbQ(l, q)).origins, tool.at(q).p].some((p) => {
      const v: Vec3 = [x * forward - y * lateral - turn * p[1], y * forward + x * lateral + turn * p[0], 0], speed = norm(v);
      if (speed < 1e-3) return false;
      const from = tool.toWorld(p), hit = this.studio.viewport.sceneryHit(new THREE.Ray(from, tool.toWorld(add(p, scale(v, 1 / speed))).sub(from)));
      return !!hit && hit.point.distanceTo(from) < ROOM + AHEAD * speed;
    });
  }

  /** What presses into the arm as the legs or wheels go from `was` to `q`; not what the base touches by itself. */
  meets(was: number[], q: number[]): Contact | null {
    const { here, guard } = this;
    if (!here || q.every((v, i) => v === was[i] || here.joints[i].continuous)) return null;
    const hit = guard.pressed(here, q);
    if (!hit || guard.pressed(here, over(q, this.joints, here.home))) return null;
    this.steering.say(`Touching: ${contactText(hit)}`);
    return hit;
  }

  /** Move the arm on from the pose the drive left the robot in. */
  step(q: number[], wall: number): number[] {
    const { here, steering } = this, dt = Math.min(wall, 0.05);
    if (!here) return q;
    // On bent legs the floor is nearer than the contact check has it.
    this.level(steering.tool.toLocal(new THREE.Vector3(0, 0, here.assembly.floorZ))[2]);
    // A wheel that has rolled on starts each step within one turn, or the contact check would sweep it round all of them.
    steering.q = enforceLimits(here.joints, q);
    steering.carryOut(here, steering.plan(here, dt), dt);
    steering.show();
    return steering.q;
  }

  private level(z: number): void {
    const floor = this.here?.collision?.opts.floor;
    if (floor) floor.z = z;
  }
}
