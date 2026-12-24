/** Which robots Pilot steers by the tool, and which of their limbs it takes hold of. */
import { isPendulum } from '../../../../core/robot/config/pendulum';
import { bodyFor } from '../../../robots/body';
import type { RobotSession } from '../../../robots/session';
import { toolLimb } from '../../task/setup';

/** The limb Pilot drives: the focused arm's gripper, else the focused arm, else the first arm. */
export function armLimb(s: RobotSession, focus: number): number {
  const tool = toolLimb(s, focus);
  if (tool !== null && tool !== undefined) return tool;
  const body = bodyFor(s), part = body.partOf[focus];
  const arm = part?.kind === 'arm' ? part : body.parts.find((p) => p.kind === 'arm');
  return arm?.limb ?? s.limbs.findIndex((l) => l.index.length > 0);
}

/** A robot with an arm to steer: hands, pendulums, drones and anything that is not a machine with a tool have none. */
export function drivesArm(s: RobotSession): boolean {
  if (s.prosthesis || s.category === 'aerial' || s.category === 'hand' || s.category === 'other' || isPendulum(s.spec)) return false;
  return bodyFor(s).parts.some((p) => p.kind === 'arm') || (s.category === 'arm' && s.limbs.some((l) => l.index.length > 1));
}

/** The limb of the next arm after the one `limb` belongs to; null when there is no other. */
export function limbAfter(s: RobotSession, limb: number): number | null {
  const arms = bodyFor(s).parts.filter((p) => p.kind === 'arm');
  if (arms.length < 2) return null;
  return arms[(arms.findIndex((p) => p.limbs.includes(limb)) + 1) % arms.length].limb;
}
