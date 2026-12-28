/** The arm of a robot that a job is done with, as a chain to plan with. */
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { limbQ } from '../../../core/chain/limbs/types';
import type { Chain } from '../../../core/chain/model/types';
import { nameSide } from '../../../core/motion/part-names';
import { easeOffLimits } from '../../../core/motion/ready';
import { bodyFor } from '../../robots/body';
import { raised } from '../../robots/home/start';
import type { RobotSession } from '../../robots/session';

export interface Limb {
  chain: Chain;
  /** How it rests, clear of its stops. */
  home: number[];
  /** Its pose as one of the whole robot; not there where it is all of that. */
  expand?: (q: number[]) => number[];
}

type Rig = NonNullable<RobotSession['rigs'][number]>;

/** The limb with a tool that will do, a gripper when nothing is said: the focused arm's, else the right one's, else the only one. */
export function toolLimb(s: RobotSession, focus: number, does: (rig: Rig) => boolean = (r) => !!r.grip): number | null {
  const held = s.rigs.flatMap((r, i) => (r && does(r) ? [i] : []));
  const part = bodyFor(s).partOf[focus];
  return held.find((l) => part?.limbs.includes(l)) ?? held.find((l) => nameSide(s.limbs[l].name) === 'right') ?? held[0] ?? null;
}

/** A waist shared with another gripping arm may turn, but a pitched or rolled torso reads as the robot toppling, so those hold. */
function armChain(s: RobotSession, limb: number, home: number[]): Chain {
  const l = s.limbs[limb], body = bodyFor(s);
  const f = chainFrames(l.chain, home);
  const others = new Set(body.parts.filter((p) => p.limbs.some((i) => s.rigs[i]) && !p.limbs.includes(limb)).flatMap((p) => s.limbs[p.limb].index));
  return { ...l.chain, joints: l.chain.joints.map((j, k) => (others.has(l.index[k]) && Math.abs(f.axes[k][2]) < 0.9 ? { ...j, limits: [home[k], home[k]] as [number, number] } : j)) };
}

export function limbOf(s: RobotSession, limb: number): Limb {
  const l = s.limbs[limb];
  if (s.spec) return { chain: l.chain, home: s.home };
  const home = limbQ(l, easeOffLimits(s, raised(s), l.index, 0.05, 0.08));
  return {
    chain: armChain(s, limb, home), home,
    expand(qc) {
      const q = [...s.home];
      l.index.forEach((i, k) => (q[i] = qc[k]));
      return q;
    },
  };
}
