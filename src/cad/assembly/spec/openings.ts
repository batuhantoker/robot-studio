/** The holes through a casting's wall: one for each drive seated in it, and one for the tool's spigot. */
import { add, scale, sub } from '../../../core/math/linear/vec';
import type { RobotSpec } from '../../../core/robot/schema/types';
import { driveBores } from '../../parts/castings/drive';
import type { Solid } from '../../parts/castings/field/solid';
import type { Joint, Plan } from '../../parts/castings/plan/types';
import { crispDrum } from '../../parts/castings/recipe/shapes';
import { toolSize } from './body';

/** Has a seated drive and an interface to open for it. */
const turns = (j: Joint | undefined) => j?.kind === 'roll' || j?.kind === 'hinge';

/** The hole a drive passes through, from outside the interface to just past the wall. */
function opening(j: Joint, role: 'parent' | 'child', wall: number): Solid {
  const seat = add(j.origin, scale(j.axis, j.plane));
  const inward = scale(j.axis, role === 'parent' ? -1 : 1);
  return crispDrum(sub(seat, scale(inward, 0.002)), add(seat, scale(inward, wall * 1.6 + 0.002)), driveBores(j).r);
}

/** All of them in the wall of body `k`, which is `wall` thick. */
export const openingsOf = (spec: RobotSpec, plan: Plan, k: number, wall: number): Solid[] => [
  ...(k >= 0 && turns(plan.joints[k]) ? [opening(plan.joints[k], 'child', wall)] : []),
  ...(turns(plan.joints[k + 1]) ? [opening(plan.joints[k + 1], 'parent', wall)] : []),
  // The register a tool's spigot centres in, big enough for the spigot of a tool sized by the arm's reach.
  ...(k === spec.links.length - 1 && !plan.bare ? [crispDrum(add(plan.flange.at, scale(plan.flange.normal, 0.002)), sub(plan.flange.at, scale(plan.flange.normal, Math.max(wall * 0.8, toolSize(spec) * 0.06))), Math.max(plan.flange.radius * 0.42, toolSize(spec) * 0.33))] : []),
];
