/** Where a cycle picks and places: opening spots in front of the arm, or a loose part of the setting to start from. */
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { isClip } from '../../../../core/task/plan/check';
import { solveAt, workingEnd } from '../../../../core/task/plan/poses';
import type { TaskObject } from '../../../../core/task/types';
import { covers } from '../mount';
import { planBetween } from '../plan';
import type { TaskSetup } from '../setup';

/** Opening spots either side of where the arm points at home, pulled in until the tool reaches both. Steps once per candidate. */
export function* defaultSpots(t: TaskSetup, accept: (a: Vec3, b: Vec3) => boolean): Generator<void, [Vec3, Vec3] | null> {
  const tip = workingEnd(t.ctx, t.home);
  const heading = t.heading ?? Math.atan2(tip[1] - t.base[1], tip[0] - t.base[0]);
  const z = t.surfaceZ + t.object.graspZ;
  const at = (f: number, turn: number): Vec3 => [t.base[0] + f * t.radius * Math.cos(heading + turn), t.base[1] + f * t.radius * Math.sin(heading + turn), t.surfaceZ];
  // Each spot must take the grasp and a small lift clear of the object, without touching anything.
  const fits = (p: Vec3, from: number[]) => {
    const grasp = solveAt(t.ctx, [p[0], p[1], z], from, 3);
    const lifted = grasp && solveAt(t.ctx, [p[0], p[1], z + t.object.size[2] + 0.2 * t.lift], grasp, 1);
    return lifted ? grasp : null;
  };
  const works = (a: Vec3, b: Vec3) => {
    if (covers(t.mount, a, t.object) || covers(t.mount, b, t.object)) return false;
    const qa = fits(a, t.seed);
    return !!qa && !!fits(b, qa) && accept(a, b);
  };
  for (const f of [0.5, 0.42, 0.6, 0.35, 0.7, 0.28]) {
    for (const spread of [0.7, 0.45, 1.0]) {
      const [a, b] = [at(f, -spread), at(f, spread)];
      if (works(a, b)) return [a, b];
      yield;
    }
  }
  // An arm with no joint to swing it, like a telescoping one, works along the line it slides on.
  const f = chainFrames(t.ctx.chain, t.home);
  const slide = f.axes[t.ctx.chain.joints.map((j) => j.type).lastIndexOf('slide')];
  if (!slide || Math.abs(slide[2]) > 0.5) return null;
  const along = (d: number): Vec3 => [tip[0] + d * t.radius * slide[0], tip[1] + d * t.radius * slide[1], t.surfaceZ];
  for (const d of [0.12, 0.2, 0.08]) {
    const [a, b] = [along(-d), along(d)];
    if (works(a, b)) return [a, b];
    yield;
  }
  return null;
}

/**
 * A loose part of the setting to start from: the one nearest `spots[0]` whose whole cycle to `spots[1]` plans.
 * A gripper keeps the object sized to its jaws, standing in the part's place.
 */
export function partPick(t: TaskSetup, spots: [Vec3, Vec3], parts: { label: string; size: [number, number, number]; base: Vec3; color?: string }[]):
  { pick: Vec3; object: TaskObject; index: number } | null {
  const near = parts.map((p, index) => ({ ...p, index }))
    .filter((p) => Math.hypot(p.base[0] - t.base[0], p.base[1] - t.base[1]) < 1.2 * t.radius && !covers(t.mount, p.base, t.object))
    .sort((a, b) => Math.hypot(a.base[0] - spots[0][0], a.base[1] - spots[0][1]) - Math.hypot(b.base[0] - spots[0][0], b.base[1] - spots[0][1]))
    .slice(0, 4);
  for (const p of near) {
    const object: TaskObject = { ...t.object, color: t.object.kind === 'block' ? p.color : undefined };
    if (isClip(planBetween(t, p.base, spots[1], { object }))) {
      return { pick: p.base, object, index: p.index };
    }
  }
  return null;
}
