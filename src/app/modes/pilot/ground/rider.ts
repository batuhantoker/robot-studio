/** The arm on a robot that drives: steered by its tool as a bolted one is, while the base goes its own way. */
import * as THREE from 'three';
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { enforceLimits } from '../../../../core/chain/limbs/limits';
import { limbQ } from '../../../../core/chain/limbs/types';
import { type Contact, contactText } from '../../../../core/collision/hull';
import { type Vec3, add, norm, scale } from '../../../../core/math/linear/vec';
import { type Command, STILL } from '../../../../core/motion/locomotion';
import { carriedArm } from '../../../../core/motion/roles';
import type { Jog } from '../../../collision/jog';
import { bodyFor } from '../../../robots/body';
import { raised } from '../../../robots/home/start';
import type { RobotSession } from '../../../robots/session';
import type { RobotBase } from '../../../state/types';
import type { Studio } from '../../../studio/studio';
import { WayHome } from '../arm/drive/home';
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

/** What it moves: the arm a robot was built with, or on one that rolls the arms with grippers of their own. */
function armsOf({ limbs, rigs }: RobotSession, rolls: boolean): number[] {
  const carried = carriedArm(limbs);
  return carried.length || !rolls ? carried : [...new Set(limbs.flatMap((l, i) => (rigs[i]?.grip ? l.index : [])))];
}

export class Rider {
  readonly steering: ArmSteering;
  /** The joints it moves; the drive leaves them alone. */
  joints: number[] = [];
  /** The robot as it stands where it was driven to. */
  private here: RobotSession | null = null;
  private readonly guard = new Guard();

  constructor(private readonly studio: Studio, input: PilotInput, private readonly at: () => RobotBase, changed: () => void) {
    const home = new WayHome((s, q) => this.guard.clear(s, q) && !this.cut(q));
    this.steering = new ArmSteering(studio, input, { asks: () => input.hand(), jog: this.jog, home }, changed);
  }

  /** As far toward a pose as there is room; never into scenery, but out of it by any way. */
  private readonly jog = (s: RobotSession, from: number[], to: number[]): Jog => {
    const moved = this.guard.jog(s, from, to);
    return this.cut(moved.q) && !this.cut(from) ? { q: from, contact: 'scenery' } : moved;
  };

  /** Takes up the arm as it was left, and returns the pose to start from: `ready` but for the arm. */
  enter(s: RobotSession, ready: number[], rolls: boolean): number[] {
    this.joints = armsOf(s, rolls);
    if (!this.joints.length) return ready;
    const on = this.here, left = enforceLimits(s.joints, this.studio.store.state.q), moved = this.joints.some((i) => left[i] !== s.home[i]);
    const q = over(ready, this.joints, on ? this.steering.q : moved ? left : raised(s));
    this.guard.enter(s, q);
    // Still on it: only what the robot stands on is another.
    if (on) return q;
    this.here = { ...s, neighbours: (at) => s.neighbours?.(at, this.at()) ?? [] };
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

  /** Where to look out from, with the tool and the ground before it in view, and how far up (rad); null for a robot that came with its arms, and a head. */
  eye([x, y]: Vec3): { eye: Vec3; pitch: number } | null {
    const { shoulder, reach } = (this.here && carriedArm(this.here.limbs).length && bodyFor(this.here).partOf[this.steering.tool.limb]) || {};
    return shoulder && reach ? { eye: add(shoulder, scale([-BEHIND * x, -BEHIND * y, ABOVE], reach)), pitch: -DOWN } : null;
  }

  /** As much of a command as keeps the arm out of the scenery; null where that is all of it. */
  spare(cmd: Command, { forward, drive }: PilotRig, dt: number): Command | null {
    if (!this.here || !this.runs(cmd, forward, dt)) return null;
    // Steered wheels turn the body only as they roll.
    const parts = drive.kind === 'wheels' && drive.curvature ? [] : [{ ...cmd, turn: 0 }, { ...STILL, turn: cmd.turn }];
    return parts.find((c) => !this.runs(c, forward, dt)) ?? { ...STILL };
  }

  /** Whether the tool, a joint of the arm or a link between two would run into scenery. */
  private runs({ forward, lateral, turn }: Command, [x, y]: Vec3, dt: number): boolean {
    const now = this.line(this.steering.q), after = (time: number) => now.map((p): Vec3 => {
      const v: Vec3 = [x * forward - y * lateral - turn * p[1], y * forward + x * lateral + turn * p[0], 0], speed = norm(v);
      return speed < 1e-3 ? p : add(p, scale(v, time + ROOM / speed));
    });
    // Any further ahead, a link would look past a post that is already close.
    const far = after(AHEAD), near = after(dt);
    return far.some((p, i) => this.between(now[i], p) || (i > 0 && this.between(near[i - 1], near[i]) && !this.between(now[i - 1], now[i])));
  }

  /** The joints of the arm and its tool, in a row. */
  private line(q: number[]): Vec3[] {
    const { tool } = this.steering, l = this.here!.limbs[tool.limb];
    return [...chainFrames(l.chain, limbQ(l, q)).origins, tool.at(q).p];
  }

  /** Whether scenery cuts through the arm; loose parts don't count, or it could not take one. */
  private cut(q: number[]): boolean {
    const line = this.line(q);
    return line.some((p, i) => {
      const at = i > 0 && this.between(line[i - 1], p);
      return !!at && !this.studio.viewport.props().near(at, 1e-3);
    });
  }

  /** Where scenery first stands between two points; null where they see each other. */
  private between(a: Vec3, b: Vec3): THREE.Vector3 | null {
    const { tool } = this.steering, from = tool.toWorld(a), way = tool.toWorld(b).sub(from), far = way.length();
    const hit = far > 1e-6 ? this.studio.viewport.sceneryHit(new THREE.Ray(from, way.divideScalar(far))) : null;
    return hit && hit.point.distanceTo(from) < far ? hit.point : null;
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
    this.rest(q);
    return steering.q;
  }

  /** At rest its pose goes to the store, which is where a robot built anew or left for another is taken from. */
  private rest(was: number[]): void {
    const { joints, steering: { q }, studio: { store } } = this;
    if (joints.every((i) => q[i] === was[i]) && joints.some((i) => q[i] !== store.state.q[i])) store.set({ q: over(store.state.q, joints, q) });
  }

  private level(z: number): void {
    const floor = this.here?.collision?.opts.floor;
    if (floor) floor.z = z;
  }
}
