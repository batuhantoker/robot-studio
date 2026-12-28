/** Joints with which a tool holds things upright: it points straight down or leans, turned a given way about the vertical, or any way. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { jacobianAt } from '../../../chain/kinematics/jacobian';
import { matVec } from '../../../math/linear/mat3';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../math/linear/vec';
import { rotationError } from '../../../motion/stepping/limb-pose';
import { turned } from '../../frames';
import { NEAR, RADIAN, moved, square, step } from './damped';
import type { Arm } from './types';

type Jointed = Pick<Arm, 'chain' | 'tool'>;

const STEPS = 60;

/** The tool's working end in the robot's own frame, which way its jaws close, and how far it is off straight down, to the left of that way or, below 0, to the right (rad). */
export function endOf({ chain, tool }: Jointed, q: readonly number[]): { p: Vec3; turn: number; lean: number } {
  const { tip } = chainFrames(chain, q), down = normalize(matVec(tip.R, tool.approach)), side = matVec(tip.R, tool.side), left = side[0] * down[1] - side[1] * down[0];
  return { p: add(tip.p, scale(down, tool.beyond)), turn: Math.atan2(side[1], side[0]), lean: Math.acos(Math.min(Math.max(-down[2], -1), 1)) * (left < 0 ? -1 : 1) };
}

/** The rotation (rad, about the stage's axes) that brings a tool from where it points and closes to where it is to: closing along `turn`, and leant over to its left of that. */
function off(down: Vec3, side: Vec3, turn: number, lean: number): Vec3 {
  const c = Math.cos(turn), s = Math.sin(turn), to: Vec3 = [-s * Math.sin(lean), c * Math.sin(lean), -Math.cos(lean)], along: Vec3 = [c, s, 0], third = cross(down, side), other = cross(to, along);
  const from = [side[0], third[0], down[0], side[1], third[1], down[1], side[2], third[2], down[2]] as const;
  return rotationError([along[0], other[0], to[0], along[1], other[1], to[1], along[2], other[2], to[2]], [...from]);
}

/** Null where it can't get there. `turn` is where the jaws close along, null for any way. */
export function pointed(arm: Jointed, p: Vec3, turn: number | null, from: readonly number[], lean = 0): number[] | null {
  const { chain, tool } = arm, rows = turn === null ? 2 : 3;
  let q = [...from];
  for (let i = 0; i <= STEPS; i++) {
    const f = chainFrames(chain, q), down = normalize(matVec(f.tip.R, tool.approach)), end = add(f.tip.p, scale(down, tool.beyond)), side = normalize(cross(cross(down, matVec(f.tip.R, tool.side)), down));
    const e = [...sub(p, end), ...off(down, side, turn ?? Math.atan2(side[1], side[0]), lean).slice(0, rows).map((v) => v * RADIAN)];
    if (Math.sqrt(square(e)) < NEAR && dot(down, [0, 0, -1]) > 0) return q;
    if (i === STEPS) return null;
    const { Jv, Jw } = jacobianAt(chain, f, end);
    q = moved(arm, q, step(arm, q, [...Jv, ...Jw.slice(0, rows).map((row) => row.map((v) => v * RADIAN))], e));
  }
  return null;
}

/** The same pose with the first joint, if that turns about the vertical, brought round so that the tool is over this side of the robot. */
export function facing({ chain, tool }: Jointed, q: readonly number[], p: Vec3): number[] {
  const f = chainFrames(chain, q), [axis] = f.axes, [at] = f.origins, [first] = chain.joints, [lo, hi] = first?.limits ?? [0, 0];
  if (first?.type !== 'hinge' || Math.abs(axis[2]) < 0.99) return [...q];
  const end = endOf({ chain, tool }, q).p, by = Math.sign(axis[2]) * turned(Math.atan2(p[1] - at[1], p[0] - at[0]) - Math.atan2(end[1] - at[1], end[0] - at[0]));
  const to = [q[0] + by, q[0] + by - 2 * Math.PI, q[0] + by + 2 * Math.PI].find((v) => first.continuous || (v >= lo && v <= hi));
  return to === undefined ? [...q] : [to, ...q.slice(1)];
}
