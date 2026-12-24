/** Where a build's arm sits: its foot on the base's deck. */
import { type Transform, compose, invert, quatToMat } from '../math/linear/transform';
import type { ArmPart, BasePart, Seat } from './parts/types';
import type { Place } from './recipe';

const frameOf = (s: Seat): Transform => ({ R: quatToMat(s.quat), p: s.pos });

/** Where the arm's own world goes in the frame of the deck's body. */
export function armSeat(base: BasePart, arm: ArmPart, at: Place): Transform {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  const place: Transform = { R: [c, -s, 0, s, c, 0, 0, 0, 1], p: [at.x, at.y, 0] };
  return compose(compose(frameOf(base.deck), place), invert(frameOf(arm.foot)));
}
