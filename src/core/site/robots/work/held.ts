/** A good in the hand, or about to be: where it is then, and what goes along with it. */
import { applyTransform } from '../../../math/linear/transform';
import { out } from '../../frames';
import type { Good } from '../../goods';
import type { Pose } from '../../types';
import type { Arm, Hold } from '../arm/types';
import { endOf } from '../arm/upright';

export interface Held {
  good: Good;
  hold: Hold;
}

/** What goes along on a way. */
export interface Load {
  held?: Held | null;
  /** How far the jaws are open (m). */
  gap: number;
  /** Goods that the tool is at, before it has them or when it has let go. */
  at?: readonly (Good | null)[];
}

/** Which way the arm's own frame is turned on the stage. */
export const yawOf = ({ base: { R } }: Arm): number => Math.atan2(R[3], R[0]);

/** Where a held good is on the stage. */
export function heldAt(arm: Arm, q: readonly number[], { at, turn }: Hold): Pose {
  const end = endOf(arm, q), [x, y, z] = applyTransform(arm.base, end.p), yaw = end.turn + yawOf(arm) - turn, p = out({ x, y, yaw }, { x: -at[0], y: -at[1], yaw: 0 });
  return { ...p, z: z - at[2] };
}
