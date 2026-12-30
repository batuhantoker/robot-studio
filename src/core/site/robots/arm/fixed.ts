/** Joints with which a tool is held one way and no other, as one that reaches round the edge of a sheet or brings a panel to its place: it points a given way, and its side is where it is said to be. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { jacobianAt } from '../../../chain/kinematics/jacobian';
import { matVec } from '../../../math/linear/mat3';
import { type Vec3, add, cross, normalize, scale, sub } from '../../../math/linear/vec';
import { rotationError } from '../../../motion/stepping/limb-pose';
import { isBeyond } from './bounds';
import { NEAR, RADIAN, moved, square, step } from './damped';
import type { Arm } from './types';

const STEPS = 40;

/** The turn (rad, about the axes that all of these are seen from) that brings a tool from where it points and its side is to where both are to be. */
export function turnTo(way: Vec3, side: Vec3, to: Vec3, beside: Vec3): Vec3 {
  const third = cross(way, side), other = cross(to, beside);
  return rotationError([beside[0], other[0], to[0], beside[1], other[1], to[1], beside[2], other[2], to[2]], [side[0], third[0], way[0], side[1], third[1], way[1], side[2], third[2], way[2]]);
}

/** With its working end at `p`; null where it can't. `way` and `side` are square to each other, all in the arm's own frame, and `from` is near. */
export function fixed(arm: Pick<Arm, 'chain' | 'tool'>, p: Vec3, way: Vec3, side: Vec3, from: readonly number[]): number[] | null {
  const { chain, tool } = arm;
  if (isBeyond(chain, p, way, tool.beyond)) return null;
  let q = [...from];
  for (let i = 0; ; i++) {
    const f = chainFrames(chain, q), is = normalize(matVec(f.tip.R, tool.approach)), end = add(f.tip.p, scale(is, tool.beyond));
    const e = [...sub(p, end), ...scale(turnTo(is, matVec(f.tip.R, tool.side), way, side), RADIAN)];
    if (Math.sqrt(square(e)) < NEAR) return q;
    if (i === STEPS) return null;
    const { Jv, Jw } = jacobianAt(chain, f, end);
    q = moved(arm, q, step(arm, q, [...Jv, ...Jw.map((row) => row.map((v) => v * RADIAN))], e));
  }
}
