/** The joints a fader, a score or a learner takes together. */
import { jointRole } from '../../../core/control/gains';
import type { RobotSession } from '../../robots/session';

export interface GainGroup {
  label: string;
  joints: number[];
}

export type Scope = 'limb' | 'robot';

/** What the faders move: joint by joint on one limb, or by role across the robot, so a robot's four knees are one fader. */
export function gainGroups(session: RobotSession, driven: boolean[], scope: Scope, focus: number): GainGroup[] {
  const names = session.joints.map((j) => j.name);
  if (scope === 'limb') {
    const limb = session.limbs[Math.min(focus, session.limbs.length - 1)];
    const own = limb.index.filter((k) => driven[k]);
    // A soft hand's fingers all follow one tendon joint elsewhere on the robot.
    const joints = own.length ? own : driven.flatMap((d, k) => (d ? [k] : []));
    return joints.map((k) => ({ label: jointRole(names[k]), joints: [k] }));
  }
  const roles = new Map<string, number[]>();
  driven.forEach((d, k) => {
    if (d) roles.set(jointRole(names[k]), [...(roles.get(jointRole(names[k])) ?? []), k]);
  });
  return [...roles].map(([label, joints]) => ({ label, joints }));
}
