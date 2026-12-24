/** Where a build's arm sits: its foot on the base's deck, or on a plate across its rails. */
import { type Transform, compose, invert, quatToMat } from '../math/linear/transform';
import type { Vec3 } from '../math/linear/vec';
import type { ArmPart, BasePart, Seat } from './parts/types';
import type { Place } from './recipe';

const frameOf = (s: Seat): Transform => ({ R: quatToMat(s.quat), p: s.pos });

/** Where the arm's own world goes in the frame of the deck's body. */
export function armSeat(base: BasePart, arm: ArmPart, at: Place): Transform {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  const place: Transform = { R: [c, -s, 0, s, c, 0, 0, 0, 1], p: [at.x, at.y, 0] };
  return compose(compose(frameOf(base.deck), place), invert(frameOf(arm.foot)));
}

/** A flat plate, from its middle, in the frame of the deck's body (m). */
export interface Plate {
  at: Transform;
  half: Vec3;
}

/** Thickness (m), its length ahead as a share of the foot's, and a hair above the rails, or the two flicker into each other. */
const THICK = 0.006, ROUND = 1.3, HAIR = 5e-4;

/** What an arm needs to stand on where the deck is only rails; null on a closed deck. */
export function plateUnder({ deck }: BasePart, { foot }: ArmPart, at: Place): Plate | null {
  const { size: [along, across], middle: [x, y] = [0, 0] } = deck, reach = ROUND * foot.radius;
  const back = Math.max(at.x - reach, x - along / 2), front = Math.min(at.x + reach, x + along / 2);
  if (!deck.rails || front <= back) return null;
  const on: Transform = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [(front + back) / 2, y, HAIR - THICK / 2] };
  return { at: compose(frameOf(deck), on), half: [(front - back) / 2, across / 2, THICK / 2] };
}
