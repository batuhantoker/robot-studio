/** A good in the hand, or about to be: where it is then, and what goes along with it. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { matMul, rodrigues } from '../../../math/linear/mat3';
import { type Transform, applyTransform, compose, eulerZYX, invert } from '../../../math/linear/transform';
import { out } from '../../frames';
import type { Good } from '../../goods';
import type { Pose } from '../../types';
import type { Arm, Hold } from '../arm/types';
import { endOf } from '../arm/upright';

export interface Held {
  good: Good;
  hold: Hold;
  /** How a panel is fixed to the arm, whichever way that turns it; other goods stay upright. */
  fixed?: Transform;
  /** A panel counts as so much thicker to every side; and it is so much further than the tool under each cup (m). */
  more?: number;
  deep?: readonly number[];
}

/** What goes along on a way. */
export interface Load {
  held?: Held | null;
  /** How far the jaws are open (m). */
  gap: number;
  /** Goods that the tool is at, before it has them or when it has let go. */
  at?: readonly (Good | null)[];
  /** What it holds goes right past parts that go by this name. */
  past?: string;
}

/** Which way the arm's own frame is turned on the stage. */
export const yawOf = ({ base: { R } }: Arm): number => Math.atan2(R[3], R[0]);

/** Where a held good is on the stage. */
export function heldAt(arm: Arm, q: readonly number[], { at, turn }: Hold): Pose {
  const end = endOf(arm, q), [x, y, z] = applyTransform(arm.base, end.p), yaw = end.turn + yawOf(arm) - turn, p = out({ x, y, yaw }, { x: -at[0], y: -at[1], yaw: 0 });
  return { ...p, z: z - at[2] };
}

/** The arm's last link on the stage. */
const wristOf = ({ base, chain }: Arm, q: readonly number[]): Transform => compose(base, chainFrames(chain, q).tip);

/** The frame of something that lies like that. */
export const frameOf = ({ x, y, z, yaw, tilt = 0, roll = 0 }: Pose): Transform => ({ R: matMul(rodrigues([0, 0, 1], yaw), matMul(rodrigues([0, 1, 0], -tilt), rodrigues([1, 0, 0], roll))), p: [x, y, z] });

/** How something is fixed to the arm that has its frame there. */
export const fixedAs = (arm: Arm, q: readonly number[], frame: Transform): Transform => compose(invert(wristOf(arm, q)), frame);
export const fixedTo = (arm: Arm, q: readonly number[], at: Pose): Transform => fixedAs(arm, q, frameOf(at));

/** Its frame once the arm has moved, whichever way it has turned it. */
export const carriedTo = (arm: Arm, q: readonly number[], fixed: Transform): Transform => compose(wristOf(arm, q), fixed);

/** Where that is. */
export function ridesAt(arm: Arm, q: readonly number[], fixed: Transform): Pose {
  const { R, p: [x, y, z] } = carriedTo(arm, q, fixed), [yaw, pitch, roll] = eulerZYX(R);
  return { x, y, z, yaw, tilt: -pitch, roll };
}
