/**
 * A body that stands on its feet. Feet are planned in the world: planted ones stay exactly where they are and
 * swinging ones follow their arc. The zero-moment point stays under the feet on the ground and the centre of mass
 * rides it as an inverted pendulum; at every sample the body is placed so the whole robot's centre of mass sits on
 * that path, and the legs reach their feet from there. The clip carries the body as well as the joints.
 */
import { chainFrames } from '../../../chain/kinematics/frames';
import { enforceLimits } from '../../../chain/limbs/limits';
import { limbQ } from '../../../chain/limbs/types';
import { applyTransform, compose } from '../../../math/linear/transform';
import type { P2 } from '../../../math/planar/hull';
import type { Body } from '../../body';
import { leadSpline } from '../../interpolate';
import type { Footing, MotionClip, MotionRobot } from '../../types';
import { zmpOf } from '../balance';
import { margin, supportPolygon } from '../support';
import { solveCycle } from './cycle';
import { footworkOf, soleOnFloor } from './footwork';
import { type Gait, SAMPLES } from './gait';
import { leadIn } from './lead';
import { postureOf } from './posture';
import { bodyFrame, standingOf } from './standing';

/** A clip that knows how close its ZMP comes to the edge of the support (m; negative is outside). */
export interface SteppingClip extends MotionClip {
  balance: number;
}

/** Moments per cycle the finished clip's balance is measured at. */
const CHECK = 240;
/** A sole point this close to the floor (m) counts as on it. */
const TOUCH = 2e-3;

export function steppingClip(robot: MotionRobot, q0: number[], footing: Footing, body: Body, gait: Gait): SteppingClip | null {
  const legs = body.parts.filter((p) => p.kind === 'leg');
  if (!legs.length || legs.length !== gait.lifts.length || legs.some((p) => !footing.feet.has(p.limb))) return null;
  const standing = standingOf(robot, q0, footing, body, legs), { centre, points, gravity, contacts } = standing;
  const footwork = footworkOf(standing, gait), { feet } = footwork, posture = postureOf(standing, gait);
  const cycle = solveCycle(standing, gait, footwork, posture);
  const head = cycle && leadIn(standing, gait, footwork, posture.arms, cycle);
  if (!head) return null;

  const n = q0.length, T = head.length * (gait.period / SAMPLES);
  const row = leadSpline(head, cycle.rows, gait.period);
  const clip = {
    period: gait.period,
    lead: T,
    at: (t: number) => enforceLimits(robot.joints, row(t).slice(0, n)),
    body: (t: number) => bodyFrame(centre, row(t).slice(n)),
  };
  // The worst the ZMP gets to the edge of whatever is on the floor, as the clip really plays.
  const moments = Array.from({ length: CHECK }, (_, k) => T + (k / CHECK) * gait.period);
  const measured = zmpOf(moments.map((t) => {
    const B = clip.body(t);
    return points(clip.at(t)).map((b) => ({ m: b.m, p: applyTransform(B, b.p) }));
  }), gait.period / CHECK, gravity, footing.floor);
  const balance = Math.min(...moments.map((t, k) => {
    const B = clip.body(t), q = clip.at(t);
    const touching = legs.flatMap((p, i) => {
      const l = robot.limbs[p.limb], F = compose(B, chainFrames(l.chain, limbQ(l, q)).tip), point = contacts[i];
      // A point foot rolls as the leg turns over it: it stands on its whole outline for as long as its point is down.
      if (point) return applyTransform(F, point)[2] < applyTransform(feet[i].rest, point)[2] + TOUCH ? soleOnFloor(feet[i]) : [];
      return feet[i].sole.map((c) => applyTransform(F, c)).filter((c) => c[2] < footing.floor + TOUCH).map((c): P2 => [c[0], c[1]]);
    });
    return margin(supportPolygon(touching), measured[k]);
  }));
  return { ...clip, balance };
}
