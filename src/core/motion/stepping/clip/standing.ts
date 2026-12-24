/** The robot on its legs: where its weight is, and the legs reaching their feet as the body moves over them. */
import { matMul, matVec, rodrigues } from '../../../math/linear/mat3';
import { type Transform, applyTransform, compose, invert } from '../../../math/linear/transform';
import { type Vec3, add, norm, scale } from '../../../math/linear/vec';
import type { P2 } from '../../../math/planar/hull';
import type { Body, BodyPart } from '../../body';
import type { Footing, MotionRobot } from '../../types';
import { reachPoint, reachPose } from '../limb-pose';
import { type MassPoint, massModel, massPoints } from '../mass';

const UP: Vec3 = [0, 0, 1];
/** Room a leg joint keeps from its limit (rad). */
export const STOP = 0.04;
/** A leg further than this from its foot (m) cannot reach it: give up on the attempt at once. */
export const MISSED = 5e-3;
/** A foot in the air may miss its path by this much (m): only a planted foot has to be exact. */
const AIR_SLACK = 0.03;
/** Legs with fewer joints than this cannot set a foot flat: they place a point. */
const ANKLED = 5;

export interface Standing {
  robot: MotionRobot;
  /** The pose it stands in. */
  q0: number[];
  footing: Footing;
  body: Body;
  legs: BodyPart[];
  /** Middle of the hips, which the body's frame turns about. */
  centre: Vec3;
  com(q: number[]): Vec3;
  points(q: number[]): MassPoint[];
  gravity: number;
  /** Gravity over the height of its weight (1/s²): how hard it falls away from its ZMP, as an inverted pendulum does. */
  pull: number;
  trunkJoints: Set<number>;
  /** Per leg, the contact point of a foot too simple to set flat, in its tip frame; null for a whole sole. */
  contacts: (Vec3 | null)[];
  reach(i: number, inv: Transform, target: Transform, q: number[], up: boolean): number;
  stand(targets: Transform[], c: number[], want: P2, q: number[], up: boolean[]): number;
}

/** The body's frame from its six numbers in a row: a shift of `centre`, then roll, pitch and yaw about it. */
export function bodyFrame(centre: Vec3, c: number[]): Transform {
  const R = matMul(rodrigues(UP, c[5]), matMul(rodrigues([0, 1, 0], c[4]), rodrigues([1, 0, 0], c[3])));
  return { R, p: add(add(centre, [c[0], c[1], c[2]]), scale(matVec(R, centre), -1)) };
}

export function standingOf(robot: MotionRobot, q0: number[], footing: Footing, body: Body, legs: BodyPart[]): Standing {
  const com = massModel(robot), points = massPoints(robot);
  const bases = legs.map((p) => p.role.base);
  const centre = scale(bases.reduce(add, [0, 0, 0] as Vec3), 1 / bases.length);
  const gravity = norm(robot.limbs[legs[0].limb].chain.gravity) || 9.81;
  const pull = gravity / Math.max(com(q0)[2] - footing.floor, 1e-3);
  // A model rooted above the waist runs both legs through it: that is trunk, which no one leg may turn for its own foot.
  const trunkJoints = new Set([...robot.limbs[legs[0].limb].index.filter((j) => legs.every((p) => robot.limbs[p.limb].index.includes(j))), ...legs.flatMap((p) => footing.feet.get(p.limb)!.past ?? [])]);
  const contacts = legs.map((p) => {
    if (robot.limbs[p.limb].index.length >= ANKLED) return null;
    const { sole } = footing.feet.get(p.limb)!;
    return scale(sole.reduce(add, [0, 0, 0] as Vec3), 1 / sole.length);
  });
  const planar = legs.some((p) => robot.limbs[p.limb].index.length < 3);
  /** One leg to its foot, with the body at `inv`: the whole pose if it has the joints, its contact point if not. */
  const reach = (i: number, inv: Transform, target: Transform, q: number[], up: boolean) => {
    const limb = robot.limbs[legs[i].limb], at = compose(inv, target), point = contacts[i];
    return point ? reachPoint(limb, robot.joints, applyTransform(at, point), point, q, trunkJoints) : reachPose(limb, robot.joints, at, q, up, trunkJoints);
  };
  /** Legs to their feet, the body moved until the weight is on `want`; `c` and `q` come back solved. */
  const stand = (targets: Transform[], c: number[], want: P2, q: number[], up: boolean[]): number => {
    let left = 0;
    for (let pass = 0; pass < 8; pass++) {
      const T = bodyFrame(centre, c), inv = invert(T);
      left = Math.max(...legs.map((_, i) => {
        const miss = reach(i, inv, targets[i], q, up[i]);
        return up[i] ? Math.max(miss - AIR_SLACK, 0) : miss;
      }));
      if (left > MISSED && pass >= 2) return left;
      const w = applyTransform(T, com(q));
      // Legs that only swing fore and aft cannot carry a body sideways.
      const [ex, ey] = [want[0] - w[0], planar ? 0 : want[1] - w[1]];
      if (Math.hypot(ex, ey) < 3e-5 || pass === 7) break;
      c[0] += ex;
      c[1] += ey;
    }
    return left;
  };
  return { robot, q0, footing, body, legs, centre, com, points, gravity, pull, trunkJoints, contacts, reach, stand };
}
