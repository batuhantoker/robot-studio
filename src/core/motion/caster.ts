/** Casters: wheels behind a hinge that is free to turn. Nothing steers them; they swing round behind the way the robot goes. */
import type { ChainJoint } from '../chain/model/types';
import { type Vec3, cross, dot, sub } from '../math/linear/vec';
import { type Command, groundVelocity } from './locomotion';

const UP: Vec3 = [0, 0, 1];
/** Nearer to its hinge than this a wheel is not behind it, only drawn a little off (m). */
const APART = 0.005;
/** Backing up dead straight, a caster would stay in front of its hinge for ever; on a real floor it is never that straight (rad). */
const ASKEW = 0.02;

export interface Caster {
  /** Whole-robot indices of its hinge and its wheel, and the signs that turn it left and roll it forward. */
  hinge: number;
  hingeSign: number;
  spin: number;
  spinSign: number;
  /** Where its hinge stands in the robot frame, how far behind that its wheel rolls, and the wheel's radius (m). */
  at: Vec3;
  trail: number;
  radius: number;
}

/** How far behind its upright hinge a wheel rolls (m); 0 where the hinge steers it. */
export function trailOf(hinge: ChainJoint, at: Vec3, wheel: Vec3, forward: Vec3): number {
  const behind = dot(sub(at, wheel), forward);
  return hinge.continuous && behind > APART ? behind : 0;
}

/** Its angle after `dt` of a command, from straight behind round by the left, and how far its wheel rolled (m): it never slips sideways. */
export function swing(c: Caster, angle: number, cmd: Command, forward: Vec3, dt: number): { angle: number; rolled: number } {
  const floor = groundVelocity(cmd, forward, c.at), speed = Math.hypot(...floor), turned = cmd.turn * dt;
  if (speed < 1e-9) return { angle: angle - turned, rolled: 0 };
  const way = Math.atan2(-dot(floor, cross(UP, forward)), -dot(floor, forward));
  // Half of the body's own turn goes before the swing and half after it, or a slow frame would leave the wheel askew.
  const off = Math.atan2(Math.sin(angle - turned / 2 - way), Math.cos(angle - turned / 2 - way));
  const from = Math.sign(off || 1) * Math.min(Math.abs(off), Math.PI - ASKEW);
  const to = 2 * Math.atan(Math.tan(from / 2) * Math.exp((-speed * dt) / c.trail));
  return { angle: angle - turned + to - off, rolled: (speed * dt * (Math.cos(from) + Math.cos(to))) / 2 };
}
