/** Where each foot is through a cycle: on its spot under the hips, or on its arc through the air. */
import { type Transform, applyTransform } from '../../../math/linear/transform';
import { add, dot, scale, sub } from '../../../math/linear/vec';
import type { P2 } from '../../../math/planar/hull';
import { type Foot, plantedFoot, swingPose } from '../foot';
import { type Gait, wrap } from './gait';
import type { Standing } from './standing';

export interface Footwork {
  /** The feet as the robot stood, and as they march. */
  wide: Foot[];
  feet: Foot[];
  /** Leg `i`'s foot at cycle phase `s`, and whether it is off the floor then. */
  footAt(i: number, s: number): Transform;
  inAir(i: number, s: number): boolean;
}

export const soleOnFloor = (f: Foot): P2[] => f.sole.map((p) => {
  const w = applyTransform(f.rest, p);
  return [w[0], w[1]];
});

export function footworkOf({ robot, q0, footing, body, legs, centre }: Standing, gait: Gait): Footwork {
  const wide = legs.map((p) => plantedFoot(robot, q0, p.limb, footing.feet.get(p.limb)!, footing.floor, body.forward));
  // Where the feet march: stepped in under the hips from however wide the robot stood.
  const feet = wide.map((f) => {
    const off = dot(sub(f.rest.p, centre), body.left);
    const by = -Math.sign(off) * Math.max(Math.abs(off) - gait.stance, 0);
    return { ...f, rest: { R: f.rest.R, p: add(f.rest.p, scale(body.left, by)) } };
  });
  const footAt = (i: number, s: number): Transform => {
    const u = wrap(s - gait.lifts[i]);
    return u < gait.air ? swingPose(feet[i], u / gait.air, gait, body.forward) : feet[i].rest;
  };
  const inAir = (i: number, s: number) => {
    const u = wrap(s - gait.lifts[i]);
    return u < gait.air && u > gait.air * gait.peel;
  };
  return { wide, feet, footAt, inAir };
}
