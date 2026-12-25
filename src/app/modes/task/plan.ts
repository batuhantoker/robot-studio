/** One cycle between two spots, for the robot as it is set up. */
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { type Vec3, add } from '../../../core/math/linear/vec';
import { approachIk } from '../../../core/solvers/ik/approach';
import { isClip, planTask } from '../../../core/task/plan/check';
import { solveAt } from '../../../core/task/plan/poses';
import type { PlanProblem, TaskClip } from '../../../core/task/types';
import { covers, liftOver, meets } from './mount';
import type { TaskSetup } from './setup';

/** Set up to work on that side (rad): its seed is a bent, well-conditioned pose reaching there and down. */
export function towards(t: TaskSetup, heading: number): TaskSetup {
  const { ctx, base, radius } = t;
  const ahead: Vec3 = [base[0] + 0.45 * radius * Math.cos(heading), base[1] + 0.45 * radius * Math.sin(heading), Math.max(t.floorZ + 0.1 * radius, base[2] - 0.2 * radius)];
  return { ...t, heading, seed: approachIk(ctx.chain, add(ahead, [0, 0, ctx.tool.beyond]), [0, 0, -1], ctx.tool.approach, t.home, ctx.length).q };
}

/** The seed turned to that side by the arm's first joint alone, which keeps its elbow and wrist as they are. */
function swung({ ctx, home, seed, heading = 0 }: TaskSetup, to: number): number[] {
  const up = chainFrames(ctx.chain, home).axes[0][2], [lo, hi] = ctx.chain.joints[0].limits;
  if (Math.abs(up) < 0.9) return seed;
  const turned = seed[0] + Math.sign(up) * (to - heading);
  const ways = [-2, -1, 0, 1, 2].map((k) => turned + 2 * Math.PI * k).filter((v) => v >= lo && v <= hi);
  return ways.length ? [ways.reduce((a, b) => (Math.abs(b - home[0]) < Math.abs(a - home[0]) ? b : a)), ...seed.slice(1)] : seed;
}

/** `across` lets what it carries go over the base, high up, when it cannot go round. */
export function planBetween(t: TaskSetup, pick: Vec3, place: Vec3, { object = t.object, across = true } = {}): TaskClip | PlanProblem {
  const { mount, base } = t, cycle = { ctx: t.ctx, home: t.home, pick, place, object, lift: t.lift, base };
  // The probe sees a robot's own jaws as they are now: open, not as a cycle cut short left them.
  t.rig.grip?.set(object.open);
  if (!mount) return planTask(cycle, t.probe);
  for (const [where, p] of [['pick', pick], ['place', place]] as const) if (covers(mount, p, object)) return { where, message: `The ${where} spot is under the robot` };
  const carry = { lifts: across ? [liftOver(mount, Math.max(pick[2], place[2]), object)] : [], meets: (p: Vec3) => (meets(mount, p, object) ? 'the base' : null) };
  // A folded arm is a poor start for reaching down past the edge of the base, so begin from the grasp itself.
  const heading = Math.atan2(pick[1] - base[1], pick[0] - base[0]);
  let plan: TaskClip | PlanProblem | null = null;
  for (const seed of [swung(t, heading), towards(t, heading).seed, t.home]) {
    const from = solveAt(t.ctx, [pick[0], pick[1], pick[2] + object.graspZ], seed) ?? seed, next = planTask({ ...cycle, from }, t.probe, carry);
    if (isClip(next)) return next;
    plan ??= next;
  }
  return plan!;
}
