/**
 * Try carry clearances until a cycle plans and no sample of it touches the robot or the floor: more
 * clearance first (to clear contacts), then less (for arms that cannot lift far above the work, like a SCARA quill).
 */
import { compose } from '../../math/linear/transform';
import type { Vec3 } from '../../math/linear/vec';
import type { PlanProblem, TaskClip } from '../types';
import { type CycleInput, planCycle } from './cycle';
import { toolPose } from './poses';

/** What stands in the way of the object itself: `meets` names it for the object's middle, `lifts` take it over. */
export interface Carry {
  meets(p: Vec3): string | null;
  lifts: number[];
}

export const isClip = (p: TaskClip | PlanProblem): p is TaskClip => 'period' in p;

function firstContact(clip: TaskClip, probe: (q: number[]) => string | null, held: (t: number, q: number[]) => string | null, step = 0.04): string | null {
  for (let t = 0; t < clip.period; t += step) {
    const { q } = clip.at(t), hit = held(t, q) ?? probe(q);
    if (hit) return hit;
  }
  return null;
}

export function planTask(c: CycleInput, probe: (q: number[]) => string | null, carry?: Carry): TaskClip | PlanProblem {
  let problem: PlanProblem | null = null;
  for (const lift of [...[1, 1.8, 2.8, 0.5, 0.2].map((k) => c.lift * k), ...(carry?.lifts ?? [])]) {
    const plan = planCycle({ ...c, lift });
    if (!isClip(plan)) {
      problem ??= plan;
      continue;
    }
    const hit = firstContact(plan, probe, (t, q) => {
      const o = carry ? plan.object(t) : null;
      return o?.held ? carry!.meets(compose(toolPose(c.ctx, q), o.offset).p) : null;
    });
    if (!hit) return plan;
    if (!problem || problem.where !== 'path') problem = { where: 'path', message: `The path would touch ${hit}` };
  }
  return problem!;
}
