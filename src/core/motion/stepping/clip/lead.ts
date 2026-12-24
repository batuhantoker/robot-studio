/** The way from the pose the robot stands in into the loop. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { limbQ } from '../../../chain/limbs/types';
import { matMul, rodrigues } from '../../../math/linear/mat3';
import { type Transform, applyTransform } from '../../../math/linear/transform';
import { add, norm, scale, sub } from '../../../math/linear/vec';
import type { ArmSwing } from '../arms';
import { pendulumLine } from '../balance';
import { ease, swingPose } from '../foot';
import { rotationError } from '../limb-pose';
import type { Cycle } from './cycle';
import type { Footwork } from './footwork';
import { type Gait, SAMPLES } from './gait';
import { MISSED, type Standing, bodyFrame } from './standing';
import { zmpPlan } from './zmp-plan';

/** Size of the first step, as a share of the rest. */
const FIRST = 0.6;

function blend(a: Transform, b: Transform, k: number): Transform {
  const turn = rotationError(b.R, a.R), angle = norm(turn);
  const R = angle > 1e-9 ? matMul(rodrigues(scale(turn, 1 / angle), angle * k), a.R) : a.R;
  return { R, p: add(scale(a.p, 1 - k), scale(b.p, k)) };
}

/** Knees bend and the weight starts across, then one whole cycle whose steps land on the narrower spots; null if a leg cannot keep to its foot. */
export function leadIn(standing: Standing, gait: Gait, { wide, feet, inAir }: Footwork, arms: ArmSwing[], cycle: Cycle): number[][] | null {
  const { robot, q0, body, legs, centre, com, pull, stand } = standing, { rows, weight } = cycle;
  let { worst } = cycle;
  const n = q0.length, dt = gait.period / SAMPLES;
  const tips = legs.map((p) => chainFrames(robot.limbs[p.limb].chain, limbQ(robot.limbs[p.limb], q0)).tip);
  // A foot off the floor at the start (a posed robot) stands the body on the lowest one.
  const settle = Math.max(...wide.map((f, i) => f.rest.p[2] - tips[i].p[2]));

  const fade = Math.max(2, Math.round(gait.lead / dt)), lead = fade + (gait.air ? SAMPLES : 0);
  const above = robot.joints.map((_, i) => !legs.some((p) => robot.limbs[p.limb].index.includes(i)));
  const start = [...q0, 0, 0, settle, 0, 0, 0];
  const c0 = applyTransform(bodyFrame(centre, start.slice(n)), com(q0));
  const seat = tips.map((t) => ({ R: t.R, p: add(t.p, [0, 0, settle]) }));
  const shifts = feet.map((f, i) => sub(f.rest.p, wide[i].rest.p));
  // The first steps start from the feet as they stood: the wider that was, the more knee they need.
  const low = gait.air ? Math.min(...rows.map((r) => r[n + 2])) : rows[0][n + 2], bend = 0.5 * Math.max(...shifts.map((d) => norm(d)));
  const wideZmp = zmpPlan(wide, gait, body.forward, body.left, SAMPLES);
  // The first step is a lighter one, from a body that has only just started moving.
  const first = { ...gait, height: FIRST * gait.height, ahead: FIRST * gait.ahead };
  const footLead = (i: number, j: number): Transform => {
    if (j < fade) return blend(seat[i], wide[i].rest, Math.min(1, j / (0.4 * fade)));
    const s = (j - fade) / SAMPLES, u = s - gait.lifts[i];
    if (u < 0) return wide[i].rest;
    return u < gait.air ? swingPose(wide[i], u / gait.air, first, body.forward, shifts[i]) : feet[i].rest;
  };
  const effective = [0, 1].map((a) => weight[a].map((v, k) => v - (weight[a][(k + 1) % SAMPLES] - 2 * v + weight[a][(k + SAMPLES - 1) % SAMPLES]) / (dt * dt * pull)));
  const path = [0, 1].map((a) => {
    const line = Array.from({ length: lead + SAMPLES }, (_, j) => {
      if (j < fade) return c0[a] + (wideZmp[0][a] - c0[a]) * ease(j / fade);
      const k = (j - fade) % SAMPLES;
      if (j >= lead) return effective[a][k];
      // The first flight stands on the wide foot, the second on the narrow one.
      const x = ease((k / SAMPLES - 0.35) / 0.3);
      return wideZmp[k][a] + (effective[a][k] - wideZmp[k][a]) * x;
    });
    const solved1 = pendulumLine(line, dt, pull, c0[a], weight[a][0]);
    return solved1.map((v, j) => c0[a] + (v - c0[a]) * ease(j / (0.6 * fade)));
  });
  const head = new Array<number[]>(lead);
  head[0] = start;
  // Backwards from the bent pose: IK cannot start from a straight knee.
  const q = rows[0].slice(0, n), c = rows[0].slice(n);
  for (let j = lead - 1; j >= 1; j--) {
    const k = (((j - fade) % SAMPLES) + SAMPLES) % SAMPLES, row = rows[k], e = ease(j / (fade + (gait.air ? 0.3 * SAMPLES : 0)));
    above.forEach((free, i) => free && (q[i] = q0[i] + (row[i] - q0[i]) * e));
    // Arms clear the hips before they start to swing: coming down from a pose they could otherwise cut through the thigh.
    for (const a of arms) if (a.out !== null) q[a.out] = q0[a.out] + (row[a.out] - q0[a.out]) * ease(j / (0.4 * fade));
    c[2] = start[n + 2] + (low - bend - start[n + 2]) * ease(j / (0.8 * fade)) + (row[n + 2] - low + bend) * ease((j - lead + 0.3 * SAMPLES) / (0.3 * SAMPLES));
    c[3] = row[n + 3] * e;
    c[4] = row[n + 4] * e;
    c[5] = row[n + 5] * e;
    const s = (j - fade) / SAMPLES;
    worst = Math.max(worst, stand(legs.map((_, i) => footLead(i, j)), c, [path[0][j], path[1][j]], q, legs.map((_, i) => j >= fade && inAir(i, s))));
    head[j] = [...q, ...c];
  }
  if (worst > MISSED) return null;
  return head;
}
